import test from "node:test";
import assert from "node:assert/strict";
import { isSpriteGrounded, moveSpriteWithTileCollisions } from "../../src/physics/TileCollision.js";

import { doorById } from "../../src/world/LevelAccess.js";
import { takeDamage } from "../../src/combat/DamageSystem.js";
import { setupGame } from "../fixtures/gameFixture.js";

test("Bodenkontakt und Landung verwenden die Maße der jeweiligen Figur", async (t) => {
    const { game, hero } = await setupGame(t);
    const level = game.currentLevel;
    const body = { globalPos: [80, 315], size: [18, 42] };
    const before = [...hero.globalPos];
    assert.equal(isSpriteGrounded(body, level), false);
    assert.equal(moveSpriteWithTileCollisions(body, 0, 8, level).bottom, true);
    assert.deepEqual(body.globalPos, [80, 320]);
    assert.equal(isSpriteGrounded(body, level), true);
    assert.deepEqual(hero.globalPos, before);
});

test("Eine Tür blockiert unterschiedlich breite Figuren auf beiden Seiten bis zur Öffnung", async (t) => {
    const { game } = await setupGame(t, { objects: [{ type: "door", id: "gate", x: 8, y: 9 }] });
    const level = game.currentLevel;
    const left = { globalPos: [244, 320], size: [16, 40] };
    const right = { globalPos: [304, 320], size: [24, 48] };
    assert.equal(moveSpriteWithTileCollisions(left, 8, 0, level).right, true);
    assert.equal(moveSpriteWithTileCollisions(right, -8, 0, level).left, true);
    assert.equal(left.globalPos[0], 248);
    assert.equal(right.globalPos[0], 300);
    doorById(level, "gate").open = true;
    assert.equal(moveSpriteWithTileCollisions(left, 8, 0, level).right, false);
    assert.equal(moveSpriteWithTileCollisions(right, -8, 0, level).left, false);
    assert.equal(left.globalPos[0], 256);
    assert.equal(right.globalPos[0], 292);
});

test("Schadenssperre und Restleben gehören jeweils zum getroffenen Körper", () => {
    const first = { health: 5, damageCooldown: 0 };
    const second = { ...first };
    assert.equal(takeDamage(first, 2), 2);
    assert.equal(takeDamage(first, 2), 0);
    assert.equal(takeDamage(second, 8), 5);
    assert.equal(second.health, 0);
    assert.equal(takeDamage(second, 1, false), 0);
    assert.equal(takeDamage(first, 8, false), 3);
    assert.equal(first.health, 0);
});
