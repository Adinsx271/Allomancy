import test from "node:test";
import assert from "node:assert/strict";
import { setupGame } from "../fixtures/gameFixture.js";

function resources(game) {
    const { health, metalArts } = game.hero;
    return {
        health,
        burn: { ...game.hero.burn },
        iron: metalArts.ironReserve,
        steel: metalArts.steelReserve,
        pewter: metalArts.pewterReserve,
        coins: game.coinInventory,
    };
}

for (const left of [0, 12.5]) {
    test(`Levelwechsel erhält Gesundheit, Münzen und Metallreserven (Restvorrat ${left})`, async (t) => {
        const { game, hero, step, press } = await setupGame(t, {
            nextLevel: true,
            objects: [{ type: "goal", x: 5, y: 9, targetLevel: "next.json" }],
        });
        const initial = resources(game);
        hero.health = 37;
        hero.burn = { iron: left, steel: left * 2 };
        Object.assign(hero.metalArts, { ironReserve: left, steelReserve: left * 2, pewterReserve: left * 3 });
        game.coinInventory = left === 0 ? 0 : 2;
        const before = resources(game);
        step();
        assert.equal(game.levelIndex, 1);
        assert.notEqual(game.hero, hero);
        // Der letzte Simulationsschritt des alten Levels enthält noch die reguläre Heilung.
        assert.deepEqual(resources(game), { ...before, health: hero.health });
        assert.deepEqual(game.hero.globalPos, game.hero.spawnPos);
        assert.notEqual(game.hero.metalArts, hero.metalArts);
        press("KeyR");
        assert.equal(game.levelIndex, 0);
        assert.deepEqual(resources(game), initial);
    });
}

test("Neustart nach Tod beginnt mit den üblichen Startressourcen", async (t) => {
    const { game, hero, step, press } = await setupGame(t);
    const initial = resources(game);
    hero.metalArts.ironReserve = 0;
    hero.metalArts.pewterReserve = 0;
    hero.metalArts.steelReserve = 0;
    game.coinInventory = 0;
    hero.burn = { iron: 0, steel: 0 };
    hero.takeDamage(hero.maxHealth);
    step();
    assert.equal(game.state, "gameOver");
    press("KeyR");
    assert.equal(game.state, "playing");
    assert.deepEqual(resources(game), initial);
});
