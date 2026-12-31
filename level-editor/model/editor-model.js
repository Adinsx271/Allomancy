import { noteDense, columnRanges } from "./columns.js";
import { LevelCore } from "../../shared/levels/levelModel.js";

import { isValidLevelSize } from "../../shared/levels/levelValidation.js";

import { guardFields, TILE_SIZE } from "../../shared/config/config.js";
export { TILE_SIZE };
export const TILE = Object.freeze({
    empty: 0,
    solid: 1,
    metal: 2,
    goal: 3,
    door: 4,
    switch: 5,
    hazard: 6,
    vial: 7,
    training: 8,
    guard: 9,
    checkpoint: 10,
});
export const TILESET_COLUMNS = 64;
export const TILESET_ROWS = 10;
export const DEFAULT_VISUAL = Object.freeze({
    [TILE.solid]: 18 + TILESET_COLUMNS * 3,
    [TILE.metal]: 45 + TILESET_COLUMNS * 5,
    [TILE.goal]: 44 + TILESET_COLUMNS * 6,
    [TILE.door]: LevelCore.DEFAULT_OBJECT_TILES.door,
    [TILE.switch]: LevelCore.DEFAULT_OBJECT_TILES.switch,
    [TILE.checkpoint]: LevelCore.DEFAULT_OBJECT_TILES.checkpoint,
    [TILE.guard]: LevelCore.DEFAULT_OBJECT_TILES.guard,
    [TILE.training]: LevelCore.DEFAULT_OBJECT_TILES.training,
    [TILE.vial]: LevelCore.DEFAULT_OBJECT_TILES.vial,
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
    7: "Metallphiole",
    8: "Trainingsziel",
    9: "Wache",
    10: "Checkpoint",
});
export const TILE_COLORS = Object.freeze({
    1: ["#5d687f", "#8490a8"],
    2: ["#178fba", "#77dcff"],
    3: ["#c29d22", "#ffe47b"],
    4: ["#754a2b", "#d29a68"],
    5: ["#9c7718", "#f6cd58"],
    10: ["#265456", "#76ffcf"],
    9: ["#732e30", "#f1ac55"],
    8: ["#ba443b", "#ffe6ab"],
    7: ["#137c85", "#61f4db"],
    6: ["#992f35", "#ff7770"],
});

export function createBlankLevel(name, width, height, withFloor = false) {
    if (!isValidLevelSize(width, height)) throw new Error("Ungültige Levelgröße");
    const surface = Math.min(height, Math.max(2, height - 7));
    const result = {
        fileName: "level-01.json",
        name: String(name ?? "").trim() || "Unbenanntes Level",
        width,
        height,
        spawn: [Math.min(6.5, width - 0.5), surface],
        tiles: createTileGrid(width, height),
        visuals: createVisualGrid(width, height),
        goalTargets: {},
        objectData: {},
    };
    if (withFloor) {
        for (let y = surface; y < height; y++) {
            result.tiles[y] = noteDense(Array(width).fill(TILE.solid));
            result.visuals[y] = noteDense(Array(width).fill(DEFAULT_VISUAL[TILE.solid]));
        }
    }
    return result;
}

// Kleine Karten behalten feste Zeilen. Bei großen Karten sind fehlende Zellen leer.
// Die logische Breite steht immer am Level, unabhängig vom belegten Zeilenende.
function createRows(width, height, empty) {
    const compact = width * height >= 65536;
    return Array.from({ length: height }, () => (compact ? [] : Array(width).fill(empty)));
}

export function createTileGrid(width, height) {
    return createRows(width, height, TILE.empty);
}

export function createVisualGrid(width, height) {
    return createRows(width, height, null);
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
    const ordered = [];
    const areas = [];
    // Objekt- und Geländesuche teilen einen Durchlauf. Pro Spalte gilt das exklusive Ende der letzten Fläche.
    // Bei sehr breiten Karten bleiben unbenutzte Spalten undefiniert.
    const coveredUntil = level.width <= 65536 ? new Uint32Array(level.width) : [];
    for (let y = 0; y < level.height; y++) {
        const row = level.tiles[y];
        if (!row.length) continue;
        const ranges = columnRanges(row);
        for (let i = 0; i < ranges.length; i++) {
            const start = ranges[i][0],
                end = ranges[i][1];
            for (let x = start; x < end; x++) {
                const value = row[x] ?? TILE.empty;
                if (value === TILE.solid && !(coveredUntil[x] > y)) {
                    const width = appendSolidArea(level, x, y, coveredUntil, areas);
                    // Eine über die gesamte Breite geprüfte Fläche enthält keine Objekte.
                    if (width === level.width) y += areas.at(-1).height - 1;
                    x += width - 1;
                    continue;
                }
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
                if (type === "metal" && data.metalAmount !== undefined) object.metalAmount = data.metalAmount;
                if (type === "guard") for (const key of guardFields(data)) object[key] = data[key];
                if (data.sourceIndex !== undefined)
                    ordered.push({ index: data.sourceIndex, slot: objects.length, object });
                objects.push(object);
            }
        }
    }
    // Gleichstände bei Gefahren, Ausgängen und Metallzielen hängen von der Reihenfolge ab.
    // Neue Objekte behalten ihren Rasterplatz, importierte ihre relative Priorität.
    const sorted = ordered.slice().sort((a, b) => a.index - b.index);
    ordered.forEach(({ slot }, i) => {
        objects[slot] = sorted[i].object;
    });
    const definition = {
        name: level.name.trim() || "Unbenanntes Level",
        width: level.width,
        height: level.height,
        spawn: [...level.spawn],
        areas,
        objects,
    };
    return LevelCore.normalizeLevelDefinition(definition, level.fileName);
}

