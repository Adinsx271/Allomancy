import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_TIME_STEP, GAMEPLAY, TILE_SIZE } from "../../shared/config/config.js";
import { Hero } from "../../src/entities/Player.js";
import { fireCoin } from "../../src/entities/Coin.js";

import { updateMetalInteraction } from "../../src/abilities/MetalPushPull.js";

import { setupGame } from "../fixtures/gameFixture.js";

function aim(game, button, x, y) {
    game.canvas = {
        width: 800,
        height: 480,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 480 }),
    };
    game.input.onPointerDown({ button, clientX: x, clientY: y, preventDefault() {} });
}

for (const button of [0, 2]) {
    test(button === 0 ? "Linksklick stößt vom Metallblock ab" : "Rechtsklick zieht zum Metallblock", async (t) => {
        const { game, hero, step } = await setupGame(t, { objects: [{ type: "metal", x: 9, y: 8 }] });
        aim(game, button, 9.5 * TILE_SIZE, 8.5 * TILE_SIZE);
        step();
        assert.equal(game.metalActive, true);
        assert.equal(Math.sign(hero.vel[0]), button === 0 ? -1 : 1);
        game.input.onPointerUp({ button, preventDefault() {} });
        assert.equal(game.metalActive, false);
        assert.equal(game.selectedMetalIndex, null);
        assert.deepEqual(hero.inputFlags, { pushMetal: false, pullMetal: false });
    });
}

test("Außerhalb der Reichweite bleibt der Impuls unverändert, innerhalb gilt das Tempolimit", () => {
    const hero = new Hero(0, 0);
    const y = -hero.size[1] / 2;
    const range = GAMEPLAY.metalRange;
    assert.equal(hero.applyMetalForce([range + 1, y], "pull", FIXED_TIME_STEP, range), false);
    assert.deepEqual(hero.vel, [0, 0]);
    hero.vel[0] = hero.maxMetalSpeed;
    assert.equal(hero.applyMetalForce([range, y], "pull", FIXED_TIME_STEP, range), true);
    assert.equal(hero.vel[0], hero.maxMetalSpeed);
});

test("Ein Stoß bewegt eine freie Münze, bei Bodenkontakt stattdessen die Figur", async (t) => {
    const { game, hero } = await setupGame(t);
    fireCoin(game);
    const coin = game.projectiles[0];
    Object.assign(coin, {
        x: hero.globalPos[0] + 80,
        y: hero.globalPos[1] - coin.radius - 5,
        velocityX: 0,
        velocityY: 0,
    });
    aim(game, 0, coin.x, coin.y);
    updateMetalInteraction(game, FIXED_TIME_STEP);
    assert.ok(coin.velocityX > 0 && coin.velocityY > 0);
    assert.ok(hero.vel[0] < 0 && hero.vel[1] < 0);
    hero.vel = [0, 0];
    Object.assign(coin, {
        y: hero.globalPos[1] - coin.radius,
        velocityX: 0,
        velocityY: 0,
        allomancyActiveThisStep: false,
    });
    updateMetalInteraction(game, FIXED_TIME_STEP);
    assert.equal(coin.pinnedThisStep, true);
    assert.ok(hero.vel[0] < 0 && hero.vel[1] < 0);
    assert.deepEqual([coin.velocityX, coin.velocityY], [0, 0]);
});

for (const [metal, store, tap, multiplier] of [
    ["iron", "KeyE", "KeyQ", "getWeightMultiplier"],
    ["steel", "KeyC", "ShiftLeft", "getSpeedMultiplier"],
]) {
    test(`${metal}: Speichern und Abrufen wechseln exklusiv und beachten die Speichergrenzen`, async (t) => {
        const { game, hero, press, step } = await setupGame(t);
        const arts = hero.metalArts;
        const reserve = metal + "Reserve";
        const max = arts[metal + "Max"];
        const initial = arts[reserve];
        press(store);
        step();
        assert.ok(arts[reserve] > initial && hero[multiplier]() < 1);
        press(tap);
        step();
        assert.ok(hero[multiplier]() > 1);
        arts[reserve] = 0.01;
        step(2);
        assert.equal(arts[reserve], 0);
        assert.equal(hero[multiplier](), 1);
        arts[reserve] = max - 0.01;
        press(store);
        step();
        assert.equal(arts[reserve], max);
        assert.equal(game.input.abilityModes[metal], "normal");
        assert.equal(hero[multiplier](), 1);
    });
}

test("Weißblech verbraucht Reserve und schaltet ohne Vorrat ab", async (t) => {
    const { hero, press, step } = await setupGame(t);
    const arts = hero.metalArts;
    const initial = arts.pewterReserve;
    press("Digit1");
    step();
    assert.ok(arts.pewterActive && arts.pewterReserve < initial);
    arts.pewterReserve = 0.01;
    step(3);
    assert.equal(arts.pewterReserve, 0);
    assert.equal(arts.pewterActive, false);
    assert.equal(hero.getPewterMultiplier(), 1);
});
