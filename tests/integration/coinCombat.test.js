import test from "node:test";
import assert from "node:assert/strict";
import { setupGame } from "../fixtures/gameFixture.js";
import { fireCoin, updateProjectiles } from "../../src/entities/Coin.js";

import { trainingTargets } from "../../src/world/LevelAccess.js";
import { beginMetalAction, updateMetalTarget } from "../../src/input/GameActions.js";
import { applyAllomancyToCoin, updateMetalInteraction } from "../../src/abilities/MetalPushPull.js";

import { coinDamage, resolveCoinHits } from "../../src/combat/CombatSystem.js";

import { FIXED_TIME_STEP as dt } from "../../shared/config/config.js";

async function scene(t) {
    const { game, hero } = await setupGame(t, { objects: [{ type: "training", x: 8, y: 9 }] });
    fireCoin(game);
    const coin = game.projectiles[0];
    const targets = trainingTargets(game.currentLevel);
    return { game, hero, coin, targets, target: targets[0] };
}
test("Reine Gravitation und schnell fallende Münzen verursachen genau einen Punkt", async (t) => {
    const { game, coin, target } = await scene(t);
    Object.assign(coin, { x: target.x, y: target.y - 30, velocityX: 0, velocityY: 1100 });
    updateProjectiles(game, dt);
    assert.equal(target.health, 3);
    assert.equal(target.lastDamage, 1);
    assert.ok(target.vy > 0);
    assert.equal(coin.metalSpeedGain, 0);
});
test("Anvisieren, leerer Stahl, Abbremsen und Tempolimit laden keine Münze auf", async (t) => {
    const { game, hero, coin } = await scene(t);
    Object.assign(coin, { x: 200, y: 291, velocityX: 850 });
    game.input.pointerDown = true;
    game.input.getCursorWorldPosition = () => [200, 291];
    beginMetalAction(game, "push");
    updateMetalTarget(game);
    assert.equal(game.selectedMetalIndex, 0);
    assert.equal(coin.metalSpeedGain, 0);
    updateMetalInteraction(game, dt);
    assert.equal(coin.metalSpeedGain, 0);
    coin.velocityX = 500;
    hero.burn.steel = 0;
    updateMetalInteraction(game, dt);
    assert.equal(coin.velocityX, 500);
    applyAllomancyToCoin(coin, hero, "pull", dt, 520);
    assert.ok(coin.velocityX < 500);
    assert.equal(coinDamage(coin, 800), 1);
});
test("Tatsächlicher Stoß bleibt im Flug wirksam, Bonus endet an der Wand", async (t) => {
    const { game, hero, coin } = await scene(t);
    applyAllomancyToCoin(coin, hero, "push", dt, 520);
    updateProjectiles(game, dt);
    assert.ok(coin.metalSpeedGain > 0);
    assert.equal(coin.allomancyActiveThisStep, false);
    assert.ok(coinDamage(coin, 500) > 1);
    Object.assign(coin, { x: 504, y: 240, velocityX: 500 });
    updateProjectiles(game, dt);
    assert.equal(coin.metalSpeedGain, 0);
});
test("Masse und relative Geschwindigkeit skalieren nur den beschleunigten Treffer", async (t) => {
    for (const [mass, vx, damage] of [
        [0.5, 0, 3],
        [0.5, 200, 2],
        [0.25, 0, 2],
        [0.5, -200, 4],
    ]) {
        const { coin, target, targets } = await scene(t);
        Object.assign(coin, {
            metalSpeedGain: 20,
            x: target.x - 12,
            y: target.y,
            velocityX: 400,
            allomanticMass: mass,
        });
        target.vx = vx;
        resolveCoinHits(coin, targets, coin.x - 12, coin.y);
        assert.equal(target.lastDamage, damage);
        assert.ok(target.vx > vx);
    }
});
test("Eine Münze trifft pro Wurf nur einmal, nach Einsammeln beginnt sie ohne Bonus", async (t) => {
    const { game, hero, coin, target, targets } = await scene(t);
    Object.assign(coin, { x: target.x + 30, y: target.y, velocityX: 540 });
    resolveCoinHits(coin, targets, target.x - 30, coin.y);
    resolveCoinHits(coin, targets, target.x - 30, coin.y);
    assert.equal(target.health, 3);
    applyAllomancyToCoin(coin, hero, "push", dt, 520);
    assert.ok(coin.metalSpeedGain > 0);
    Object.assign(coin, { x: hero.globalPos[0], y: 290, velocityX: 0, velocityY: 0, age: 1 });
    updateProjectiles(game, dt);
    assert.equal(game.projectiles.length, 0);
    fireCoin(game);
    const next = game.projectiles[0];
    assert.equal(next.metalSpeedGain, 0);
    Object.assign(next, { x: target.x - 10, y: target.y });
    resolveCoinHits(next, targets, next.x - 15, next.y);
    assert.equal(target.health, 2);
});
