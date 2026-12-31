import assert from "node:assert/strict";
import process from "node:process";
import { performance } from "node:perf_hooks";
import { parseDefinition, serializeLevel } from "../level-editor/model/editor-model.js";
import { snapshotRows } from "../level-editor/model/grid-memory.js";
if (!globalThis.gc) throw Error("node --expose-gc erforderlich");
function heap() {
    globalThis.gc();
    return process.memoryUsage().heapUsed;
}
function run(width, height, layout) {
    const x = width - 257,
        y = height - 5;
    const input = {
        name: "Rand",
        width,
        height,
        spawn: [2, 3],
        areas:
            layout !== "Rand"
                ? [{ type: "solid", x: 0, y: 5, width, height: height - 5, tile: 42 }]
                : [{ type: "solid", x, y: y + 1, width: 4, height: 2, tile: 0 }],
        objects:
            layout !== "Rand"
                ? []
                : [
                      { id: "gate", type: "door", x: x + 1, y },
                      { id: "switch", type: "switch", x, y, targetDoor: "gate" },
                      { id: "end", type: "goal", x: width - 1, y: height - 1 },
                  ],
    };
    if (layout === "Hälften") {
        const [floor] = input.areas;
        floor.width = width / 2;
        input.areas.push({ ...floor, x: width / 2, tile: 0 });
    }
    const start = heap(),
        a = performance.now();
    const level = parseDefinition(input);
    const b = performance.now();
    const copy = { ...level, tiles: snapshotRows(level.tiles), visuals: snapshotRows(level.visuals) };
    const c = performance.now(),
        mb = (heap() - start) / 1048576,
        d = performance.now();
    const out = serializeLevel(copy);
    const e = performance.now();
    assert.deepEqual(out.areas, input.areas);
    assert.deepEqual(
        out.objects.map((o) => o.id),
        input.objects.map((o) => o.id),
    );
    assert.equal(level.width, width);
    return [mb, b - a, c - b, e - d];
}
process.stdout.write("Breite Höhe Belegung | Heap MiB, Import/Kopie/Export ms (Median)\n");
for (const spec of [
    [1048576, 16384, "Rand"],
    [4096, 512, "Voll"],
    [32768, 64, "Voll"],
    [32768, 64, "Hälften"],
]) {
    const results = Array.from({ length: 5 }, () => run(...spec));
    process.stdout.write(
        spec.join(" ") +
            " | " +
            results[0]
                .map((_, i) =>
                    results
                        .map((r) => r[i])
                        .sort((a, b) => a - b)[2]
                        .toFixed(2),
                )
                .join(" ") +
            "\n",
    );
}
