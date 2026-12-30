import test from "node:test";
import assert from "node:assert/strict";
import { setupGame } from "../fixtures/gameFixture.js";
import { FIXED_TIME_STEP as dt, GAMEPLAY } from "../../shared/config/config.js";
import { beginMetalAction } from "../../src/input/GameActions.js";
import { updateMetalInteraction } from "../../src/abilities/MetalPushPull.js";

import { fireCoin } from "../../src/entities/Coin.js";

for (const [mode, fuel, other] of [
    ["pull", "iron", "steel"],
    ["push", "steel", "iron"],
]) {
    test(`${mode}: nur wirksame Kraft verbraucht ${fuel}, der letzte Rest wirkt anteilig`, async (t) => {
        const { game, hero } = await setupGame(t, { objects: [{ type: "metal", x: 9, y: 8 }] });
        game.input.pointerDown = true;
        beginMetalAction(game, mode);
        const cost = dt * GAMEPLAY.burnPerSecond;
        hero.burn[fuel] = 1.5 * cost;
        const arts = { ...hero.metalArts };
        updateMetalInteraction(game, dt);
        assert.equal(hero.burn[fuel], 1.5 * cost);
        game.selectedMetalIndex = 0;
        updateMetalInteraction(game, dt);
        const vx = hero.vel[0];
        assert.notEqual(vx, 0);
        assert.equal(hero.burn[fuel], cost / 2);
        updateMetalInteraction(game, dt);
        assert.equal(hero.burn[fuel], 0);
        assert.equal(hero.vel[0], 1.5 * vx);
        updateMetalInteraction(game, dt);
        assert.equal(game.metalActive, false);
        assert.equal(hero.vel[0], 1.5 * vx);
        assert.equal(hero.burn[other], GAMEPLAY.burnCapacity);
        assert.deepEqual(hero.metalArts, arts);
    });
}

test("Nahbereich und leerer Vorrat verursachen weder Verbrauch noch Fixierung", async (t) => {
    const { game, hero } = await setupGame(t);
    fireCoin(game);
    const coin = game.projectiles[0];
    Object.assign(coin, { x: 144, y: 314 });
    game.input.pointerDown = true;
    game.selectedMetalIndex = 0;
    beginMetalAction(game, "push");
    updateMetalInteraction(game, dt);
    assert.equal(hero.burn.steel, GAMEPLAY.burnCapacity);
    hero.burn.steel = 0;
    coin.x = 200;
    updateMetalInteraction(game, dt);
    assert.equal(coin.pinnedThisStep, false);
    assert.equal(game.metalActive, false);
    coin.y = 280;
    updateMetalInteraction(game, dt);
    assert.equal(coin.allomancyActiveThisStep, false);
    assert.deepEqual(hero.vel, [0, 0]);
});

test("Phiole wartet bei vollen Vorräten, füllt beide Brennmetalle einmal und erscheint nach Neustart", async (t) => {
    const { game, hero, step, press } = await setupGame(t, { objects: [{ type: "vial", x: 4, y: 9 }] });
    const before = { ...hero.metalArts };
    step();
    hero.burn = { iron: 0, steel: 95 };
    step();
    assert.deepEqual(hero.burn, { iron: GAMEPLAY.vialRefill, steel: GAMEPLAY.burnCapacity });
    assert.deepEqual(hero.metalArts, before);
    step();
    assert.equal(hero.burn.iron, GAMEPLAY.vialRefill);
    press("KeyR");
    game.hero.burn.steel = 0;
    step();
    assert.equal(game.hero.burn.steel, GAMEPLAY.vialRefill);
});

test("Eine Wandmünze verbraucht Stahl und koppelt schwächer als ein fester Block", async (t) => {
    const { game, hero } = await setupGame(t, { areas: [{ type: "solid", x: 8, y: 8, width: 1, height: 2 }] });
    fireCoin(game);
    const coin = game.projectiles[0];
    Object.assign(coin, { x: 250, y: 291, velocityX: 0, velocityY: 0 });
    game.input.pointerDown = true;
    game.selectedMetalIndex = 0;
    beginMetalAction(game, "push");
    updateMetalInteraction(game, dt);
    assert.equal(coin.pinnedThisStep, true);
    assert.equal(hero.burn.steel, GAMEPLAY.burnCapacity - GAMEPLAY.burnPerSecond * dt);
    const recoil = hero.vel[0];
    hero.vel[0] = 0;
    hero.applyMetalForce([250, 291], "push", dt, GAMEPLAY.metalRange);
    assert.ok(Math.abs(recoil - hero.vel[0] * coin.metalAmount) < 1e-10);
});
