import { doorById } from "../../src/world/LevelAccess.js";
import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_TIME_STEP as dt, GAMEPLAY } from "../../shared/config/config.js";
import { Hero } from "../../src/entities/Player.js";
import { fireCoin, updateProjectiles } from "../../src/entities/Coin.js";

import {
    applyAllomancyToCoin,
    isCoinAnchoredForForce,
    updateMetalInteraction,
} from "../../src/abilities/MetalPushPull.js";

import { beginMetalAction, updateMetalTarget } from "../../src/input/GameActions.js";
import { setupGame } from "../fixtures/gameFixture.js";

const range = GAMEPLAY.metalRange;
function close(actual, expected) {
    assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} statt ${expected}`);
}

for (const [mode, sign] of [
    ["pull", 1],
    ["push", -1],
]) {
    test(`${mode}: diagonaler Anker wirkt radial und gewichtsabhängig ohne Verbrauch der Feruchemiespeicher`, () => {
        for (const [ironMode, weight] of [
            ["normal", 1],
            ["storing", 0.55],
            ["tapping", 1.9],
        ]) {
            const hero = new Hero(0, 29);
            hero.metalArts.ironMode = ironMode;
            const before = { ...hero.metalArts };
            assert.equal(hero.applyMetalForce([156, 208], mode, dt, range), true);
            const impulse = (sign * (1300 - 546 / 2) * dt) / weight;
            close(hero.vel[0], impulse * 0.6);
            close(hero.vel[1], impulse * 0.8);
            assert.deepEqual(hero.metalArts, before);
        }
    });
    test(`${mode}: freie Münze bei halber Reichweite, ohne zusätzliche Gravitation im aktiven Schritt`, async (t) => {
        const { game, hero } = await setupGame(t);
        fireCoin(game);
        const [coin] = game.projectiles;
        Object.assign(coin, { x: 404, y: 291, velocityX: 0, velocityY: 0 });
        assert.equal(applyAllomancyToCoin(coin, hero, mode, dt, range), true);
        updateProjectiles(game, dt);
        close(coin.velocityX, (-sign * (1500 - 315) * 0.8 * dt) / 0.5);
        assert.equal(coin.velocityY, 0);
        updateProjectiles(game, dt);
        close(coin.velocityY, game.gravity * dt);
    });
}

test("Eine Münze trägt nur Druck in Richtung der berührten Fläche", () => {
    const hero = new Hero(0, 29);
    for (const y of [50, -50]) {
        const coin = { x: 0, y, contactFloor: y > 0, contactCeiling: y < 0 };
        assert.equal(isCoinAnchoredForForce(coin, hero, "push"), true);
        assert.equal(isCoinAnchoredForForce(coin, hero, "pull"), false);
        coin.x = 1100;
        assert.equal(isCoinAnchoredForForce(coin, hero, "push"), false);
    }
});

test("Bei gleichem Cursorabstand hat der Block Vorrang, danach zählt die nächste Münze", async (t) => {
    const { game, hero } = await setupGame(t, { objects: [{ type: "metal", x: 9, y: 8 }] });
    fireCoin(game);
    Object.assign(game.projectiles[0], { x: 264, y: 272, velocityX: 0, velocityY: 0 });
    game.input.pointerDown = true;
    beginMetalAction(game, "pull");
    game.input.getCursorWorldPosition = () => [284, 272];
    updateMetalTarget(game);
    assert.equal(game.selectedMetalIndex, 0);
    game.input.getCursorWorldPosition = () => [283, 272];
    updateMetalTarget(game);
    assert.equal(game.selectedMetalIndex, 1);
    updateMetalInteraction(game, dt);
    assert.ok(game.projectiles[0].velocityX < 0);
    assert.ok(hero.vel[0] > 0);
});

test("Gegenimpuls berücksichtigt Gewicht, Münzmasse, Metallmenge und Tempolimit", async (t) => {
    const { game, hero } = await setupGame(t);
    fireCoin(game);
    const coin = game.projectiles[0];
    game.input.pointerDown = true;
    game.selectedMetalIndex = 0;
    beginMetalAction(game, "push");
    function impulse(weight, mass, amount, start = 0) {
        hero.metalArts.ironMode = weight;
        hero.vel = [0, 0];
        Object.assign(coin, {
            x: 404,
            y: 291,
            velocityX: start,
            velocityY: 0,
            allomanticMass: mass,
            metalAmount: amount,
        });
        updateMetalInteraction(game, dt);
        close(hero.vel[0] * 60 * hero.getWeightMultiplier(), -(coin.velocityX - start) * mass);
        return coin.velocityX;
    }
    const base = impulse("normal", 0.5, 1);
    close(impulse("storing", 1, 1), base / 2);
    close(impulse("tapping", 0.5, 0.5), base / 2);
    close(impulse("normal", 0.5, 1, 849), 850);
});

for (const [doorX, x, sign] of [
    [2, 102, -1],
    [8, 250, 1],
]) {
    test(`Seitlicher Druck an Tür bei x=${doorX} trägt nur bis zur Öffnung`, async (t) => {
        const { game, hero } = await setupGame(t, { objects: [{ type: "door", id: "gate", x: doorX, y: 9 }] });
        fireCoin(game);
        const coin = game.projectiles[0];
        Object.assign(coin, { x, y: 300, velocityX: 0, velocityY: 0 });
        game.input.pointerDown = true;
        game.selectedMetalIndex = 0;
        beginMetalAction(game, "push");
        updateMetalInteraction(game, dt);
        assert.equal(coin.pinnedThisStep, true);
        assert.equal(Math.sign(hero.vel[0]), -sign);
        assert.equal(isCoinAnchoredForForce(coin, hero, "pull"), false);
        updateProjectiles(game, dt);
        doorById(game.currentLevel, "gate").open = true;
        updateMetalInteraction(game, dt);
        assert.equal(coin.pinnedThisStep, false);
        assert.equal(Math.sign(coin.velocityX), sign);
    });
}

test("Feste Anker übernehmen die optionale Metallmenge, alte Dateien bleiben unverändert", async (t) => {
    async function impulse(metalAmount) {
        const { game, hero } = await setupGame(t, { objects: [{ type: "metal", x: 9, y: 8, metalAmount }] });
        beginMetalAction(game, "push");
        game.input.pointerDown = true;
        game.selectedMetalIndex = 0;
        updateMetalInteraction(game, dt);
        return hero.vel[0];
    }
    const base = await impulse(undefined);
    assert.ok(base < 0);
    close(await impulse(1), base);
    close(await impulse(0.5), base / 2);
    for (const invalid of [0, -1, Infinity, "1", null]) await assert.rejects(impulse(invalid), /Metallmenge/);
});
