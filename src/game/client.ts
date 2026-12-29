import * as THREE from "three";
import {
  EYE_HEIGHT,
  INTERACT_RANGE,
  NAME_STORAGE_KEY,
  PLAYER_RADIUS,
  STARVE_SPEED,
  WALK_SPEED,
} from "../../shared/constants";
import { interactables, moveWithCollision, worldCollisionBoxes } from "../../shared/buildings";
import type { Interactable, PlayerPrivate, PlayerPublic, TownState } from "../../shared/types";
import { Hud } from "./hud";
import { Net } from "./network";
import { createWorld } from "./world";

interface RemoteAvatar {
  group: THREE.Group;
  target: THREE.Vector3;
  yaw: number;
}

export class GameClient {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly world = createWorld();
  private readonly hud = new Hud();
  private readonly net = new Net();
  private readonly keys = new Set<string>();
  private readonly boxes = worldCollisionBoxes();
  private readonly spots = interactables();
  private readonly remotes = new Map<string, RemoteAvatar>();
  private lastFrame = performance.now();

  private playerId = "";
  private playerName = "";
  private yaw = 0;
  private pitch = 0;
  private pos = new THREE.Vector3(0, 0, 4);
  private locked = false;
  private joined = false;
  private joining = false;
  private you: PlayerPrivate | null = null;
  private town: TownState | null = null;
  private players: PlayerPublic[] = [];
  private nearby: Interactable | null = null;
  private poseAccum = 0;
  private lastEat = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 140);
    this.camera.position.set(this.pos.x, EYE_HEIGHT, this.pos.z);
  }

  start(): void {
    this.hud.bindJoin((name) => void this.join(name));
    window.addEventListener("resize", () => this.onResize());
    window.addEventListener("keydown", (event) => this.onKey(event, true));
    window.addEventListener("keyup", (event) => this.onKey(event, false));
    document.addEventListener("pointerlockchange", () => {
      this.locked = document.pointerLockElement === this.canvas;
    });
    this.canvas.addEventListener("click", () => {
      if (this.joined) this.canvas.requestPointerLock();
    });
    document.addEventListener("mousemove", (event) => this.onMouse(event));
    this.renderer.setAnimationLoop(() => this.frame());
  }

  private async join(rawName: string): Promise<void> {
    const name = rawName.trim();
    if (!name) {
      this.hud.showJoinError("Enter a display name.");
      return;
    }
    if (this.joining || this.joined) return;
    this.joining = true;
    try {
      await this.net.connect();
    } catch (error) {
      this.joining = false;
      this.hud.showJoinError(error instanceof Error ? error.message : "Connection failed.");
      return;
    }

    this.net.onMessage = (msg) => {
      if (msg.type === "error") {
        this.joining = false;
        this.hud.showJoinError(msg.text);
        this.hud.toast(msg.text);
        return;
      }
      if (msg.type === "toast") {
        this.hud.toast(msg.text);
        return;
      }
      if (msg.type === "welcome") {
        this.playerId = msg.id;
        this.playerName = name;
        localStorage.setItem(NAME_STORAGE_KEY, name);
        this.joined = true;
        this.joining = false;
        this.you = msg.you;
        this.town = msg.town;
        this.players = msg.players;
        const me = msg.players.find((p) => p.id === msg.id);
        if (me) this.pos.set(me.x, 0, me.z);
        this.hud.enterWorld(name);
        this.hud.toast(`Welcome to Rivermoor, ${name}. Click the world to look around.`);
        return;
      }
      if (msg.type === "snapshot") {
        this.you = msg.you;
        this.town = msg.town;
        this.players = msg.players;
      }
    };

    this.net.onClose = () => {
      this.hud.toast("Disconnected from town.");
    };

    this.net.send({ type: "join", name });
  }

  private frame(): void {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (this.joined) this.updateLocal(dt);
    this.syncRemotes(dt);
    if (this.you && this.town) {
      this.hud.render(this.playerName, this.you, this.town, this.players);
      this.world.updateUtilities(this.town.power, this.town.water, now / 1000);
    }
    this.updatePrompt();
    this.camera.position.set(this.pos.x, EYE_HEIGHT, this.pos.z);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.renderer.render(this.world.scene, this.camera);
  }

  private updateLocal(dt: number): void {
    const speed = this.you?.starving ? STARVE_SPEED : WALK_SPEED;
    let forward = 0;
    let strafe = 0;
    if (this.keys.has("KeyW")) forward += 1;
    if (this.keys.has("KeyS")) forward -= 1;
    if (this.keys.has("KeyD")) strafe += 1;
    if (this.keys.has("KeyA")) strafe -= 1;
    if (forward || strafe) {
      const len = Math.hypot(forward, strafe);
      forward /= len;
      strafe /= len;
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      // Camera yaw 0 looks down -Z. W is local forward, D is local right.
      const dx = (strafe * cos - forward * sin) * speed * dt;
      const dz = (-strafe * sin - forward * cos) * speed * dt;
      const moved = moveWithCollision(this.pos.x, this.pos.z, dx, dz, PLAYER_RADIUS, this.boxes);
      this.pos.x = moved.x;
      this.pos.z = moved.z;
    }

    this.poseAccum += dt;
    if (this.poseAccum >= 0.05) {
      this.poseAccum = 0;
      this.net.send({
        type: "pose",
        x: this.pos.x,
        y: 0,
        z: this.pos.z,
        yaw: this.yaw,
      });
    }
  }

  private updatePrompt(): void {
    if (!this.joined) return;
    let best: Interactable | null = null;
    let bestDist = INTERACT_RANGE;
    for (const spot of this.spots) {
      const dist = Math.hypot(this.pos.x - spot.x, this.pos.z - spot.z);
      if (dist < bestDist) {
        best = spot;
        bestDist = dist;
      }
    }
    this.nearby = best;
    this.hud.setPrompt(best ? best.prompt : null);
  }

  private syncRemotes(dt: number): void {
    const seen = new Set<string>();
    for (const player of this.players) {
      if (player.id === this.playerId) continue;
      seen.add(player.id);
      let avatar = this.remotes.get(player.id);
      if (!avatar) {
        avatar = makeAvatar(player);
        this.world.scene.add(avatar.group);
        this.remotes.set(player.id, avatar);
      }
      avatar.target.set(player.x, 0, player.z);
      avatar.yaw = player.yaw;
      avatar.group.position.lerp(avatar.target, 1 - Math.pow(0.001, dt));
      avatar.group.rotation.y = player.yaw;
    }
    for (const [id, avatar] of this.remotes) {
      if (!seen.has(id)) {
        this.world.scene.remove(avatar.group);
        this.remotes.delete(id);
      }
    }
  }

  private onKey(event: KeyboardEvent, down: boolean): void {
    if (event.code === "KeyE" && down && this.joined && this.nearby) {
      this.net.send({ type: "interact", targetId: this.nearby.id });
    }
    if (event.code === "KeyF" && down && this.joined) {
      const now = performance.now();
      if (now - this.lastEat > 250) {
        this.lastEat = now;
        this.net.send({ type: "eat" });
      }
    }
    if (["KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code)) {
      if (down) this.keys.add(event.code);
      else this.keys.delete(event.code);
    }
  }

  private onMouse(event: MouseEvent): void {
    if (!this.joined) return;
    if (!this.locked && document.pointerLockElement !== this.canvas) return;
    this.yaw -= event.movementX * 0.0022;
    this.pitch -= event.movementY * 0.0022;
    this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch));
  }

  private onResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}

function makeAvatar(player: PlayerPublic): RemoteAvatar {
  const group = new THREE.Group();
  const color = new THREE.Color(player.color);
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.32, 0.9, 4, 8),
    new THREE.MeshLambertMaterial({ color }),
  );
  body.position.y = 0.9;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 10),
    new THREE.MeshLambertMaterial({ color: 0xf0d2b0 }),
  );
  head.position.y = 1.62;
  group.add(body, head);
  group.add(makeNameplate(player.name));
  group.position.set(player.x, 0, player.z);
  return { group, target: new THREE.Vector3(player.x, 0, player.z), yaw: player.yaw };
}

function makeNameplate(name: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "rgba(10,14,12,0.72)";
  ctx.fillRect(16, 12, 224, 40);
  ctx.fillStyle = "#f4ead0";
  ctx.font = "bold 32px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name, 128, 32);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false }));
  sprite.position.y = 2.35;
  sprite.scale.set(2.6, 0.65, 1);
  return sprite;
}
