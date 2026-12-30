// node --expose-gc tools/measure-runtime-grid.mjs
import assert from "node:assert/strict";
import process from "node:process";
import { performance } from "node:perf_hooks";
import { buildRuntimeLevel } from "../shared/levels/levelModel.js";
import { TILE_SIZE } from "../shared/config/config.js";

if (!globalThis.gc) throw new Error("Bitte mit node --expose-gc ausführen.");
function heap() {
    globalThis.gc();
    return process.memoryUsage().heapUsed;
}
function median(values) {
    return values.sort((a, b) => a - b)[2].toFixed(2);
}
function sample(definition) {
    const before = heap();
    const start = performance.now();
    const { tiles, metadata } = buildRuntimeLevel(definition, "benchmark.json", TILE_SIZE);
    const ms = performance.now() - start;
    const mib = (heap() - before) / 1048576;
    // Beide Raster bis nach der zweiten Messung im Speicher halten.
    assert.equal(tiles.length, definition.height);
    assert.equal(metadata.visualTiles.length, definition.height);
    return { ms, mib, rows: new Set(tiles).size };
}
const width = 4096,
    height = 512;
for (const depth of [0, 1, 256, 508]) {
    const definition = {
        name: "Messung",
        width,
        height,
        spawn: [2, 3],
        objects: [],
        areas: depth ? [{ type: "solid", x: 0, y: height - depth, width, height: depth }] : [],
    };
    sample(definition);
    const results = Array.from({ length: 5 }, () => sample(definition));
    process.stdout.write(
        `${depth} Bodenzeilen, ${results[0].rows} eigene Zeilen, ${median(results.map((r) => r.mib))} MiB, ${median(results.map((r) => r.ms))} ms\n`,
    );
}
