export const TILE_EMPTY = 0;
export const TILE_SOLID = 1;
export const TILESET_TILE_COUNT = 640;
export const OBJECT_TYPES = Object.freeze([
    "metal",
    "goal",
    "door",
    "switch",
    "hazard",
    "vial",
    "training",
    "guard",
    "checkpoint",
]);
export const DEFAULT_OBJECT_TILES = Object.freeze({
    metal: 365,
    goal: 428,
    door: 29,
    switch: 32,
    hazard: 394,
    vial: 0,
    checkpoint: 0,
    training: 0,
    guard: 0,
});
export const DEFAULT_SOLID_TILE = 210;
