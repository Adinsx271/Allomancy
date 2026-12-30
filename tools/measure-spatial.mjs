import console from "node:console";
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import { createSpatialIndex } from "../src/world/SpatialIndex.js";
const objects = Array.from({ length: 50000 }, (_, i) => ({ x: i * 32, y: 0 }));
const start = performance.now();
const query = createSpatialIndex(objects, (o) => [o.x, o.y]);
console.log("Aufbau (ms)", performance.now() - start);
function measure(indexed) {
    const hits = [];
    const before = performance.now();
    for (let i = 0; i < 2000; i++) {
        const left = i * 640,
            right = left + 816;
        const candidates = indexed ? query(left, 0, right, 480) : null;
        const visible = (o) => o.x >= left && o.x <= right && o.y >= 0 && o.y <= 480;
        if (candidates) {
            for (const j of candidates) if (visible(objects[j])) hits.push(j);
        } else {
            for (let j = 0; j < objects.length; j++) if (visible(objects[j])) hits.push(j);
        }
    }
    console.log(indexed ? "Index" : "Vollsuche", hits.length, "Treffer (ms)", performance.now() - before);
    return hits;
}
assert.deepEqual(measure(false), measure(true));
