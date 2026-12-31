import test from "node:test";
import assert from "node:assert/strict";
import { checkAllocation, rasterBytes, snapshotRows } from "../../level-editor/model/grid-memory.js";
import { parseDefinition } from "../../level-editor/model/editor-model.js";
import { normalizeLevelDefinition } from "../../shared/levels/levelValidation.js";

test("Riesiger Altentwurf wird geprüft und vor jeder Rasteranlage abgebrochen", () => {
    const large = { width: 1000000, height: 1000000, spawn: [1, 2] };
    const env = { navigator: { deviceMemory: 4 }, confirm: () => false };
    assert.equal(normalizeLevelDefinition(large).width, 1000000);
    let called = false;
    assert.throws(
        () =>
            parseDefinition(large, "huge.json", (d) => {
                called = true;
                checkAllocation(rasterBytes(d), env);
                throw Error("Warnung fehlt");
            }),
        /abgebrochen/,
    );
    assert.ok(called);
    assert.doesNotThrow(() => checkAllocation(rasterBytes(large), { ...env, confirm: () => true }));
    assert.doesNotThrow(() => checkAllocation(rasterBytes({ width: 4096, height: 512 }), env));
});
test("Verlauf teilt nur unveränderte Zeilen und behält frühere Werte nach Änderungen", () => {
    const rows = [
        [0, 1],
        [2, 3],
    ];
    const first = snapshotRows(rows);
    rows[0][1] = 4;
    const second = snapshotRows(rows, first);
    assert.equal(first[1], second[1]);
    assert.notEqual(first[0], second[0]);
    rows[1].fill(0);
    assert.deepEqual(first, [
        [0, 1],
        [2, 3],
    ]);
    assert.deepEqual(second, [
        [0, 4],
        [2, 3],
    ]);
});

test("Eine Lücke ersetzt auch bei gleicher Zeilenlänge einen alten Eintrag", () => {
    const row = [];
    row[7] = 2;
    const [copy] = snapshotRows([row], [[1, 0, 0, 0, 0, 0, 0, 2]]);
    assert.deepEqual(copy, row);
    assert.notEqual(copy, row);
});
