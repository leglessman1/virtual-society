import type { JobDef, MarketGood } from "./types";
import { FOOD_PRICE } from "./constants";

/**
 * Data-driven civic jobs. Add more entries here later; the server and HUD
 * pick them up without new interaction code.
 */
export const JOBS: JobDef[] = [
  {
    id: "file-report",
    title: "File civic report",
    buildingId: "townhall",
    prompt: "Press E to file a civic report / claim job",
    wage: 22,
    civic: true,
    cooldownGameMinutes: 80,
    toast: "Report filed at Town Hall.",
  },
  {
    id: "check-generators",
    title: "Check generators",
    buildingId: "power",
    prompt: "Press E to check generators",
    wage: 30,
    civic: true,
    cooldownGameMinutes: 80,
    utility: { power: 16 },
    toast: "Generators checked. Town power recovered.",
  },
  {
    id: "inspect-pumps",
    title: "Inspect pumps",
    buildingId: "water",
    prompt: "Press E to inspect pumps",
    wage: 30,
    civic: true,
    cooldownGameMinutes: 80,
    utility: { water: 16 },
    toast: "Pumps inspected. Town water recovered.",
  },
];

export const MARKET_GOODS: MarketGood[] = [
  {
    id: "food",
    name: "Ration pack",
    price: FOOD_PRICE,
    prompt: `Press E to buy food - $${FOOD_PRICE}`,
  },
];

export function jobById(id: string): JobDef | undefined {
  return JOBS.find((job) => job.id === id);
}
