import { LevelCore } from "../levelCore.js";

export const TILE_SIZE = 32;
export const TILE = Object.freeze({
    empty: 0,
    solid: 1,
    metal: 2,
    goal: 3,
    door: 4,
    switch: 5,
    hazard: 6,
});
export const TILESET_COLUMNS = 64;
export const TILESET_ROWS = 10;
export const DEFAULT_VISUAL = Object.freeze({
    [TILE.solid]: 18 + TILESET_COLUMNS * 3,
    [TILE.metal]: 45 + TILESET_COLUMNS * 5,
    [TILE.goal]: 44 + TILESET_COLUMNS * 6,
    [TILE.door]: LevelCore.DEFAULT_OBJECT_TILES.door,
    [TILE.switch]: LevelCore.DEFAULT_OBJECT_TILES.switch,
    [TILE.hazard]: LevelCore.DEFAULT_OBJECT_TILES.hazard,
});
export const TILE_NAMES = Object.freeze({
    0: "Leer",
    1: "Fester Block",
    2: "Metall",
    3: "Ausgang",
    4: "Tür",
    5: "Schalter",
    6: "Gefahr",
});
export const TILE_COLORS = Object.freeze({
    1: ["#5d687f", "#8490a8"],
    2: ["#178fba", "#77dcff"],
    3: ["#c29d22", "#ffe47b"],
    4: ["#754a2b", "#d29a68"],
    5: ["#9c7718", "#f6cd58"],
    6: ["#992f35", "#ff7770"],
});

export function createBlankLevel(name, width, height, withFloor = false) {
    const safeWidth = clampInteger(width, 8, 300);
    const safeHeight = clampInteger(height, 8, 120);
    const result = {
        fileName: "level-01.json",
        name: String(name ?? "").trim() || "Unbenanntes Level",
        width: safeWidth,
        height: safeHeight,
        spawn: [Math.min(6.5, safeWidth - 0.5), Math.max(1, safeHeight - 7)],
        tiles: createTileGrid(safeWidth, safeHeight),
        visuals: createVisualGrid(safeWidth, safeHeight),
        goalTargets: {},
        objectData: {},
    };
    if (withFloor) {
        const surface = Math.max(1, safeHeight - 7);
        for (let y = surface; y < safeHeight; y++) {
            result.tiles[y].fill(TILE.solid);
            result.visuals[y].fill(DEFAULT_VISUAL[TILE.solid]);
        }
    }
    return result;
}

export function createTileGrid(width, height) {
    return Array.from({ length: height }, () => Array(width).fill(TILE.empty));
}

export function createVisualGrid(width, height) {
    return Array.from({ length: height }, () => Array(width).fill(null));
}

export function clampInteger(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, Math.round(Number(value) || minimum)));
}

export function coordinateKey(x, y) {
    return `${x},${y}`;
}

export function getTypeForTile(value) {
    return Object.keys(TILE).find((name) => TILE[name] === value) ?? "empty";
}

export function normalizedRectangle(start, end) {
    const x = Math.min(start.x, end.x);
    const y = Math.min(start.y, end.y);
    return { x, y, width: Math.abs(start.x - end.x) + 1, height: Math.abs(start.y - end.y) + 1 };
}

export function roundCoordinate(value) {
    return Math.round(value * 100) / 100;
}

