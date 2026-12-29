import type { AABB, BuildingDef, Interactable } from "./types";
import { JOBS } from "./jobs";
import { FOOD_PRICE } from "./constants";

export const BUILDINGS: BuildingDef[] = [
  {
    id: "townhall",
    name: "Town Hall",
    x: 0,
    z: -26,
    w: 14,
    d: 12,
    door: "south",
    wallColor: 0xd9ccb0,
    roofColor: 0x6d3b2c,
    floorColor: 0xb9a888,
  },
  {
    id: "market",
    name: "Market",
    x: 26,
    z: 0,
    w: 12,
    d: 14,
    door: "west",
    wallColor: 0xd08a55,
    roofColor: 0x7a3e24,
    floorColor: 0xc4a078,
  },
  {
    id: "power",
    name: "Power Station",
    x: -26,
    z: 0,
    w: 12,
    d: 14,
    door: "east",
    wallColor: 0x7d8b99,
    roofColor: 0x3d4852,
    floorColor: 0x8d97a1,
  },
  {
    id: "water",
    name: "Water Works",
    x: 0,
    z: 26,
    w: 14,
    d: 12,
    door: "north",
    wallColor: 0x5f8eaa,
    roofColor: 0x2f5368,
    floorColor: 0x8aafc0,
  },
  {
    id: "home",
    name: "Apartment",
    x: 24,
    z: 24,
    w: 11,
    d: 11,
    door: "west",
    wallColor: 0xc4a07a,
    roofColor: 0x6a4630,
    floorColor: 0xb08968,
  },
];

const WALL = 0.42;
const DOOR = 2.5;

export function buildingBounds(b: BuildingDef): AABB {
  return {
    minX: b.x - b.w / 2,
    maxX: b.x + b.w / 2,
    minZ: b.z - b.d / 2,
    maxZ: b.z + b.d / 2,
  };
}

function wallBox(minX: number, maxX: number, minZ: number, maxZ: number): AABB {
  return { minX, maxX, minZ, maxZ };
}

export function buildingWalls(b: BuildingDef): AABB[] {
  const { minX, maxX, minZ, maxZ } = buildingBounds(b);
  const walls: AABB[] = [];
  const doorHalf = DOOR / 2;

  const northSouth = (z0: number, z1: number, hasDoor: boolean) => {
    if (!hasDoor) {
      walls.push(wallBox(minX, maxX, z0, z1));
      return;
    }
    walls.push(wallBox(minX, b.x - doorHalf, z0, z1));
    walls.push(wallBox(b.x + doorHalf, maxX, z0, z1));
  };

  const eastWest = (x0: number, x1: number, hasDoor: boolean) => {
    if (!hasDoor) {
      walls.push(wallBox(x0, x1, minZ, maxZ));
      return;
    }
    walls.push(wallBox(x0, x1, minZ, b.z - doorHalf));
    walls.push(wallBox(x0, x1, b.z + doorHalf, maxZ));
  };

  northSouth(minZ, minZ + WALL, b.door === "north");
  northSouth(maxZ - WALL, maxZ, b.door === "south");
  eastWest(minX, minX + WALL, b.door === "west");
  eastWest(maxX - WALL, maxX, b.door === "east");
  return walls;
}

export function worldCollisionBoxes(): AABB[] {
  const walls: AABB[] = [];
  for (const building of BUILDINGS) {
    walls.push(...buildingWalls(building));
  }
  const bound = 42;
  const t = 1.2;
  walls.push(wallBox(-bound - t, bound + t, -bound - t, -bound));
  walls.push(wallBox(-bound - t, bound + t, bound, bound + t));
  walls.push(wallBox(-bound - t, -bound, -bound, bound));
  walls.push(wallBox(bound, bound + t, -bound, bound));
  // Plaza fountain plinth
  walls.push(wallBox(-1.3, 1.3, -1.3, 1.3));
  return walls;
}

export function interactables(): Interactable[] {
  const items: Interactable[] = JOBS.map((job) => {
    const building = BUILDINGS.find((b) => b.id === job.buildingId)!;
    return {
      id: job.id,
      kind: "job" as const,
      buildingId: job.buildingId,
      x: building.x,
      z: building.z,
      prompt: job.prompt,
    };
  });

  const market = BUILDINGS.find((b) => b.id === "market")!;
  items.push({
    id: "buy-food",
    kind: "market",
    buildingId: "market",
    x: market.x + 1.6,
    z: market.z,
    prompt: `Press E to buy food - $${FOOD_PRICE}`,
  });

  const home = BUILDINGS.find((b) => b.id === "home")!;
  items.push({
    id: "home-rest",
    kind: "home",
    buildingId: "home",
    x: home.x,
    z: home.z,
    prompt: "Press E to check your pantry notes · F to eat",
  });

  return items;
}

export function circleHitsAabb(x: number, z: number, r: number, box: AABB): boolean {
  const nearestX = Math.max(box.minX, Math.min(x, box.maxX));
  const nearestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - nearestX;
  const dz = z - nearestZ;
  return dx * dx + dz * dz < r * r;
}

export function resolveCircleAabb(x: number, z: number, r: number, box: AABB): { x: number; z: number } {
  if (!circleHitsAabb(x, z, r, box)) return { x, z };

  const nearestX = Math.max(box.minX, Math.min(x, box.maxX));
  const nearestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  let dx = x - nearestX;
  let dz = z - nearestZ;

  if (dx === 0 && dz === 0) {
    const left = x - box.minX;
    const right = box.maxX - x;
    const top = z - box.minZ;
    const bottom = box.maxZ - z;
    const min = Math.min(left, right, top, bottom);
    if (min === left) return { x: box.minX - r, z };
    if (min === right) return { x: box.maxX + r, z };
    if (min === top) return { x, z: box.minZ - r };
    return { x, z: box.maxZ + r };
  }

  const len = Math.hypot(dx, dz) || 1;
  dx /= len;
  dz /= len;
  return { x: nearestX + dx * r, z: nearestZ + dz * r };
}

export function moveWithCollision(
  x: number,
  z: number,
  dx: number,
  dz: number,
  radius: number,
  boxes: AABB[],
): { x: number; z: number } {
  let nx = x + dx;
  let nz = z;
  for (const box of boxes) {
    const resolved = resolveCircleAabb(nx, nz, radius, box);
    nx = resolved.x;
    nz = resolved.z;
  }
  nz += dz;
  for (const box of boxes) {
    const resolved = resolveCircleAabb(nx, nz, radius, box);
    nx = resolved.x;
    nz = resolved.z;
  }
  return { x: nx, z: nz };
}
