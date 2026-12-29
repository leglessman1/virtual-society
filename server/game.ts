import {
  FOOD_HUNGER_RESTORE,
  FOOD_PRICE,
  GAME_MINUTES_PER_REAL_SECOND,
  HUNGER_PER_GAME_HOUR,
  INTERACT_RANGE,
  MAX_HUNGER,
  MISSED_DUTY_POWER_HIT,
  MISSED_DUTY_WATER_HIT,
  NAME_MAX,
  PLAYER_COLORS,
  POWER_DECAY_PER_GAME_HOUR,
  START_FOOD,
  START_HUNGER,
  START_MONEY,
  UTILITY_MAX,
  WATER_DECAY_PER_GAME_HOUR,
} from "../shared/constants";
import { dayFromMinutes, formatClock } from "../shared/clock";
import { interactables } from "../shared/buildings";
import { jobById } from "../shared/jobs";
import type {
  PlayerPrivate,
  PlayerPublic,
  ServerMessage,
  TownState,
} from "../shared/types";

export interface Citizen {
  id: string;
  name: string;
  color: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  money: number;
  hunger: number;
  food: number;
  lastDutyDay: number;
  lastSeenDay: number;
  jobReadyAt: Record<string, number>;
  connected: boolean;
}

type Listener = (playerId: string, message: ServerMessage) => void;
type Broadcast = (message: ServerMessage) => void;

const SPAWNS = [
  { x: 0, z: 4 },
  { x: 3, z: 3 },
  { x: -3, z: 3 },
  { x: 2, z: -3 },
  { x: -2, z: -3 },
];

export class TownGame {
  totalGameMinutes = 8 * 60; // Day 1, 08:00
  power = 100;
  water = 100;
  dutiesCompletedToday = 0;
  private citizens = new Map<string, Citizen>();
  private byName = new Map<string, string>();
  private nextId = 1;
  private lastHour = 8;
  private listeners: Listener[] = [];
  private broadcasters: Broadcast[] = [];
  private spots = interactables();

  onPlayerMessage(listener: Listener): void {
    this.listeners.push(listener);
  }

  onBroadcast(listener: Broadcast): void {
    this.broadcasters.push(listener);
  }

  get day(): number {
    return dayFromMinutes(this.totalGameMinutes);
  }

  townState(): TownState {
    return {
      day: this.day,
      gameMinutes: this.totalGameMinutes,
      clock: formatClock(this.totalGameMinutes),
      power: round1(this.power),
      water: round1(this.water),
      dutiesCompletedToday: this.dutiesCompletedToday,
      online: [...this.citizens.values()].filter((c) => c.connected).length,
    };
  }

