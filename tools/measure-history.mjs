// node tools/measure-history.mjs – ohne DOM, Rendering und Autosave
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { historyFixture } from "../tests/fixtures/historyFixture.js";
const { editor, actions } = historyFixture(4096, 512);
const times = [[], [], []];
for (let i = 0; i < 8; i++) {
    const event = { button: 0, clientX: 0, clientY: 0 };
    editor.activeTool = i % 2 ? "erase" : "brush";
    const start = performance.now();
    actions.onPointerDown(event);
    actions.onPointerUp(event);
    const painted = performance.now();
    actions.undo();
    const undone = performance.now();
    assert.equal(editor.level.tiles[0][0] ?? 0, i % 2);
    actions.redo();
    const redone = performance.now();
    assert.equal(editor.level.tiles[0][0] ?? 0, 1 - (i % 2));
    if (i) {
        times[0].push(painted - start);
        times[1].push(undone - painted);
        times[2].push(redone - undone);
    }
}
process.stdout.write(
    "4096 × 512, Median in ms (Pinsel/Radierer, Undo, Redo): " +
        times.map((a) => a.sort((a, b) => a - b)[3].toFixed(3)).join(", ") +
        "\n",
);
