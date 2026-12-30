import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TILE_SIZE } from "../../shared/config/config.js";
import { buildRuntimeLevel } from "../../shared/levels/levelModel.js";

import { parseDefinition, serializeLevel, TILE } from "../../level-editor/model/editor-model.js";

test("Editor und Spiel verwenden dasselbe normalisierte Levelformat", () => {
    const definition = {
        name: "Modelltest",
        width: 8,
        height: 8,
        spawn: [1.5, 5],
        areas: [{ type: "solid", x: 0, y: 6, width: 8, height: 2, tile: 210 }],
        objects: [
            { id: "metal-1", type: "metal", x: 3, y: 5, tile: 365 },
            { id: "goal-1", type: "goal", x: 7, y: 5, tile: 428, targetLevel: "level-02.json" },
        ],
    };

    const editorLevel = parseDefinition(definition, "level-01.json");
    assert.equal(editorLevel.tiles[5][3], TILE.metal);
    assert.equal(editorLevel.goalTargets["7,5"], "level-02.json");
    assert.deepEqual(serializeLevel(editorLevel), { formatVersion: 1, ...definition });
});

test("Geänderte und entfernte Ausgangsziele werden exportiert", () => {
    const level = parseDefinition({
        width: 8,
        height: 8,
        spawn: [1, 1],
        objects: [{ id: "exit", type: "goal", x: 7, y: 5, targetLevel: "old.json" }],
    });

    level.goalTargets["7,5"] = "next.json";
    assert.equal(serializeLevel(level).objects[0].targetLevel, "next.json");
    delete level.goalTargets["7,5"];
    assert.equal(Object.hasOwn(serializeLevel(level).objects[0], "targetLevel"), false);
});

function readLevelFile(name) {
    return JSON.parse(readFileSync(new URL("../../levels/" + name, import.meta.url), "utf8"));
}

for (const name of readLevelFile("manifest.json").levels) {
    test(`Editor-Export erhält die Spieldaten von ${name}`, () => {
        const definition = readLevelFile(name);
        // Flächen dürfen neu zusammengefasst werden. Die Objektpriorität bleibt erhalten.
        const expected = buildRuntimeLevel(definition, name, TILE_SIZE);
        const exported = serializeLevel(parseDefinition(definition, name));
        assert.deepEqual(buildRuntimeLevel(exported, name, TILE_SIZE), expected);
    });
}

test("Objektprüfung bleibt eigenständig und behält beim Export die Türverknüpfung", () => {
    const manifest = readLevelFile("test/objects/manifest.json");
    const name = manifest.startLevel;
    assert.deepEqual(manifest.levels, [name]);
    assert.ok(!readLevelFile("manifest.json").levels.includes("test/objects/" + name));
    const original = readLevelFile("test/objects/" + name);
    const exported = serializeLevel(parseDefinition(original, name));
    const expected = buildRuntimeLevel(original, name, TILE_SIZE);
    assert.deepEqual(buildRuntimeLevel(exported, name, TILE_SIZE), expected);
    const door = exported.objects.find((item) => item.type === "door");
    assert.equal(exported.objects.find((item) => item.type === "switch").targetDoor, door.id);
});

test("Ältere Level bleiben lesbar, unbekannte Versionen scheitern vor der Rasteranlage", () => {
    const original = { width: 5, height: 4, spawn: [2, 2] };
    const current = serializeLevel(parseDefinition(original));
    assert.equal(current.formatVersion, 1);
    assert.deepEqual(serializeLevel(parseDefinition(current)), current);
    for (const formatVersion of [0, 2, null, "1", 1.5]) {
        const invalid = { ...original, formatVersion };
        assert.throws(() => parseDefinition(invalid), /Formatversion/);
        assert.throws(() => buildRuntimeLevel(invalid, "old.json", TILE_SIZE), /Formatversion/);
    }
});

test("Spaltenkompression überdeckt jede feste Zelle exakt einmal und erhält Grafikwechsel", () => {
    let seed = 1234;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0);
    for (let n = 0; n < 35; n++) {
        const draft = parseDefinition({ width: 3 + (random() % 63), height: 3 + (random() % 31), spawn: [1, 2] });
        for (let y = 0; y < draft.height; y++)
            for (let x = 0; x < draft.width; x++) {
                if (random() % 5 === 0) continue;
                draft.tiles[y][x] = TILE.solid;
                draft.visuals[y][x] = Math.floor(random() / 1073741824);
            }
        const exported = serializeLevel(draft);
        const roundTrip = parseDefinition(exported);
        assert.deepEqual(roundTrip.tiles, draft.tiles);
        assert.deepEqual(roundTrip.visuals, draft.visuals);
        assert.equal(
            exported.areas.reduce((sum, a) => sum + a.width * a.height, 0),
            draft.tiles.flat().filter((t) => t === TILE.solid).length,
        );
    }
});

test("Gelände und angrenzende Objekte behalten beim Export ihre getrennten Reihenfolgen", () => {
    const areas = [
        { type: "solid", x: 0, y: 3, width: 3, height: 2, tile: 0 },
        { type: "solid", x: 4, y: 3, width: 2, height: 1, tile: 639 },
        { type: "solid", x: 3, y: 4, width: 3, height: 1, tile: 0 },
    ];
    const definition = {
        formatVersion: 1,
        name: "Reihenfolge",
        width: 7,
        height: 6,
        spawn: [1, 2],
        areas,
        objects: [
            { id: "last", type: "goal", x: 6, y: 4, tile: 10 },
            { id: "first", type: "goal", x: 3, y: 3, tile: 11 },
        ],
    };
    const draft = parseDefinition(definition);
    assert.deepEqual(serializeLevel(draft), definition);
    delete draft.objectData["3,3"];
    delete draft.objectData["6,4"];
    assert.throws(() => serializeLevel(draft), { message: "Objekt bei 3,3 besitzt keine ID." });
});

test("Großes Raster erfasst lokale Änderungen direkt und lässt sich wieder verlustfrei einlesen", () => {
    const level = parseDefinition({
        width: 4096,
        height: 128,
        spawn: [1, 2],
        objects: [{ id: "end", type: "goal", x: 4095, y: 127 }],
    });
    const original = serializeLevel(level);
    level.tiles[127][4094] = TILE.solid;
    level.visuals[127][4094] = 639;
    const changed = serializeLevel(level);
    assert.deepEqual(changed.areas, [{ type: "solid", x: 4094, y: 127, width: 1, height: 1, tile: 639 }]);
    assert.deepEqual(changed.objects, original.objects);
    assert.deepEqual(serializeLevel(parseDefinition(changed)), changed);
    level.tiles[127][4094] = TILE.empty;
    level.visuals[127][4094] = null;
    assert.deepEqual(serializeLevel(level), original);
});
