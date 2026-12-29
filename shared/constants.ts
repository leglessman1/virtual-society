/** 1 game day lasts this many real milliseconds. */
export const REAL_MS_PER_GAME_DAY = 4 * 60 * 1000;

/** Game minutes advanced per real second. 1440 / 240s = 6. */
export const GAME_MINUTES_PER_REAL_SECOND = 1440 / (REAL_MS_PER_GAME_DAY / 1000);

export const TICK_HZ = 20;
export const SNAPSHOT_HZ = 15;

export const WORLD_HALF = 42;
export const PLAYER_RADIUS = 0.38;
export const PLAYER_HEIGHT = 1.7;
export const EYE_HEIGHT = 1.58;
export const WALK_SPEED = 5.4;
export const STARVE_SPEED = 2.3;
export const INTERACT_RANGE = 2.6;

export const START_MONEY = 25;
export const START_HUNGER = 82;
export const START_FOOD = 1;
export const FOOD_PRICE = 10;
export const FOOD_HUNGER_RESTORE = 42;
export const MAX_HUNGER = 100;

/** Hunger lost per game hour. */
export const HUNGER_PER_GAME_HOUR = 4.2;

export const UTILITY_MAX = 100;
export const POWER_DECAY_PER_GAME_HOUR = 1.15;
export const WATER_DECAY_PER_GAME_HOUR = 1.0;
export const MISSED_DUTY_POWER_HIT = 10;
export const MISSED_DUTY_WATER_HIT = 10;

export const NAME_MAX = 18;
export const NAME_STORAGE_KEY = "virtual-society-name";

export const PLAYER_COLORS = [
  0xe07a5f, 0x3d8bfd, 0x81b29a, 0xf2cc8f, 0x9b5de5, 0x00bbf9, 0xf15bb5, 0xfee440,
];
