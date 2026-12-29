export type BuildingId = "townhall" | "market" | "power" | "water" | "home";

export type DoorSide = "north" | "south" | "east" | "west";

export interface BuildingDef {
  id: BuildingId;
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
  door: DoorSide;
  wallColor: number;
  roofColor: number;
  floorColor: number;
}

export interface JobDef {
  id: string;
  title: string;
  buildingId: BuildingId;
  prompt: string;
  wage: number;
  civic: boolean;
  cooldownGameMinutes: number;
  utility?: {
    power?: number;
    water?: number;
  };
  toast: string;
}

export interface MarketGood {
  id: "food";
  name: string;
  price: number;
  prompt: string;
}

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface PlayerPublic {
  id: string;
  name: string;
  color: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface PlayerPrivate {
  money: number;
  hunger: number;
  food: number;
  dutyDoneToday: boolean;
  lastDutyDay: number;
  starving: boolean;
}

export interface TownState {
  day: number;
  gameMinutes: number;
  clock: string;
  power: number;
  water: number;
  dutiesCompletedToday: number;
  online: number;
}

export interface Interactable {
  id: string;
  kind: "job" | "market" | "home";
  buildingId: BuildingId;
  x: number;
  z: number;
  prompt: string;
}

export type ClientMessage =
  | { type: "join"; name: string }
  | { type: "pose"; x: number; y: number; z: number; yaw: number }
  | { type: "interact"; targetId: string }
  | { type: "eat" };

export type ServerMessage =
  | {
      type: "welcome";
      id: string;
      you: PlayerPrivate;
      town: TownState;
      players: PlayerPublic[];
    }
  | {
      type: "snapshot";
      you: PlayerPrivate;
      town: TownState;
      players: PlayerPublic[];
    }
  | { type: "toast"; text: string }
  | { type: "error"; text: string };
