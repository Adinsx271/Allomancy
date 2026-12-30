import { createSpatialIndex } from "./SpatialIndex.js";
import { TILE_SIZE } from "../../shared/config/config.js";
import { createGuard } from "../entities/Enemy.js";
import { resetTrainingTarget } from "../combat/CombatSystem.js";

import { LevelCore } from "../../shared/levels/levelModel.js";

const levelMetadata = new WeakMap();

// Indizes behalten die Reihenfolge und referenzieren dieselben veränderlichen Objekte.
export function registerLevel(runtime) {
    const metadata = runtime.metadata;
    metadata.objects.forEach((object) => {
        if (object.type === "door") object.initialOpen = object.open;
    });
    metadata.metalObjects = metadata.objects.filter((object) => object.type === "metal");
    metadata.metalTargets = metadata.metalObjects.map((object) => ({
        position: object.position,
        type: "block",
        object,
    }));
    metadata.objectIndex = createSpatialIndex(metadata.objects, (o) => [o.x * TILE_SIZE, o.y * TILE_SIZE]);
    metadata.anchorIndex = createSpatialIndex(metadata.metalTargets, (t) => t.position);
    metadata.goals = metadata.objects.filter((object) => object.type === "goal");
    metadata.blockingObjects = new Map(
        metadata.objects
            .filter((object) => object.type === "metal" || object.type === "door")
            .map((object) => [object.y * levelWidth(runtime.tiles) + object.x, object]),
    );
    metadata.training = metadata.objects
        .filter((object) => object.type === "training")
        .map((object) => {
            object.body = { position: object.position };
            return object.body;
        });
    metadata.training.forEach(resetTrainingTarget);
    metadata.guards = metadata.objects.filter((object) => object.type === "guard").map(createGuard);
    metadata.combatants = [...metadata.training, ...metadata.guards];
    metadata.checkpoints = metadata.objects.filter((o) => o.type === "checkpoint");
    metadata.vials = metadata.objects.filter((object) => object.type === "vial");
    metadata.hazards = metadata.objects.filter((object) => object.type === "hazard");
    metadata.switches = metadata.objects.filter((object) => object.type === "switch");
    metadata.doors = new Map(
        metadata.objects.filter((object) => object.type === "door").map((door) => [door.id, door]),
    );
    levelMetadata.set(runtime.tiles, metadata);
    return runtime.tiles;
}

export function getLevelMetadata(level) {
    const metadata = levelMetadata.get(level);
    if (!metadata) throw new Error("Metadaten für das Level fehlen.");
    return metadata;
}

export const levelWidth = (level) => level.width ?? level[0].length;
export const levelHeight = (level) => level.height ?? level.length;
export const levelObjects = (level) => getLevelMetadata(level).objects;
export const levelGuards = (level) => getLevelMetadata(level).guards;
export const combatTargets = (level) => getLevelMetadata(level).combatants;
export const trainingTargets = (level) => getLevelMetadata(level).training;
export const levelVials = (level) => getLevelMetadata(level).vials;
export const levelHazards = (level) => getLevelMetadata(level).hazards;
export const levelSwitches = (level) => getLevelMetadata(level).switches;
export const doorById = (level, id) => getLevelMetadata(level).doors.get(id);
export const levelGoals = (level) => getLevelMetadata(level).goals;
export const fixedMetalTargets = (level) => getLevelMetadata(level).metalTargets;
export const levelSpawn = (level) => getLevelMetadata(level).spawnPosition;

// Aufrufer begrenzen die Koordinaten auf das Raster.
export const hasSolidTerrain = (level, column, row) =>
    level.tileAt ? level.tileAt(column, row) >= 0 : level[row][column] === LevelCore.TILE_SOLID;
export const visualTileAt = (level, column, row) => {
    const tile = level.tileAt ? level.tileAt(column, row) : getLevelMetadata(level).visualTiles[row][column];
    return tile === null || tile === undefined || tile < 0 ? LevelCore.DEFAULT_SOLID_TILE : tile;
};

export function isSolidTile(level, column, row) {
    if (column < 0 || column >= levelWidth(level)) return true;
    if (row < 0 || row >= levelHeight(level)) return false;
    if (hasSolidTerrain(level, column, row)) return true;
    return LevelCore.isBlockingObject(getLevelMetadata(level).blockingObjects.get(row * levelWidth(level) + column));
}

export function visibleObjects(level, left, top, right, bottom) {
    const { objects, objectIndex } = getLevelMetadata(level);
    const indices = objectIndex(left - TILE_SIZE, top - TILE_SIZE, right, bottom);
    return indices ? indices.map((i) => objects[i]) : objects;
}
