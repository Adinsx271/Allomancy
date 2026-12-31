import { copyRow } from "../model/columns.js";
import { TILE, coordinateKey, serializeLevel } from "../model/editor-model.js";
import { getSpawnIssue } from "../../shared/levels/levelValidation.js";

function checkBounds(level, { x, y, width, height }) {
    if (
        ![x, y, width, height].every(Number.isSafeInteger) ||
        x < 0 ||
        y < 0 ||
        width < 1 ||
        height < 1 ||
        x + width > level.width ||
        y + height > level.height
    )
        throw new Error("Der Bereich passt nicht vollständig ins Level.");
}

export function copyRegion(level, rect) {
    checkBounds(level, rect);
    const { x, y, width, height } = rect;
    const cells = [];
    const ids = new Set();
    for (let j = 0; j < height; j++)
        for (let i = 0; i < width; i++) {
            const key = coordinateKey(x + i, y + j);
            const data = level.objectData[key];
            if (data) {
                if (ids.has(data.id)) throw new Error("Doppelte Objekt-ID im Bereich.");
                ids.add(data.id);
            }
            cells.push({
                i,
                j,
                tile: level.tiles[y + j][x + i] ?? TILE.empty,
                visual: level.visuals[y + j][x + i] ?? null,
                data: structuredClone(data),
                goal: level.goalTargets[key],
            });
        }
    return { width, height, cells };
}

// Erst die komplette Änderung prüfen, dann den Entwurf in einem einzigen Undo-Schritt ersetzen.
export function pasteRegion(level, region, { x, y }) {
    const { width, height, cells } = region;
    checkBounds(level, { x, y, width, height });
    const draft = {
        ...level,
        tiles: level.tiles.slice(),
        visuals: level.visuals.slice(),
        objectData: { ...level.objectData },
        goalTargets: { ...level.goalTargets },
    };
    for (let row = y; row < y + height; row++) {
        draft.tiles[row] = copyRow(level.tiles[row]);
        draft.visuals[row] = copyRow(level.visuals[row]);
    }
    const reserved = new Set();
    for (const data of Object.values(level.objectData)) {
        reserved.add(data.id);
        if (data.targetDoor) reserved.add(data.targetDoor);
    }
    for (const { data } of cells)
        if (data) {
            reserved.add(data.id);
            if (data.targetDoor) reserved.add(data.targetDoor);
        }
    let nextIndex = 0;
    for (const data of Object.values(level.objectData))
        if (data.sourceIndex !== undefined) nextIndex = Math.max(nextIndex, data.sourceIndex + 1);
    const order = new Map();
    for (const { data } of cells
        .filter((c) => c.data?.sourceIndex !== undefined)
        .sort((a, b) => a.data.sourceIndex - b.data.sourceIndex)) {
        order.set(data.id, nextIndex++);
    }
    const ids = new Map();
    for (const { data } of cells)
        if (data) {
            let n = 1;
            while (reserved.has(data.id + "-" + n)) n++;
            const id = data.id + "-" + n;
            reserved.add(id);
            ids.set(data.id, id);
        }
    for (const { i, j, tile, visual, data, goal } of cells) {
        const key = coordinateKey(x + i, y + j);
        draft.tiles[y + j][x + i] = tile;
        draft.visuals[y + j][x + i] = visual;
        delete draft.objectData[key];
        delete draft.goalTargets[key];
        if (goal !== undefined) draft.goalTargets[key] = goal;
        if (data) {
            const clone = { ...structuredClone(data), id: ids.get(data.id) };
            if (clone.sourceIndex !== undefined) clone.sourceIndex = order.get(data.id);
            if (clone.type === "switch" && ids.has(clone.targetDoor)) clone.targetDoor = ids.get(clone.targetDoor);
            draft.objectData[key] = clone;
        }
    }
    const def = serializeLevel(draft);
    const issue = getSpawnIssue(def);
    if (issue) throw new Error(issue);
    const doors = new Set(def.objects.filter((o) => o.type === "door").map((o) => o.id));
    for (const o of def.objects)
        if (o.targetDoor && !doors.has(o.targetDoor))
            throw new Error("Fehlende Tür für Schalter " + o.id + ": " + o.targetDoor);
    return draft;
}
