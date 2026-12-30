import test from "node:test";
import assert from "node:assert/strict";
import { createGameSession } from "../../src/core/GameSession.js";
import { getMetalTargets, targetsInRange } from "../../src/abilities/MetalTargeting.js";
import { visibleObjects, levelObjects } from "../../src/world/LevelAccess.js";
import { TILE_SIZE } from "../../shared/config/config.js";

test("Raumindex behält Reihenfolge, Randtreffer, Ausrüstung und bewegte Münzen bei", async () => {
    const objects = Array.from({ length: 256 }, (_, i) => ({
        id: "a" + i,
        type: "metal",
        x: ((i * 97) % 256) * 3,
        y: 3,
    }));
    objects.push({ id: "w", type: "guard", x: 16, y: 7, armorMetal: 1, weaponMetal: 0.5 });
    const game = await createGameSession({
        readJson: async (path) =>
            path.endsWith("manifest.json")
                ? { startLevel: "map.json", levels: ["map.json"] }
                : {
                      width: 800,
                      height: 12,
                      spawn: [2, 8],
                      objects,
                      areas: [{ type: "solid", x: 0, y: 8, width: 800, height: 4 }],
                  },
    });
    const level = game.currentLevel;
    game.projectiles = [{ x: 0, y: 140 }];
    for (const x of [0, 511, 512, 513, 1536, 799 * TILE_SIZE]) {
        game.hero.globalPos[0] = x;
        game.projectiles[0].x = x + 10;
        for (const radius of [16, 512, 520, Infinity]) {
            game.metalRange = radius;
            const actual = targetsInRange(game);
            const expected = getMetalTargets(game)
                .map((t, index) => ({ ...t, index }))
                .filter((t) => Math.hypot(t.position[0] - x, t.position[1] - actual.heroCenter[1]) <= radius);
            assert.deepEqual(
                actual.indicesInRange,
                expected.map((t) => t.index),
            );
            assert.deepEqual(
                actual.positions,
                expected.map((t) => t.position),
            );
        }
        const onscreen = (o) => o.x * TILE_SIZE >= x - TILE_SIZE && o.x * TILE_SIZE <= x + 816;
        const candidates = visibleObjects(level, x, 0, x + 816, 480);
        assert.deepEqual(candidates.filter(onscreen), levelObjects(level).filter(onscreen));
        assert.ok(candidates.length < objects.length);
    }
});