export function parseDefinition(definition, fileName = "level.json", beforeAllocation) {
    const normalized = LevelCore.normalizeLevelDefinition(definition, fileName);
    beforeAllocation?.(normalized);
    const parsed = createBlankLevel(normalized.name, normalized.width, normalized.height);
    parsed.fileName = fileName;
    parsed.spawn = [...normalized.spawn];
    for (const area of normalized.areas) {
        for (let y = area.y; y < area.y + area.height; y++) {
            if (area.width >= parsed.width / 2) {
                // Breite Flächen ohne wiederholtes dynamisches Wachstum eintragen.
                const end = area.x + area.width;
                const tiles = parsed.tiles[y],
                    visuals = parsed.visuals[y];
                if (tiles.length < end) tiles.length = end;
                if (visuals.length < end) visuals.length = end;
                tiles.fill(TILE.solid, area.x, end);
                visuals.fill(area.tile, area.x, end);
                noteDense(tiles);
                noteDense(visuals);
                continue;
            }
            for (let x = area.x; x < area.x + area.width; x++) {
                parsed.tiles[y][x] = TILE.solid;
                parsed.visuals[y][x] = area.tile;
            }
        }
    }
    for (const [sourceIndex, object] of normalized.objects.entries()) {
        const value = TILE[object.type];
        const key = coordinateKey(object.x, object.y);
        parsed.tiles[object.y][object.x] = value;
        parsed.visuals[object.y][object.x] = object.tile;
        parsed.objectData[key] = { type: object.type, id: object.id, sourceIndex };
        if (object.type === "metal" && object.metalAmount !== undefined)
            parsed.objectData[key].metalAmount = object.metalAmount;
        if (object.type === "guard")
            for (const field of guardFields(object)) parsed.objectData[key][field] = object[field];
        if (object.type === "goal") parsed.goalTargets[key] = object.targetLevel ?? "";
        else if (object.type === "switch") parsed.objectData[key].targetDoor = object.targetDoor ?? "";
        else if (object.type === "door") parsed.objectData[key].open = object.open;
        else if (object.type === "hazard") parsed.objectData[key].damage = object.damage;
    }
    return parsed;
}

function appendSolidArea(level, x, y, coveredUntil, areas) {
    let width = 1;
    const visualTile = level.visuals[y][x] ?? DEFAULT_VISUAL[TILE.solid];
    while (
        x + width < level.width &&
        !(coveredUntil[x + width] > y) &&
        level.tiles[y][x + width] === TILE.solid &&
        (level.visuals[y][x + width] ?? DEFAULT_VISUAL[TILE.solid]) === visualTile
    )
        width++;
    let height = 1;
    while (y + height < level.height && matchesSolidRow(level, x, y + height, width, visualTile)) height++;
    if (Array.isArray(coveredUntil)) {
        for (let i = x; i < x + width; i++) coveredUntil[i] = y + height;
    } else coveredUntil.fill(y + height, x, x + width);

    areas.push({ type: "solid", x, y, width, height, tile: visualTile });
    return width;
}

// Frühere Rechtecke beginnen spätestens in der aktuellen Startzeile.
// Freie Spalten dieser Zeile können deshalb darunter nicht bereits belegt sein.
function matchesSolidRow(level, x, y, width, visualTile) {
    const tiles = level.tiles[y],
        visuals = level.visuals[y];
    for (let column = x; column < x + width; column++) {
        if (tiles[column] !== TILE.solid || (visuals[column] ?? DEFAULT_VISUAL[TILE.solid]) !== visualTile)
            return false;
    }
    return true;
}

export function renameObject(level, key, id) {
    const object = level.objectData[key];
    const objects = Object.values(level.objectData);
    const next = id.trim();
    if (!next || objects.some((other) => other !== object && other.id === next))
        throw new Error("Objekt-ID fehlt oder ist bereits vergeben.");
    if (object.type === "door") {
        for (const other of objects)
            if (other.type === "switch" && other.targetDoor === object.id) other.targetDoor = next;
    }
    object.id = next;
}
