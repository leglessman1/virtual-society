import * as THREE from "three";
import { BUILDINGS, buildingBounds } from "../../shared/buildings";
import type { BuildingDef } from "../../shared/types";

export interface WorldView {
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
  ambient: THREE.AmbientLight;
  lamps: THREE.PointLight[];
  lampBulbs: THREE.Mesh[];
  interiorLights: THREE.PointLight[];
  fountainWater: THREE.Mesh;
  updateUtilities: (power: number, water: number, time: number) => void;
}

export function createWorld(): WorldView {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87a0b0);
  scene.fog = new THREE.Fog(0x87a0b0, 38, 90);

  const ambient = new THREE.AmbientLight(0xfff1d6, 0.55);
  const sun = new THREE.DirectionalLight(0xfff4dd, 1.05);
  sun.position.set(18, 28, 10);
  scene.add(ambient, sun);

  const hemi = new THREE.HemisphereLight(0xc9e4f5, 0x4d5a3a, 0.35);
  scene.add(hemi);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshLambertMaterial({ color: 0x4f6d3c }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(11, 28),
    new THREE.MeshLambertMaterial({ color: 0x8d8778 }),
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.02;
  scene.add(plaza);

  addPath(scene, 0, -13, 4.2, 16);
  addPath(scene, 0, 13, 4.2, 16);
  addPath(scene, -13, 0, 16, 4.2);
  addPath(scene, 13, 0, 16, 4.2);
  addPath(scene, 16, 16, 12, 3.4);

  const fountainBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.5, 0.45, 16),
    new THREE.MeshLambertMaterial({ color: 0x9aa0a6 }),
  );
  fountainBase.position.y = 0.22;
  const fountainWater = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 0.18, 16),
    new THREE.MeshLambertMaterial({ color: 0x4f9ec4 }),
  );
  fountainWater.position.y = 0.48;
  scene.add(fountainBase, fountainWater);

  const lamps: THREE.PointLight[] = [];
  const lampBulbs: THREE.Mesh[] = [];
  for (const [x, z] of [
    [-8, -8],
    [8, -8],
    [-8, 8],
    [8, 8],
  ] as const) {
    const lamp = addLamp(scene, x, z);
    lamps.push(lamp.light);
    lampBulbs.push(lamp.bulb);
  }

  const interiorLights: THREE.PointLight[] = [];
  for (const building of BUILDINGS) {
    interiorLights.push(...addBuilding(scene, building));
  }

  addTree(scene, -12, -16);
  addTree(scene, 12, -16);
  addTree(scene, -14, 12);
  addTree(scene, 14, -12);
  addBench(scene, -4.5, 3.2, 0);
  addBench(scene, 4.5, 3.2, Math.PI);

  const updateUtilities = (power: number, water: number, time: number) => {
    const p = power / 100;
    const flicker = power < 40 ? 0.72 + Math.sin(time * 18) * 0.18 + Math.sin(time * 41) * 0.1 : 1;
    const lightFactor = Math.max(0.18, p) * flicker;
    ambient.intensity = 0.16 + 0.42 * lightFactor;
    sun.intensity = 0.18 + 0.95 * lightFactor;
    hemi.intensity = 0.12 + 0.28 * lightFactor;
    for (const lamp of lamps) lamp.intensity = 1.8 * lightFactor;
    for (const bulb of lampBulbs) {
      const mat = bulb.material as THREE.MeshBasicMaterial;
      mat.color.setRGB(0.35 + 0.65 * lightFactor, 0.28 + 0.6 * lightFactor, 0.16 + 0.5 * lightFactor);
    }
    for (const lamp of interiorLights) lamp.intensity = 1.8 * Math.max(0.4, lightFactor);
    const waterMat = fountainWater.material as THREE.MeshLambertMaterial;
    waterMat.color.set(water < 35 ? 0x6d7a62 : 0x4f9ec4);
    fountainWater.scale.y = water < 20 ? 0.25 : 1;
    fountainWater.position.y = water < 20 ? 0.4 : 0.48;
    scene.background = new THREE.Color().setRGB(0.35 + 0.18 * lightFactor, 0.42 + 0.2 * lightFactor, 0.48 + 0.2 * lightFactor);
    scene.fog = new THREE.Fog(scene.background, 32, 88);
  };

  return { scene, sun, ambient, lamps, lampBulbs, interiorLights, fountainWater, updateUtilities };
}

function addPath(scene: THREE.Scene, x: number, z: number, w: number, d: number): void {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshLambertMaterial({ color: 0x7d7768 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.015, z);
  scene.add(mesh);
}

function addLamp(scene: THREE.Scene, x: number, z: number): { light: THREE.PointLight; bulb: THREE.Mesh } {
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8),
    new THREE.MeshLambertMaterial({ color: 0x2d3338 }),
  );
  pole.position.set(x, 1.6, z);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe2a8 }),
  );
  bulb.position.set(x, 3.25, z);
  const light = new THREE.PointLight(0xffe2a8, 1.6, 14, 2);
  light.position.set(x, 3.2, z);
  scene.add(pole, bulb, light);
  return { light, bulb };
}

