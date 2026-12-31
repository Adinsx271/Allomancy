import test from "node:test";
import assert from "node:assert/strict";
import { parseDefinition, serializeLevel, createBlankLevel, TILE } from "../../level-editor/model/editor-model.js";
import { createRefresh } from "../../level-editor/ui/Refresh.js";
import { copyRegion, pasteRegion } from "../../level-editor/tools/region.js";
test("Dünne Zeilen zählen freie Felder, kopieren Leerraum und erhalten Reihenfolge und Türbezug", () => {
    const level = parseDefinition({
        name: "Breit",
        width: 8192,
        height: 128,
        spawn: [1.5, 3],
        areas: [{ type: "solid", x: 8191, y: 120, width: 1, height: 2, tile: 0 }],
        objects: [
            { type: "door", id: "door", x: 8191, y: 5 },
            { type: "switch", id: "switch", targetDoor: "door", x: 8190, y: 5 },
            { type: "goal", id: "ziel", x: 6, y: 9 },
        ],
    });
    const editor = { level };
    const { counts, objects } = createRefresh(editor, {
        ensureObjectData: (x, y) => level.objectData[x + "," + y],
    }).analyzeLevel();
    assert.equal(counts[TILE.empty], 8192 * 128 - 5);
    assert.equal(counts[TILE.solid], 2);
    assert.deepEqual(
        objects.slice(1).map((o) => o.id),
        ["switch", "door", "ziel"],
    );
    const region = copyRegion(level, { x: 8189, y: 5, width: 3, height: 1 });
    assert.equal(region.cells[0].tile, 0);
    assert.equal(region.cells[0].visual, null);
    const draft = pasteRegion(level, region, { x: 12, y: 6 });
    const saved = serializeLevel(draft);
    assert.deepEqual(
        saved.objects.map((o) => o.id),
        ["door", "switch", "ziel", "door-1", "switch-1"],
    );
    assert.equal(saved.objects.at(-1).targetDoor, "door-1");
    assert.equal(saved.areas[0].tile, 0);
    assert.deepEqual(serializeLevel(parseDefinition(saved)), saved);
});
test("Breite Teilflächen bewahren frühere Nachbarzellen und große neue Level ihren Boden", () => {
    const level = createBlankLevel("Boden", 1024, 128, true);
    const saved = serializeLevel(level);
    assert.equal(saved.areas[0].width, 1024);
    assert.equal(saved.areas[0].height, 7);
    saved.areas = [
        { type: "solid", x: 1023, y: 122, width: 1, height: 1, tile: 639 },
        { type: "solid", x: 5, y: 122, width: 1018, height: 1, tile: 0 },
    ];
    assert.deepEqual(serializeLevel(parseDefinition(saved)).areas, saved.areas.reverse());
});
