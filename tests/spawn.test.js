import test from "node:test";
import assert from "node:assert/strict";
import { buildRuntimeLevel, validateProject } from "../levelCore.js";
import { TILE_SIZE } from "../gameConfig.js";
import { createBlankLevel, parseDefinition, serializeLevel } from "../level-editor/editor-model.js";

const file = "spawn.json";
const manifest = { startLevel: file, levels: [file] };
const base = { width: 8, height: 8, spawn: [2.25, 6] };
function check(overrides, expected) {
    const level = { ...base, ...overrides };
    const { errors } = validateProject(manifest, { [file]: level });
    const build = () => buildRuntimeLevel(level, file, TILE_SIZE);
    if (expected) {
        assert.match(errors.join(" "), expected);
        assert.throws(build, expected);
    } else {
        assert.deepEqual(errors, []);
        assert.doesNotThrow(build);
    }
}

test("Editor und Spiel lehnen unzulässige Größen vor dem Rasteraufbau ab", () => {
    for (const [width, height] of [
        [7, 8],
        [8, 7],
        [301, 120],
        [300, 121],
        [8.5, 9],
        [1e9, 1e9],
    ]) {
        check({ width, height }, /Levelgröße/);
        assert.throws(() => parseDefinition({ ...base, width, height }), /Levelgröße/);
    }
    check({ width: 300, height: 120 });
    check(serializeLevel(createBlankLevel("Klein", 8, 8, true)));
});

test("Spawn berücksichtigt die ganze Figur und erlaubt bündige Randkontakte", () => {
    for (const spawn of [
        [0.4, 6],
        [7.6, 6],
        [2, 1.8],
    ])
        check({ spawn }, /Levelrand/);
    check({ spawn: [15 / 32, 58 / 32] });
    check({ spawn: [8 - 15 / 32, 8] });
});

test("Kopf und Seiten dürfen keine festen Flächen oder blockierenden Objekte schneiden", () => {
    check({ areas: [{ type: "solid", x: 2, y: 4, width: 1, height: 1 }] }, /Spawnpunkt/);
    for (const type of ["door", "metal"]) check({ objects: [{ type, x: 1, y: 5 }] }, /Spawnpunkt/);
    check({ areas: [{ type: "solid", x: 2, y: 6, width: 1, height: 1 }] });
});

test("Offene Türen und nicht blockierende Objekte lassen die Figur passieren", () => {
    for (const type of ["door", "hazard", "switch", "goal"]) check({ objects: [{ type, x: 2, y: 5, open: true }] });
});

test("Der Editor rundet einen bündigen Spawn nicht in eine Decke", () => {
    const spawn = [2.5, 4 + 58 / 32];
    const level = serializeLevel(parseDefinition({ ...base, spawn, objects: [{ type: "metal", x: 2, y: 3 }] }));
    assert.deepEqual(level.spawn, spawn);
    check(level);
});