function addBuilding(scene: THREE.Scene, b: BuildingDef): THREE.PointLight[] {
  const bounds = buildingBounds(b);
  const group = new THREE.Group();
  const wallMat = new THREE.MeshLambertMaterial({ color: b.wallColor });
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(b.w - 0.1, 0.08, b.d - 0.1),
    new THREE.MeshLambertMaterial({ color: b.floorColor }),
  );
  floor.position.set(b.x, 0.04, b.z);
  group.add(floor);

  const wallH = 3.3;
  const t = 0.42;
  const door = 2.5;
  const addWall = (w: number, d: number, x: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
    mesh.position.set(x, wallH / 2, z);
    group.add(mesh);
  };

  const northDoor = b.door === "north";
  const southDoor = b.door === "south";
  const westDoor = b.door === "west";
  const eastDoor = b.door === "east";

  const splitNS = (z: number, hasDoor: boolean) => {
    if (!hasDoor) {
      addWall(b.w, t, b.x, z);
      return;
    }
    const side = (b.w - door) / 2;
    addWall(side, t, bounds.minX + side / 2, z);
    addWall(side, t, bounds.maxX - side / 2, z);
  };
  const splitEW = (x: number, hasDoor: boolean) => {
    if (!hasDoor) {
      addWall(t, b.d, x, b.z);
      return;
    }
    const side = (b.d - door) / 2;
    addWall(t, side, x, bounds.minZ + side / 2);
    addWall(t, side, x, bounds.maxZ - side / 2);
  };

  splitNS(bounds.minZ + t / 2, northDoor);
  splitNS(bounds.maxZ - t / 2, southDoor);
  splitEW(bounds.minX + t / 2, westDoor);
  splitEW(bounds.maxX - t / 2, eastDoor);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(b.w + 0.5, 0.28, b.d + 0.5),
    new THREE.MeshLambertMaterial({ color: b.roofColor }),
  );
  roof.position.set(b.x, wallH + 0.1, b.z);
  group.add(roof);

  addSign(group, b);
  addFurniture(group, b);

  const light = new THREE.PointLight(0xfff1cc, 1.35, 12, 2);
  light.position.set(b.x, 2.6, b.z);
  group.add(light);
  scene.add(group);
  return [light];
}

function addSign(group: THREE.Group, b: BuildingDef): void {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#1b1710";
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = "#f0d48a";
  ctx.font = "bold 48px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(b.name, 256, 64);
  const tex = new THREE.CanvasTexture(canvas);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.1),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  const bounds = buildingBounds(b);
  if (b.door === "south") sign.position.set(b.x, 2.7, bounds.maxZ + 0.03);
  if (b.door === "north") {
    sign.position.set(b.x, 2.7, bounds.minZ - 0.03);
    sign.rotation.y = Math.PI;
  }
  if (b.door === "east") {
    sign.position.set(bounds.maxX + 0.03, 2.7, b.z);
    sign.rotation.y = Math.PI / 2;
  }
  if (b.door === "west") {
    sign.position.set(bounds.minX - 0.03, 2.7, b.z);
    sign.rotation.y = -Math.PI / 2;
  }
  group.add(sign);
}

function addFurniture(group: THREE.Group, b: BuildingDef): void {
  const wood = new THREE.MeshLambertMaterial({ color: 0x6b4a2e });
  const metal = new THREE.MeshLambertMaterial({ color: 0x8b949c });
  if (b.id === "townhall") {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.1), wood);
    desk.position.set(b.x, 0.45, b.z - 2.2);
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 0.12), new THREE.MeshLambertMaterial({ color: 0x3d4a3a }));
    board.position.set(b.x, 1.7, buildingBounds(b).minZ + 0.55);
    group.add(desk, board);
  } else if (b.id === "market") {
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 3.2), wood);
    counter.position.set(b.x + 1.6, 0.5, b.z);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.8), new THREE.MeshLambertMaterial({ color: 0xb08950 }));
    crate.position.set(b.x + 2.6, 0.35, b.z - 2);
    group.add(counter, crate);
  } else if (b.id === "power") {
    for (const dz of [-2, 0, 2]) {
      const gen = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.2), metal);
      gen.position.set(b.x - 2.2, 0.7, b.z + dz);
      group.add(gen);
    }
  } else if (b.id === "water") {
    for (const dx of [-2.2, 0, 2.2]) {
      const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.5, 12), metal);
      pump.position.set(b.x + dx, 0.75, b.z + 2);
      group.add(pump);
    }
  } else if (b.id === "home") {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 1.4), new THREE.MeshLambertMaterial({ color: 0x7a8ea3 }));
    bed.position.set(b.x + 1.6, 0.25, b.z - 2);
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 1.2), wood);
    table.position.set(b.x - 1.5, 0.35, b.z + 1.4);
    group.add(bed, table);
  }
}

function addTree(scene: THREE.Scene, x: number, z: number): void {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.24, 1.4, 6),
    new THREE.MeshLambertMaterial({ color: 0x6a4630 }),
  );
  trunk.position.set(x, 0.7, z);
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(1.3, 2.6, 7),
    new THREE.MeshLambertMaterial({ color: 0x2f6a38 }),
  );
  crown.position.set(x, 2.4, z);
  scene.add(trunk, crown);
}

function addBench(scene: THREE.Scene, x: number, z: number, rot: number): void {
  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.4, 0.5),
    new THREE.MeshLambertMaterial({ color: 0x6b4a2e }),
  );
  bench.position.set(x, 0.3, z);
  bench.rotation.y = rot;
  scene.add(bench);
}