  publicPlayers(): PlayerPublic[] {
    return [...this.citizens.values()]
      .filter((c) => c.connected)
      .map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
        x: c.x,
        y: c.y,
        z: c.z,
        yaw: c.yaw,
      }));
  }

  privateState(citizen: Citizen): PlayerPrivate {
    return {
      money: citizen.money,
      hunger: round1(citizen.hunger),
      food: citizen.food,
      dutyDoneToday: citizen.lastDutyDay === this.day,
      lastDutyDay: citizen.lastDutyDay,
      starving: citizen.hunger <= 0,
    };
  }

  join(rawName: string): { citizen: Citizen; error?: string } {
    const name = sanitizeName(rawName);
    if (!name) {
      return { citizen: dummyCitizen(), error: "Enter a display name." };
    }

    const existingId = this.byName.get(name.toLowerCase());
    if (existingId) {
      const existing = this.citizens.get(existingId)!;
      if (existing.connected) {
        return { citizen: existing, error: `${name} is already in town.` };
      }
      existing.connected = true;
      existing.lastSeenDay = this.day;
      return { citizen: existing };
    }

    const spawn = SPAWNS[(this.nextId - 1) % SPAWNS.length];
    const citizen: Citizen = {
      id: `p${this.nextId++}`,
      name,
      color: PLAYER_COLORS[(this.nextId - 2) % PLAYER_COLORS.length],
      x: spawn.x,
      y: 0,
      z: spawn.z,
      yaw: 0,
      money: START_MONEY,
      hunger: START_HUNGER,
      food: START_FOOD,
      lastDutyDay: 0,
      lastSeenDay: this.day,
      jobReadyAt: {},
      connected: true,
    };
    this.citizens.set(citizen.id, citizen);
    this.byName.set(name.toLowerCase(), citizen.id);
    this.broadcast({ type: "toast", text: `${name} arrived in Rivermoor.` });
    return { citizen };
  }

  leave(id: string): void {
    const citizen = this.citizens.get(id);
    if (!citizen) return;
    citizen.connected = false;
    this.broadcast({ type: "toast", text: `${citizen.name} left town.` });
  }

  setPose(id: string, x: number, y: number, z: number, yaw: number): void {
    const citizen = this.citizens.get(id);
    if (!citizen || !citizen.connected) return;
    if (![x, y, z, yaw].every(Number.isFinite)) return;
    citizen.x = clamp(x, -44, 44);
    citizen.y = 0;
    citizen.z = clamp(z, -44, 44);
    citizen.yaw = yaw;
  }

  interact(id: string, targetId: string): void {
    const citizen = this.citizens.get(id);
    if (!citizen || !citizen.connected) return;
    const spot = this.spots.find((s) => s.id === targetId);
    if (!spot) {
      this.send(id, { type: "toast", text: "Nothing to do here." });
      return;
    }
    const dist = Math.hypot(citizen.x - spot.x, citizen.z - spot.z);
    if (dist > INTERACT_RANGE + 0.8) {
      this.send(id, { type: "toast", text: "Move closer to interact." });
      return;
    }

    if (spot.kind === "market") {
      this.buyFood(citizen);
      return;
    }
    if (spot.kind === "home") {
      this.send(id, {
        type: "toast",
        text: `Home ledger: $${citizen.money}, food ${citizen.food}, hunger ${Math.round(citizen.hunger)}. Press F to eat.`,
      });
      return;
    }

    const job = jobById(spot.id);
    if (!job) return;
    const readyAt = citizen.jobReadyAt[job.id] ?? 0;
    if (this.totalGameMinutes < readyAt) {
      const wait = Math.ceil(readyAt - this.totalGameMinutes);
      this.send(id, {
        type: "toast",
        text: `${job.title} is cooling down (${wait} game min).`,
      });
      return;
    }

    citizen.money += job.wage;
    citizen.jobReadyAt[job.id] = this.totalGameMinutes + job.cooldownGameMinutes;
    if (job.civic && citizen.lastDutyDay !== this.day) {
      citizen.lastDutyDay = this.day;
      this.dutiesCompletedToday += 1;
    } else if (job.civic) {
      citizen.lastDutyDay = this.day;
    }
    if (job.utility?.power) this.power = clamp(this.power + job.utility.power, 0, UTILITY_MAX);
    if (job.utility?.water) this.water = clamp(this.water + job.utility.water, 0, UTILITY_MAX);

    this.send(id, {
      type: "toast",
      text: `${job.toast} Wage +$${job.wage}.`,
    });
    this.broadcast({
      type: "toast",
      text: `${citizen.name} completed: ${job.title}.`,
    });
  }

  eat(id: string): void {
    const citizen = this.citizens.get(id);
    if (!citizen || !citizen.connected) return;
    if (citizen.food <= 0) {
      this.send(id, { type: "toast", text: "No food left. Buy a ration at the Market." });
      return;
    }
    if (citizen.hunger >= MAX_HUNGER - 1) {
      this.send(id, { type: "toast", text: "You are not hungry." });
      return;
    }
    citizen.food -= 1;
    citizen.hunger = clamp(citizen.hunger + FOOD_HUNGER_RESTORE, 0, MAX_HUNGER);
    this.send(id, {
      type: "toast",
      text: `Ate a ration. Hunger ${Math.round(citizen.hunger)}.`,
    });
  }

  tick(dtSeconds: number): void {
    const prevDay = this.day;
    const prevHour = Math.floor((this.totalGameMinutes % 1440) / 60);
    this.totalGameMinutes += dtSeconds * GAME_MINUTES_PER_REAL_SECOND;
    const hoursPassed = dtSeconds * (GAME_MINUTES_PER_REAL_SECOND / 60);

    this.power = clamp(this.power - POWER_DECAY_PER_GAME_HOUR * hoursPassed, 0, UTILITY_MAX);
    this.water = clamp(this.water - WATER_DECAY_PER_GAME_HOUR * hoursPassed, 0, UTILITY_MAX);

    for (const citizen of this.citizens.values()) {
      citizen.hunger = clamp(citizen.hunger - HUNGER_PER_GAME_HOUR * hoursPassed, 0, MAX_HUNGER);
    }

    const hour = Math.floor((this.totalGameMinutes % 1440) / 60);
    if (hour !== prevHour && hour !== this.lastHour) {
      this.lastHour = hour;
    }

    if (this.day !== prevDay) {
      this.onNewDay(prevDay);
    }
  }

  snapshotFor(id: string): ServerMessage | null {
    const citizen = this.citizens.get(id);
    if (!citizen) return null;
    return {
      type: "snapshot",
      you: this.privateState(citizen),
      town: this.townState(),
      players: this.publicPlayers(),
    };
  }

  welcomeFor(citizen: Citizen): ServerMessage {
    return {
      type: "welcome",
      id: citizen.id,
      you: this.privateState(citizen),
      town: this.townState(),
      players: this.publicPlayers(),
    };
  }

  private buyFood(citizen: Citizen): void {
    if (citizen.money < FOOD_PRICE) {
      this.send(citizen.id, {
        type: "toast",
        text: `Not enough money. Food costs $${FOOD_PRICE}.`,
      });
      return;
    }
    citizen.money -= FOOD_PRICE;
    citizen.food += 1;
    this.send(citizen.id, {
      type: "toast",
      text: `Bought food for $${FOOD_PRICE}. Press F to eat.`,
    });
  }

  private onNewDay(endedDay: number): void {
    this.dutiesCompletedToday = 0;
    let missed = 0;
    for (const citizen of this.citizens.values()) {
      const wasPresent = citizen.lastSeenDay >= endedDay || citizen.connected;
      if (wasPresent && citizen.lastDutyDay < endedDay) {
        missed += 1;
        this.power = clamp(this.power - MISSED_DUTY_POWER_HIT, 0, UTILITY_MAX);
        this.water = clamp(this.water - MISSED_DUTY_WATER_HIT, 0, UTILITY_MAX);
        if (citizen.connected) {
          this.send(citizen.id, {
            type: "toast",
            text: `Day ${endedDay} ended with no civic duty. Town utilities suffered.`,
          });
        }
      }
      if (citizen.connected) citizen.lastSeenDay = this.day;
    }
    this.broadcast({
      type: "toast",
      text:
        missed > 0
          ? `Day ${this.day} begins. ${missed} missed dut${missed === 1 ? "y" : "ies"} hit power and water.`
          : `Day ${this.day} begins. The town held together overnight.`,
    });
  }

  private send(playerId: string, message: ServerMessage): void {
    for (const listener of this.listeners) listener(playerId, message);
  }

  private broadcast(message: ServerMessage): void {
    for (const listener of this.broadcasters) listener(message);
  }
}

function sanitizeName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function dummyCitizen(): Citizen {
  return {
    id: "",
    name: "",
    color: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    money: 0,
    hunger: 0,
    food: 0,
    lastDutyDay: 0,
    lastSeenDay: 0,

    jobReadyAt: {},
    connected: false,
  };
}
