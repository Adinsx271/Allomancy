import test from "node:test";
import assert from "node:assert/strict";
import { historyFixture } from "../fixtures/historyFixture.js";
import { createLevelForm } from "../../level-editor/model/LevelForm.js";
import { createRefresh } from "../../level-editor/ui/Refresh.js";
import { copyRegion, pasteRegion } from "../../level-editor/tools/region.js";
import { parseDefinition, serializeLevel, TILE, TILE_SIZE } from "../../level-editor/model/editor-model.js";
import { columnRanges, copyRow } from "../../level-editor/model/columns.js";
import { snapshotRows } from "../../level-editor/model/grid-memory.js";
const width = 1048576,
    height = 16384,
    x = width - 257,
    y = height - 5;
function level() {
    return parseDefinition({
        width,
        height,
        spawn: [2, 3],
        areas: [{ type: "solid", x, y: y + 1, width: 4, height: 2, tile: 0 }],
        objects: [
            { type: "door", id: "gate", x: x + 1, y },
            { type: "switch", id: "lever", targetDoor: "gate", x, y },
            { type: "goal", id: "goal", x: width - 1, y: height - 1 },
        ],
    });
}
test("Getrennte Spalten und benachbarte Abschnitte werden in Rasterreihenfolge verarbeitet", () => {
    const row = [];
    row[x + 1] = 0;
    row[3] = 1;
    row[x] = 2;
    assert.deepEqual(columnRanges(row), [
        [0, 256],
        [width - 512, x + 2],
    ]);
    assert.deepEqual(Object.keys(copyRow(row, x)), ["3"]);
    const a = snapshotRows([row]);
    assert.equal(snapshotRows([row], a)[0], a[0]);
    row[x] = 3;
    const b = snapshotRows([row], a);
    assert.notEqual(b[0], a[0]);
    assert.equal(a[0][x], 2);
    assert.equal(b[0][x], 3);
});
test("Kopieren am Kartenende erhält IDs, Referenzen, Kachel 0 und Nachbarflächen", () => {
    const original = level(),
        before = serializeLevel(original);
    const region = copyRegion(original, { x, y, width: 4, height: 3 });
    const clone = pasteRegion(original, region, { x: x - 1024, y });
    const out = serializeLevel(clone);
    assert.deepEqual(serializeLevel(original), before);
    assert.equal(out.objects.find((o) => o.id === "lever-1").targetDoor, "gate-1");
    assert.deepEqual(out.objects.slice(0, 3), before.objects);
    assert.deepEqual(out.areas, [{ ...before.areas[0], x: x - 1024 }, before.areas[0]]);
    assert.deepEqual(serializeLevel(parseDefinition(out)), out);
    const { counts, objects } = createRefresh(
        { level: clone },
        { ensureObjectData: (i, j) => clone.objectData[i + "," + j] },
    ).analyzeLevel();
    assert.equal(counts[TILE.empty], width * height - 21);
    assert.equal(counts[TILE.solid], 16);
    assert.deepEqual(
        objects.slice(1).map((o) => o.id),
        ["lever-1", "gate-1", "lever", "gate", "goal"],
    );
});
test("Pinsel und Größenwechsel über die Abschnittsgrenze mit Undo/Redo", () => {
    const { editor, actions } = historyFixture(70000, 32);
    const event = { button: 0, clientX: 69999 * TILE_SIZE, clientY: 10 * TILE_SIZE };
    actions.onPointerDown(event);
    actions.onPointerUp(event);
    const painted = serializeLevel(editor.level);
    assert.equal(painted.areas[0].x, 69999);
    actions.undo();
    assert.equal(serializeLevel(editor.level).areas.length, 0);
    actions.redo();
    assert.deepEqual(serializeLevel(editor.level), painted);
    for (const key of ["name", "width", "height", "spawnX", "spawnY", "currentFile"])
        editor.elements[key] = { valueAsNumber: 32 };
    actions.fitView = () => {};
    createLevelForm(editor, actions).resizeLevel();
    assert.equal(editor.level.width, 32);
    assert.equal(serializeLevel(editor.level).areas.length, 0);
    actions.undo();
    assert.deepEqual(serializeLevel(editor.level), painted);
    actions.redo();
    assert.equal(editor.level.width, 32);
});
test("Zusammengefasste volle Zeilen verdecken keine angrenzenden Objekte oder Teilflächen", () => {
    const draft = parseDefinition({
        width: 32768,
        height: 20,
        spawn: [1, 2],
        areas: [
            { type: "solid", x: 0, y: 4, width: 32768, height: 3, tile: 0 },
            { type: "solid", x: 255, y: 7, width: 3, height: 3, tile: 0 },
            { type: "solid", x: 0, y: 10, width: 32768, height: 2, tile: 639 },
        ],
        objects: [{ id: "exit", type: "goal", x: 32767, y: 7 }],
    });
    const out = serializeLevel(draft);
    assert.deepEqual(
        out.areas.map((a) => [a.width, a.height]),
        [
            [32768, 3],
            [3, 3],
            [32768, 2],
        ],
    );
    assert.equal(out.objects[0].id, "exit");
    assert.deepEqual(serializeLevel(parseDefinition(out)), out);
});
