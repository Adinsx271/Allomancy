import test from "node:test";
import assert from "node:assert/strict";
import { buildRuntimeLevel, TILE_EMPTY, TILE_SOLID } from "../../shared/levels/levelModel.js";
import { TILE_SIZE } from "../../shared/config/config.js";
import { registerLevel, isSolidTile, levelWidth, levelHeight } from "../../src/world/LevelAccess.js";

for (const depth of [0, 1, 28]) {
    test(`Spielraster mit ${depth} Bodenzeilen behält Daten, Kollision und Grenzen`, () => {
        const width = 64,
            height = 32;
        const definition = {
            name: "Raster",
            width,
            height,
            spawn: [2, 3],
            objects: [{ type: "metal", id: "anchor", x: 10, y: 1 }],
            areas: depth ? [{ type: "solid", x: 0, y: height - depth, width, height: depth, tile: 42 }] : [],
        };
        const original = structuredClone(definition);
        const runtime = buildRuntimeLevel(definition, "grid.json", TILE_SIZE);
        const level = registerLevel(runtime);
        const visuals = runtime.metadata.visualTiles;
        assert.equal(levelWidth(level), width);
        assert.equal(levelHeight(level), height);
        for (const grid of [level, visuals]) {
            assert.equal(new Set(grid).size, depth + 1);
            assert.equal(grid[0], grid[1]);
            assert.ok(Object.isFrozen(grid[0]));
            assert.throws(() => {
                grid[0][0] = 123;
            }, TypeError);
        }
        for (let y = 0; y < height; y++) {
            const solid = y >= height - depth;
            for (let x = 0; x < width; x++) {
                assert.equal(level[y][x], solid ? TILE_SOLID : TILE_EMPTY);
                assert.equal(visuals[y][x], solid ? 42 : null);
                assert.equal(isSolidTile(level, x, y), solid || (x === 10 && y === 1));
            }
        }
        assert.equal(isSolidTile(level, -1, 0), true);
        assert.equal(isSolidTile(level, width, 0), true);
        assert.equal(isSolidTile(level, 0, -1), false);
        assert.equal(isSolidTile(level, 0, height), false);
        assert.deepEqual(definition, original);
    });
}
test("Mehrere Flächen in einer Zeile behalten ihre eigenen Grafiken", () => {
    const area = { type: "solid", y: 5, width: 1, height: 2 };
    const { tiles, metadata } = buildRuntimeLevel(
        {
            name: "Test",
            width: 12,
            height: 8,
            spawn: [2, 3],
            areas: [
                { ...area, x: 0, tile: 1 },
                { ...area, x: 11, tile: 639 },
            ],
        },
        "grid.json",
        TILE_SIZE,
    );
    tiles[5][0] = TILE_EMPTY;
    metadata.visualTiles[5][0] = null;
    assert.equal(tiles[6][0], TILE_SOLID);
    assert.equal(metadata.visualTiles[6][0], 1);
    assert.equal(metadata.visualTiles[5][11], 639);
    assert.equal(tiles[5][11], TILE_SOLID);
});
