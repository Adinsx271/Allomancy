import { isBlockingObject } from "./levelTransitions.js";
import { EQUIPMENT, guardFields, GUARD, HERO_SIZE, TILE_SIZE } from "../config/config.js";
import { TILESET_TILE_COUNT, OBJECT_TYPES, DEFAULT_OBJECT_TILES, DEFAULT_SOLID_TILE } from "../config/tiles.js";
export function isValidLevelSize(width, height) {
    // Das aktuelle Raster benötigt gültige JS-Arraylängen und exakte Zellindizes.
    const validAxis = (value) => value > 0 && value >>> 0 === value && Number.isSafeInteger(value * TILE_SIZE);
    return validAxis(width) && validAxis(height) && Number.isSafeInteger(width * height);
}

export const LEVEL_FORMAT_VERSION = 1;
export function normalizeLevelDefinition(definition, fileName = "level.json") {
    if (definition?.formatVersion !== undefined && definition.formatVersion !== LEVEL_FORMAT_VERSION)
        throw new Error(
            fileName + ": Nicht unterstützte Level-Formatversion. Erwartet wird Version " + LEVEL_FORMAT_VERSION + ".",
        );
    if (!definition || !isValidLevelSize(definition.width, definition.height)) {
        throw new Error(
            `${fileName}: Ungültige Levelgröße. Breite und Höhe müssen positive, im Raster darstellbare ganze Zahlen sein.`,
        );
    }
    if (!Array.isArray(definition.spawn) || definition.spawn.length !== 2 || !definition.spawn.every(Number.isFinite)) {
        throw new Error(`${fileName}: Der Spawnpunkt fehlt oder ist ungültig.`);
    }
    if (
        definition.spawn[0] < 0 ||
        definition.spawn[0] >= definition.width ||
        definition.spawn[1] < 0 ||
        definition.spawn[1] > definition.height
    ) {
        throw new Error(fileName + ": Der Spawnpunkt liegt außerhalb des Levels.");
    }
    if (definition.areas !== undefined && !Array.isArray(definition.areas)) {
        throw new Error(fileName + ": areas muss eine Liste sein.");
    }
    if (definition.objects !== undefined && !Array.isArray(definition.objects)) {
        throw new Error(fileName + ": objects muss eine Liste sein.");
    }
    const areas = (definition.areas ?? []).map((area, index) => normalizeArea(area, definition, fileName, index));
    const usedIds = new Set();
    const usedPositions = new Set();
    const objects = (definition.objects ?? []).map((object, index) => {
        const normalized = normalizeObject(object, definition, fileName, index);
        if (usedIds.has(normalized.id)) throw new Error(`${fileName}: Doppelte Objekt-ID ${normalized.id}.`);
        const positionKey = `${normalized.x},${normalized.y}`;
        if (usedPositions.has(positionKey)) throw new Error(`${fileName}: Mehrere Objekte bei ${positionKey}.`);
        if (
            areas.some(
                (area) =>
                    normalized.x >= area.x &&
                    normalized.x < area.x + area.width &&
                    normalized.y >= area.y &&
                    normalized.y < area.y + area.height,
            )
        ) {
            throw new Error(`${fileName}: Objekt ${normalized.id} überlappt feste Geometrie.`);
        }
        usedIds.add(normalized.id);
        usedPositions.add(positionKey);
        return normalized;
    });
    return {
        formatVersion: LEVEL_FORMAT_VERSION,
        name:
            typeof definition.name === "string" && definition.name.trim()
                ? definition.name.trim()
                : "Unbenanntes Level",
        width: definition.width,
        height: definition.height,
        spawn: [...definition.spawn],
        areas,
        objects,
    };
}

function normalizeArea(area, definition, fileName, index) {
    const values = [area?.x, area?.y, area?.width, area?.height];
    if (
        !values.every(Number.isInteger) ||
        area.width <= 0 ||
        area.height <= 0 ||
        area.x < 0 ||
        area.y < 0 ||
        area.x + area.width > definition.width ||
        area.y + area.height > definition.height
    ) {
        throw new Error(`${fileName}: Ungültige Fläche ${index}.`);
    }
    if (area.type !== "solid") throw new Error(`${fileName}: Flächen unterstützen nur den Typ solid.`);
    return {
        type: "solid",
        x: area.x,
        y: area.y,
        width: area.width,
        height: area.height,
        tile: normalizeTile(area.tile, DEFAULT_SOLID_TILE, fileName),
    };
}

