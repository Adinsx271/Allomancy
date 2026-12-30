import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, sep } from "node:path";

test("Laufzeitmodule sind azyklisch, Spiel und Editor teilen nur shared", () => {
    const graph = new Map();
    for (const root of ["src", "shared", "level-editor"]) {
        for (const file of readdirSync(root, { recursive: true }).filter((f) => f.endsWith(".js"))) {
            const path = join(root, file);
            const source = readFileSync(path, "utf8");
            const edges = [];
            for (const [, url] of source.matchAll(/\b(?:from\s+|import\s*\(?\s*)["']([^"']+)["']/gu)) {
                const dep = join(dirname(path), url);
                assert.ok([root, "shared"].includes(dep.split(sep)[0]), path + " → " + dep);
                edges.push(dep);
            }
            graph.set(path, edges);
        }
    }
    const done = new Set(),
        active = new Set();
    function visit(file) {
        if (done.has(file)) return;
        assert.ok(graph.has(file), "Fehlendes Modul " + file);
        assert.ok(!active.has(file), [...active, file].join(" → "));
        active.add(file);
        for (const dep of graph.get(file)) visit(dep);
        active.delete(file);
        done.add(file);
    }
    for (const file of graph.keys()) visit(file);
});
test("JSON-Schema und gemeinsame Levelkonstanten stimmen überein", async () => {
    const schema = JSON.parse(readFileSync(new URL("../../shared/levels/levelSchema.json", import.meta.url), "utf8"));
    const { OBJECT_TYPES, TILESET_TILE_COUNT } = await import("../../shared/config/tiles.js");
    const { LEVEL_FORMAT_VERSION } = await import("../../shared/levels/levelValidation.js");
    assert.deepEqual(schema.properties.objects.items.properties.type.enum, OBJECT_TYPES);
    assert.equal(schema.properties.formatVersion.const, LEVEL_FORMAT_VERSION);
    assert.equal(schema.$defs.tile.maximum, TILESET_TILE_COUNT - 1);
});
