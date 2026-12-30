import test from "node:test";
import assert from "node:assert/strict";
import { setupGame } from "../fixtures/gameFixture.js";
import {
    doorById,
    hasSolidTerrain,
    isSolidTile,
    levelHazards,
    levelHeight,
    levelWidth,
} from "../../src/world/LevelAccess.js";

test("Seitliche Grenzen blockieren auch außerhalb der vertikalen Kartenränder", async (t) => {
    const { game } = await setupGame(t);
    const level = game.currentLevel;
    for (const row of [-1, levelHeight(level)]) {
        assert.equal(isSolidTile(level, -1, row), true);
        assert.equal(isSolidTile(level, levelWidth(level), row), true);
        assert.equal(isSolidTile(level, 0, row), false);
    }
    assert.equal(hasSolidTerrain(level, 0, 10), true);
});
test("Indizes bewahren Gefahrenreihenfolge und teilen den Türzustand mit der Kollision", async (t) => {
    const { game, step, press, hero } = await setupGame(t, {
        objects: [
            { type: "hazard", x: 4, y: 9, damage: 7 },
            { type: "door", id: "gate", x: 8, y: 9 },
            { type: "hazard", x: 4, y: 8, damage: 30 },
        ],
    });
    const level = game.currentLevel;
    assert.deepEqual(
        levelHazards(level).map((h) => h.damage),
        [7, 30],
    );
    step();
    assert.equal(hero.health, 93);
    assert.equal(hasSolidTerrain(level, 8, 9), false);
    assert.equal(isSolidTile(level, 8, 9), true);
    doorById(level, "gate").open = true;
    assert.equal(isSolidTile(level, 8, 9), false);
    press("KeyR");
    assert.equal(isSolidTile(level, 8, 9), true);
});