function normalizeObject(object, definition, fileName, index) {
    if (!object || !OBJECT_TYPES.includes(object.type))
        throw new Error(`${fileName}: Unbekannter Objekttyp ${object?.type}.`);
    if (
        !Number.isInteger(object.x) ||
        !Number.isInteger(object.y) ||
        object.x < 0 ||
        object.y < 0 ||
        object.x >= definition.width ||
        object.y >= definition.height
    ) {
        throw new Error(`${fileName}: Objekt ${index} liegt außerhalb des Levels.`);
    }
    const normalized = {
        id: typeof object.id === "string" && object.id.trim() ? object.id.trim() : `${object.type}-${index + 1}`,
        type: object.type,
        x: object.x,
        y: object.y,
        tile: normalizeTile(object.tile, DEFAULT_OBJECT_TILES[object.type], fileName),
    };
    if (object.type === "goal" && object.targetLevel !== undefined) {
        if (typeof object.targetLevel !== "string" || !object.targetLevel.trim())
            throw new Error(`${fileName}: targetLevel muss ein Dateiname sein.`);
        normalized.targetLevel = object.targetLevel.trim();
    }
    if (object.type === "switch" && object.targetDoor !== undefined) {
        if (typeof object.targetDoor !== "string" || !object.targetDoor.trim())
            throw new Error(`${fileName}: targetDoor muss eine Objekt-ID sein.`);
        normalized.targetDoor = object.targetDoor.trim();
    }
    if (object.type === "metal" && object.metalAmount !== undefined) {
        if (
            !Number.isFinite(object.metalAmount) ||
            object.metalAmount <= 0 ||
            !Number.isFinite((object.metalAmount * 1300) / 0.55)
        )
            throw new Error(fileName + ": Ungültige Metallmenge.");
        normalized.metalAmount = object.metalAmount;
    }
    if (object.type === "guard") {
        for (const key of guardFields(object)) {
            const value = object[key] === undefined ? (EQUIPMENT[key] ?? GUARD[key]) : object[key];
            const integer = ["patrolTiles", "health", "damage", "unarmedDamage"].includes(key);
            if (
                !Number.isFinite(value) ||
                value < 0 ||
                (value === 0 && key !== "patrolTiles") ||
                (integer && !Number.isSafeInteger(value))
            )
                throw new Error(fileName + ": Ungültiger Wachenwert " + key);
            normalized[key] = value;
        }
        if (normalized.unarmedDamage >= normalized.damage)
            throw new Error(fileName + ": Faustschaden muss geringer sein.");
        if (normalized.sight > normalized.pursuit || normalized.reach > normalized.sight)
            throw new Error(fileName + ": Angriff ≤ Sicht ≤ Verfolgung erforderlich.");
    }
    if (object.type === "door") normalized.open = Boolean(object.open);
    if (object.type === "hazard") normalized.damage = Number.isFinite(object.damage) ? Math.max(0, object.damage) : 1;
    return normalized;
}

function normalizeTile(tile, fallback, fileName) {
    const tileIndex = tile ?? fallback;
    if (!Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex >= TILESET_TILE_COUNT) {
        throw new Error(`${fileName}: Ungültiger Tileset-Index ${tileIndex}.`);
    }
    return tileIndex;
}

// Entwürfe dürfen vorübergehend blockiert sein. Spiel und Export prüfen die volle Figur.
export function getSpawnIssue({ spawn, width, height, areas, objects }) {
    for (const guard of objects.filter((o) => o.type === "guard")) {
        const { x, y, id } = guard;
        const solid = (row) => areas.some((a) => x >= a.x && x < a.x + a.width && row >= a.y && row < a.y + a.height);
        if (!solid(y + 1)) return "Wache " + id + " braucht festen Boden.";
        if (y < 1 || solid(y - 1) || objects.some((o) => o.x === x && o.y === y - 1 && isBlockingObject(o)))
            return "Über Wache " + id + " fehlt Platz.";
    }
    const [x, feet] = spawn;
    const halfWidth = HERO_SIZE[0] / (2 * TILE_SIZE);
    const top = feet - HERO_SIZE[1] / TILE_SIZE;
    if (x - halfWidth < 0 || x + halfWidth > width || top < 0 || feet > height) {
        return "Am Spawnpunkt ragt die Figur über den Levelrand hinaus.";
    }
    const overlaps = (left, y, w, h) => x + halfWidth > left && x - halfWidth < left + w && feet > y && top < y + h;
    if (
        areas.some((a) => overlaps(a.x, a.y, a.width, a.height)) ||
        objects.some((o) => isBlockingObject(o) && overlaps(o.x, o.y, 1, 1))
    ) {
        return "Am Spawnpunkt steckt die Figur in einem festen Tile, Metallblock oder einer geschlossenen Tür.";
    }
    return null;
}
