import { createBlankLevel, serializeLevel } from "../level-editor/model/editor-model.js";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { strict as assert } from "node:assert";
function run(width, height) {
    const level = createBlankLevel("Messung", width, height, true);
    const times = [],
        memory = [];
    for (let i = 0; i < 6; i++) {
        globalThis.gc?.();
        const before = process.memoryUsage();
        const start = performance.now();
        const result = serializeLevel(level);
        const ms = performance.now() - start;
        const after = process.memoryUsage();
        assert.equal(result.areas.length, 1);
        if (!i) continue;
        times.push(ms);
        memory.push((after.heapUsed - before.heapUsed + after.arrayBuffers - before.arrayBuffers) / 1048576);
    }
    const median = (values) => values.sort((a, b) => a - b)[2].toFixed(2);
    process.stdout.write(
        width + " × " + height + "  " + median(times) + " ms  Δ Heap + ArrayBuffer " + median(memory) + " MiB\n",
    );
}
run(512, 128);
run(4096, 128);
run(4096, 512);
