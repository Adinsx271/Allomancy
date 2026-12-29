export const SCREEN_WIDTH = 816;
export const SCREEN_HEIGHT = 480;
export const HERO_SIZE = Object.freeze([30, 58]);
export const TILE_SIZE = 32;
export const FIXED_TIME_STEP = 1 / 60;
export const MAX_FRAME_TIME = 0.25;
export const GAMEPLAY = Object.freeze({
    gravity: 900,
    startingCoins: 5,
    vialRefill: 50,
    burnCapacity: 100,
    extraTargetBurn: 0.5,
    burnPerSecond: 7.5,
    metalRange: 520,
    metalAimTolerance: 30,
    maximumHealth: 100,
    healthRegeneration: 2,
    pewterRegenerationMultiplier: 2,
    safeFallSpeed: 420,
    fallDamagePerSpeed: 0.12,
    pewterFallDamageMultiplier: 0.55,
});

export const GUARD = Object.freeze({
    health: 6,
    sight: 300,
    pursuit: 420,
    reach: 48,
    windup: 0.35,
    recovery: 1.2,
    damage: 15,
    patrolTiles: 3,
    walk: 56,
    run: 112,
    knockback: 180,
    size: Object.freeze([28, 52]),
});

export const GUARD_SETTINGS = Object.freeze([
    "health",
    "sight",
    "pursuit",
    "reach",
    "windup",
    "damage",
    "recovery",
    "patrolTiles",
]);
