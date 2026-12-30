// node --expose-gc tools/measure-runtime-grid.mjs [--large]
import assert from "node:assert/strict";
import process from "node:process";
import { performance } from "node:perf_hooks";
import { buildRuntimeLevel } from "../shared/levels/levelModel.js";
import { TILE_SIZE } from "../shared/config/config.js";
import { registerLevel, isSolidTile, visualTileAt, levelWidth, levelHeight } from "../src/world/LevelAccess.js";

if (!globalThis.gc) throw new Error("Bitte mit node --expose-gc ausführen.");
function memory() {
    globalThis.gc();
    const { heapUsed, arrayBuffers } = process.memoryUsage();
    return heapUsed + arrayBuffers;
}
function sample(def) {
    const before = memory();
    const start = performance.now();
    const level = registerLevel(buildRuntimeLevel(def, "benchmark.json", TILE_SIZE));
    const build = performance.now() - start;
    assert.equal(levelWidth(level), def.width);
    assert.equal(levelHeight(level), def.height);
    const y = def.height - 1;
    const expected = def.areas.length > 0;
    // Wechsel über 128 verschiedene Abschnitte, danach lokale Boden- und Grafikabfragen.
    const cold = performance.now();
    for (let i = 0; i < 128; i++) {
        const x = Math.floor((i * (def.width - 1)) / 127);
        assert.equal(isSolidTile(level, x, y), expected);
    }
    const walk = performance.now() - cold;
    const local = performance.now();
    let hits = 0;
    for (let i = 0; i < 100000; i++) {
        const x = def.width - 48 + (i % 48);
        if (isSolidTile(level, x, y)) hits += visualTileAt(level, x, y) + 1;
    }
    const queries = performance.now() - local;
    assert.equal(hits, expected ? 64000000 : 0);
    const mib = (memory() - before) / 1048576;
    // Raster bis nach der Speichermessung erreichbar halten.
    assert.equal(isSolidTile(level, 0, y), expected);
    return { build, walk, queries, mib };
}
const cases = [0, 1, 256, 508].map((depth) => [4096, 512, depth]);
if (process.argv.includes("--large")) {
    const probe = buildRuntimeLevel({ width: 4096, height: 512, spawn: [2, 3] }, "probe.json", TILE_SIZE);
    assert.equal(typeof probe.tiles.tileAt, "function", "Großtest benötigt abschnittsweises Raster");
    cases.push([1000000, 1000000, 1], [1000000, 1000000, 999996], [3000000001, 64, 1], [64, 3000000001, 2999999997]);
}
for (const [width, height, depth] of cases) {
    const def = {
        name: "Messung",
        width,
        height,
        spawn: [2, 3],
        objects: [],
        areas: depth ? [{ type: "solid", x: 0, y: height - depth, width, height: depth, tile: 639 }] : [],
    };
    sample(def);
    const results = Array.from({ length: 5 }, () => sample(def));
    const median = (key) =>
        results
            .map((r) => r[key])
            .sort((a, b) => a - b)[2]
            .toFixed(3);
    process.stdout.write(
        `${width} × ${height}, ${depth} Bodenzeilen, Aufbau ${median("build")} ms, 128 Positionen ${median("walk")} ms, 100k lokal ${median("queries")} ms, Δ ${median("mib")} MiB\n`,
    );
}
