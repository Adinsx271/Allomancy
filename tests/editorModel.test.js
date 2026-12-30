import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TILE_SIZE } from "../gameConfig.js";
import { buildRuntimeLevel } from "../levelCore.js";
import { parseDefinition, serializeLevel, TILE } from "../level-editor/editor-model.js";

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
    return JSON.parse(readFileSync(new URL("../levels/" + name, import.meta.url), "utf8"));
}

for (const name of readLevelFile("manifest.json").levels) {
    test(`Editor-Export erhält die Spieldaten von ${name}`, () => {
        const definition = readLevelFile(name);
        // Der Editor fasst Flächen neu zusammen und sortiert Objekte zeilenweise.
        const expected = buildRuntimeLevel(definition, name, TILE_SIZE);
        expected.metadata.objects.sort((a, b) => a.y - b.y || a.x - b.x);
        const exported = serializeLevel(parseDefinition(definition, name));
        assert.deepEqual(buildRuntimeLevel(exported, name, TILE_SIZE), expected);
    });
}

test("Objektprüfung bleibt eigenständig und behält beim Export die Türverknüpfung", () => {
    const manifest = readLevelFile("test/manifest.json");
    const name = manifest.startLevel;
    assert.deepEqual(manifest.levels, [name]);
    assert.ok(!readLevelFile("manifest.json").levels.includes("test/" + name));
    const original = readLevelFile("test/" + name);
    const exported = serializeLevel(parseDefinition(original, name));
    const expected = buildRuntimeLevel(original, name, TILE_SIZE);
    expected.metadata.objects.sort((a, b) => a.y - b.y || a.x - b.x);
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
