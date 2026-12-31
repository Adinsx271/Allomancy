// node --expose-gc tools/measure-editor-rows.mjs
import assert from "node:assert/strict";
import process from "node:process";
import { parseDefinition, serializeLevel } from "../level-editor/model/editor-model.js";
import { snapshotRows } from "../level-editor/model/grid-memory.js";
import { performance } from "node:perf_hooks";
if (!globalThis.gc) throw Error("Bitte mit --expose-gc starten.");
const memory = () => {
    globalThis.gc();
    return process.memoryUsage().heapUsed;
};
function measure(width, height, depth) {
    const definition = {
        name: "Raster",
        width,
        height,
        spawn: [2, 3],
        areas: depth ? [{ type: "solid", x: 0, y: height - depth, width, height: depth, tile: 42 }] : [],
        objects: [{ id: "goal", type: "goal", x: width - 1, y: 1 }],
    };
    const before = memory();
    const start = performance.now();
    const level = parseDefinition(definition);
    const imported = performance.now();
    const rows = [snapshotRows(level.tiles), snapshotRows(level.visuals)];
    const copied = performance.now();
    const mib = (memory() - before) / 1048576;
    assert.equal(rows[0][1][width - 1], 3);
    const exportStart = performance.now();
    const data = serializeLevel(level);
    const end = performance.now();
    assert.deepEqual(data.areas, definition.areas);
    assert.equal(data.objects[0].id, "goal");
    return [mib, imported - start, copied - imported, end - exportStart];
}
measure(256, 64, 40);
process.stdout.write("Breite Höhe Bodenzeilen | Heap inkl. Kopie MiB, Import/Kopie/Export ms (Median)\n");
for (const shape of [
    [8192, 512, 0],
    [8192, 512, 4],
    [512, 8192, 4],
    [4096, 512, 508],
]) {
    const results = Array.from({ length: 5 }, () => measure(...shape));
    const medians = results[0].map((_, i) =>
        results
            .map((r) => r[i])
            .sort((a, b) => a - b)[2]
            .toFixed(2),
    );
    process.stdout.write(shape.join(" ") + " | " + medians.join(" ") + "\n");
}
