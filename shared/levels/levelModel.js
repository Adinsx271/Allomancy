import { createTerrainChunks } from "./terrainChunks.js";
import {
    TILE_EMPTY,
    TILE_SOLID,
    TILESET_TILE_COUNT,
    OBJECT_TYPES,
    DEFAULT_OBJECT_TILES,
    DEFAULT_SOLID_TILE,
} from "../config/tiles.js";
import { normalizeLevelDefinition, getSpawnIssue } from "./levelValidation.js";
import { findReachableLevels, findCycles } from "./levelGraph.js";
import { normalizeManifest, getTargetLevel, isBlockingObject, resolveGoalTransition } from "./levelTransitions.js";

function buildRuntimeLevel(definition, fileName, tileSize) {
    const normalized = normalizeLevelDefinition(definition, fileName);
    const issue = getSpawnIssue(normalized);
    if (issue) throw new Error(`${fileName}: ${issue}`);
    // Kleine Karten behalten den direkten Zeilenzugriff. Der Schwellwert wählt nur die Speicherform.
    const { tiles, visualTiles } =
        normalized.width * normalized.height > 65536
            ? { tiles: createTerrainChunks(normalized) }
            : buildRows(normalized);
    const objects = normalized.objects.map((object) => ({
        ...object,
        position: [(object.x + 0.5) * tileSize, (object.y + 0.5) * tileSize],
        active: false,
        open: object.type === "door" ? object.open : undefined,
    }));
    return {
        tiles,
        metadata: {
            fileName,
            name: normalized.name,
            spawnPosition: [normalized.spawn[0] * tileSize, normalized.spawn[1] * tileSize],
            visualTiles,
            objects,
        },
    };
}

function buildRows(normalized) {
    // Nur der Aufbau schreibt Terrain. Bei der ersten Fläche bekommt die Zeile eigene Rasterdaten.
    const empty = Object.freeze(Array(normalized.width).fill(TILE_EMPTY));
    const blank = Object.freeze(Array(normalized.width).fill(null));
    const tiles = Array(normalized.height).fill(empty);
    const visualTiles = Array(normalized.height).fill(blank);
    for (const area of normalized.areas) {
        for (let row = area.y; row < area.y + area.height; row++) {
            if (tiles[row] === empty) {
                tiles[row] = Array(normalized.width).fill(TILE_EMPTY);
                visualTiles[row] = Array(normalized.width).fill(null);
            }
            for (let column = area.x; column < area.x + area.width; column++) {
                tiles[row][column] = TILE_SOLID;
                visualTiles[row][column] = area.tile;
            }
        }
    }
    return { tiles, visualTiles };
}

function validateProject(manifestInput, definitionsByFile) {
    const errors = [];
    const warnings = [];
    let manifest;
    try {
        manifest = normalizeManifest(manifestInput);
    } catch (error) {
        return { errors: [error.message], warnings, edges: [], cycles: [] };
    }
    const definitions = new Map();
    for (const fileName of manifest.levels) {
        const raw = definitionsByFile instanceof Map ? definitionsByFile.get(fileName) : definitionsByFile?.[fileName];
        if (!raw) {
            errors.push(`Leveldatei fehlt: ${fileName}`);
            continue;
        }
        try {
            definitions.set(fileName, normalizeLevelDefinition(raw, fileName));
        } catch (error) {
            errors.push(error.message);
        }
    }
    const edges = [];
    for (const [fileName, definition] of definitions) {
        const issue = getSpawnIssue(definition);
        if (issue) errors.push(`${fileName}: ${issue}`);
        const doorIds = new Set(
            definition.objects.filter((object) => object.type === "door").map((object) => object.id),
        );
        for (const object of definition.objects) {
            if (object.type === "goal") {
                if (!object.targetLevel) warnings.push(`${fileName}: Ausgang ${object.id} beendet das Spiel.`);
                else if (!manifest.levels.includes(object.targetLevel))
                    errors.push(`${fileName}: ${object.id} verweist auf unbekanntes Level ${object.targetLevel}.`);
                else edges.push({ from: fileName, to: object.targetLevel, objectId: object.id });
            }
            if (object.type === "switch" && object.targetDoor && !doorIds.has(object.targetDoor)) {
                errors.push(`${fileName}: Schalter ${object.id} verweist auf unbekannte Tür ${object.targetDoor}.`);
            }
        }
    }
    const cycles = findCycles(manifest.levels, edges);
    for (const cycle of cycles) warnings.push(`Zyklus: ${cycle.join(" → ")}`);
    const reachable = findReachableLevels(manifest.startLevel, edges);
    for (const fileName of manifest.levels) {
        if (!reachable.has(fileName)) warnings.push(`Vom Startlevel nicht erreichbar: ${fileName}`);
    }
    return { errors, warnings, edges, cycles };
}

const LevelCore = Object.freeze({
    TILE_EMPTY,
    TILE_SOLID,
    TILESET_TILE_COUNT,
    OBJECT_TYPES,
    DEFAULT_OBJECT_TILES,
    DEFAULT_SOLID_TILE,
    normalizeManifest,
    normalizeLevelDefinition,
    buildRuntimeLevel,
    validateProject,
    findCycles,
    findReachableLevels,
    getTargetLevel,
    isBlockingObject,
    resolveGoalTransition,
});
export {
    LevelCore,
    TILE_EMPTY,
    TILE_SOLID,
    TILESET_TILE_COUNT,
    OBJECT_TYPES,
    DEFAULT_OBJECT_TILES,
    DEFAULT_SOLID_TILE,
    normalizeManifest,
    normalizeLevelDefinition,
    buildRuntimeLevel,
    validateProject,
    findCycles,
    findReachableLevels,
    getTargetLevel,
    isBlockingObject,
    resolveGoalTransition,
};
