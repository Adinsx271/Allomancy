import test from "node:test";
import assert from "node:assert/strict";
import { copyRegion, pasteRegion } from "../../level-editor/tools/region.js";
import { renameObject, parseDefinition, serializeLevel } from "../../level-editor/model/editor-model.js";

function fixture() {
    return parseDefinition({
        width: 30,
        height: 10,
        spawn: [1.5, 8],
        areas: [{ type: "solid", x: 0, y: 8, width: 30, height: 2 }],
        objects: [
            { type: "switch", id: "lever", x: 4, y: 7, targetDoor: "gate" },
            { type: "door", id: "gate", x: 5, y: 7, open: true },
            { type: "guard", id: "watch", x: 6, y: 7, armorMetal: 1.2, weaponMetal: 0.8, grip: 45000 },
            { type: "goal", id: "exit", x: 7, y: 7, targetLevel: "next.json" },
            { type: "door", id: "gate-1", x: 9, y: 7 },
            { type: "metal", id: "block", x: 8, y: 7, tile: 38 },
        ],
    });
}
test("Wiederholtes Einfügen behält Ausrüstung, Grafik, Ziele und interne Türverweise", () => {
    const first = fixture();
    const region = copyRegion(first, { x: 4, y: 7, width: 5, height: 1 });
    const second = pasteRegion(first, region, { x: 11, y: 7 });
    const third = pasteRegion(second, region, { x: 16, y: 7 });
    const { objects } = serializeLevel(third);
    assert.equal(new Set(objects.map((o) => o.id)).size, 16);
    for (const start of [4, 11, 16]) {
        const at = (i) => objects.find((o) => o.x === start + i);
        assert.equal(at(0).targetDoor, at(1).id);
        assert.equal(at(1).open, true);
        assert.equal(at(2).armorMetal, 1.2);
        assert.equal(at(2).weaponMetal, 0.8);
        assert.equal(at(2).grip, 45000);
        assert.equal(at(3).targetLevel, "next.json");
        assert.equal(at(4).tile, 38);
    }
    assert.equal(first.objectData["11,7"], undefined);
    assert.deepEqual(third.spawn, first.spawn);
});
test("Externe Tür bleibt erhalten, ungültige Überlagerungen werden atomar abgelehnt", () => {
    const a = fixture();
    const before = structuredClone(a);
    const copy = (x) => copyRegion(a, { x, y: 7, width: 1, height: 1 });
    assert.equal(pasteRegion(a, copy(4), { x: 10, y: 7 }).objectData["10,7"].targetDoor, "gate");
    assert.throws(() => pasteRegion(a, copy(8), { x: 5, y: 7 }), /Fehlende Tür/);
    assert.throws(() => pasteRegion(a, copy(8), { x: 1, y: 7 }), /Spawnpunkt/);
    assert.throws(() => pasteRegion(a, copy(6), { x: 15, y: 4 }), /Boden/);
    assert.throws(() => pasteRegion(a, copy(8), { x: 30, y: 7 }), /Bereich/);
    assert.deepEqual(a, before);
});

test("Umbenennen aktualisiert externe Verweise und lehnt Kollisionen vor jeder Änderung ab", () => {
    const draft = fixture();
    renameObject(draft, "5,7", "neue-tuer");
    assert.equal(draft.objectData["4,7"].targetDoor, "neue-tuer");
    assert.throws(() => renameObject(draft, "5,7", "watch"), /vergeben/);
    assert.equal(draft.objectData["5,7"].id, "neue-tuer");
});
test("Objektpriorität bleibt auch bei umgekehrter Rasterfolge und Bereichskopien erhalten", () => {
    const draft = parseDefinition({
        width: 20,
        height: 8,
        spawn: [1, 6],
        objects: [
            { type: "hazard", id: "first", damage: 2, x: 6, y: 5 },
            { type: "hazard", id: "second", damage: 5, x: 5, y: 5 },
            { type: "metal", id: "top", x: 3, y: 2, metalAmount: 0.7 },
        ],
    });
    const region = copyRegion(draft, { x: 3, y: 2, width: 4, height: 4 });
    const result = serializeLevel(pasteRegion(draft, region, { x: 10, y: 2 }));
    assert.deepEqual(
        result.objects.map((o) => o.id),
        ["first", "second", "top", "first-1", "second-1", "top-1"],
    );
    assert.equal(result.objects[5].metalAmount, 0.7);
    assert.ok(result.objects.every((o) => !("sourceIndex" in o)));
    assert.deepEqual(serializeLevel(parseDefinition(result)), result);
});