export function slugify(value) {
    return value
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

export function normalizeLevelFileName(value) {
    const trimmed = String(value ?? "").trim();
    const base = trimmed || "level";
    return base.toLowerCase().endsWith(".json") ? base : `${base}.json`;
}

export function validateVisualTile(value, fallback) {
    const tileIndex = value ?? fallback;
    if (!Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex >= TILESET_COLUMNS * TILESET_ROWS) {
        throw new Error(`Ungültiger Tileset-Index: ${tileIndex}`);
    }
    return tileIndex;
}

export function serializeLevel(level) {
    const objects = [];
    for (let y = 0; y < level.height; y++) {
        for (let x = 0; x < level.width; x++) {
            const value = level.tiles[y][x];
            if (value < TILE.metal) continue;
            const type = getTypeForTile(value);
            const key = coordinateKey(x, y);
            const data = level.objectData[key];
            if (!data?.id) throw new Error(`Objekt bei ${key} besitzt keine ID.`);
            const object = { id: data.id, type, x, y, tile: level.visuals[y][x] ?? DEFAULT_VISUAL[value] };
            if (type === "goal") {
                const targetLevel = level.goalTargets[key]?.trim();
                if (targetLevel) object.targetLevel = targetLevel;
            } else if (type === "switch" && data.targetDoor) object.targetDoor = data.targetDoor;
            else if (type === "door" && data.open) object.open = true;
            else if (type === "hazard") object.damage = data.damage ?? 1;
            objects.push(object);
        }
    }
    const definition = {
        name: level.name.trim() || "Unbenanntes Level",
        width: level.width,
        height: level.height,
        spawn: level.spawn.map(roundCoordinate),
        areas: compressSolidTiles(level),
        objects,
    };
    return LevelCore.normalizeLevelDefinition(definition, level.fileName);
}

export function parseDefinition(definition, fileName = "level.json") {
    const normalized = LevelCore.normalizeLevelDefinition(definition, fileName);
    if (normalized.width < 8 || normalized.width > 300 || normalized.height < 8 || normalized.height > 120) {
        throw new Error("Die Levelgröße liegt außerhalb des unterstützten Bereichs.");
    }
    const parsed = createBlankLevel(normalized.name, normalized.width, normalized.height);
    parsed.fileName = fileName;
    parsed.spawn = [...normalized.spawn];
    for (const area of normalized.areas) {
        for (let y = area.y; y < area.y + area.height; y++) {
            for (let x = area.x; x < area.x + area.width; x++) {
                parsed.tiles[y][x] = TILE.solid;
                parsed.visuals[y][x] = area.tile;
            }
        }
    }
    for (const object of normalized.objects) {
        const value = TILE[object.type];
        const key = coordinateKey(object.x, object.y);
        parsed.tiles[object.y][object.x] = value;
        parsed.visuals[object.y][object.x] = object.tile;
        parsed.objectData[key] = { type: object.type, id: object.id };
        if (object.type === "goal") parsed.goalTargets[key] = object.targetLevel ?? "";
        else if (object.type === "switch") parsed.objectData[key].targetDoor = object.targetDoor ?? "";
        else if (object.type === "door") parsed.objectData[key].open = object.open;
        else if (object.type === "hazard") parsed.objectData[key].damage = object.damage;
    }
    return parsed;
}

function compressSolidTiles(level) {
    const visited = createTileGrid(level.width, level.height).map((row) => row.map(Boolean));
    const areas = [];
    for (let y = 0; y < level.height; y++) {
        for (let x = 0; x < level.width; x++) {
            if (visited[y][x] || level.tiles[y][x] !== TILE.solid) continue;
            let width = 1;
            const visualTile = level.visuals[y][x] ?? DEFAULT_VISUAL[TILE.solid];
            while (
                x + width < level.width &&
                !visited[y][x + width] &&
                level.tiles[y][x + width] === TILE.solid &&
                (level.visuals[y][x + width] ?? DEFAULT_VISUAL[TILE.solid]) === visualTile
            )
                width++;
            let height = 1;
            while (
                y + height < level.height &&
                rowIsSolidAndUnvisited(level, x, y + height, width, visited, visualTile)
            )
                height++;
            for (let areaY = y; areaY < y + height; areaY++) {
                for (let areaX = x; areaX < x + width; areaX++) visited[areaY][areaX] = true;
            }
            areas.push({ type: "solid", x, y, width, height, tile: visualTile });
        }
    }
    return areas;
}

function rowIsSolidAndUnvisited(level, x, y, width, visited, visualTile) {
    for (let column = x; column < x + width; column++) {
        if (
            visited[y][column] ||
            level.tiles[y][column] !== TILE.solid ||
            (level.visuals[y][column] ?? DEFAULT_VISUAL[TILE.solid]) !== visualTile
        )
            return false;
    }
    return true;
}
