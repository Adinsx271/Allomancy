// node tools/measure-export.mjs
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { parseDefinition, serializeLevel } from "../level-editor/model/editor-model.js";
for (const [width, height] of [
    [64, 32],
    [4096, 512],
]) {
    for (const depth of [0, 1, height - 4]) {
        const level = parseDefinition({
            name: "Export",
            width,
            height,
            spawn: [2, 3],
            areas: depth ? [{ type: "solid", x: 0, y: height - depth, width, height: depth }] : [],
            objects: [{ id: "target", type: "goal", x: width - 1, y: 1 }],
        });
        const times = [];
        const reps = width < 100 ? 100 : 1;
        for (let i = 0; i < 12; i++) {
            let result;
            const start = performance.now();
            for (let j = 0; j < reps; j++) result = serializeLevel(level);
            if (i >= 3) times.push((performance.now() - start) / reps);
            assert.equal(result.objects[0].id, "target");
            assert.equal(result.areas[0]?.height ?? 0, depth);
        }
        process.stdout.write(
            `${width} × ${height}, ${depth} Bodenzeilen: ${times.sort((a, b) => a - b)[4].toFixed(3)} ms\n`,
        );
    }
}
