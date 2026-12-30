import test from "node:test";
import assert from "node:assert/strict";
import { setupGame } from "../fixtures/gameFixture.js";
import { levelGuards, doorById, combatTargets } from "../../src/world/LevelAccess.js";
import { getMetalTargets } from "../../src/abilities/MetalTargeting.js";

import { updateGuards } from "../../src/ai/GuardSystem.js";
import { FIXED_TIME_STEP as dt, GUARD } from "../../shared/config/config.js";
import { loadLevelProject } from "../../src/world/LevelLoader.js";

import { resolveCoinHits } from "../../src/combat/CombatSystem.js";

async function scene(t, x = 6, extras = []) {
    const f = await setupGame(t, { objects: [{ type: "guard", x, y: 9 }, ...extras] });
    return { ...f, g: levelGuards(f.game.currentLevel)[0] };
}
test("Warnzeit, Treffer, Rückstoß, Erholung und Neustart", async (t) => {
    const { hero, game, g, step, press } = await scene(t, 5);
    assert.equal(getMetalTargets(game).length, 0);
    assert.equal(combatTargets(game.currentLevel)[0], g);
    step();
    assert.equal(g.state, "windup");
    step(20);
    assert.equal(hero.health, 100);
    step();
    assert.equal(hero.health, 85);
    assert.equal(hero.vel[0], -GUARD.knockback);
    assert.equal(g.state, "recovery");
    step(71);
    assert.equal(g.state, "recovery");
    press("KeyR");
    assert.equal(g.state, "patrol");
    assert.equal(g.x, g.home);
    assert.equal(game.hero.health, 100);
});
test("Berührung schadet nicht, Ausweichen während der Vorbereitung verhindert den Treffer", async (t) => {
    const { hero, g, step } = await scene(t, 5);
    hero.globalPos[0] = g.x;
    step(10);
    assert.equal(hero.health, 100);
    hero.globalPos[0] -= 80;
    step(12);
    assert.equal(g.state, "recovery");
    assert.equal(hero.health, 100);
});
test("Sperre verhindert Schaden und zweiten Rückstoß", async (t) => {
    const { hero, step } = await scene(t, 5);
    hero.damageCooldown = 1;
    step(22);
    assert.equal(hero.health, 100);
    assert.equal(hero.vel[0], 0);
});
test("Ein tödlicher Wachentreffer beendet den Versuch", async (t) => {
    const { game, hero, step } = await scene(t, 5);
    hero.health = 1;
    step(22);
    assert.equal(game.state, "gameOver");
});
test("Geschlossene Tür unterbricht die Sicht und das Öffnen ermöglicht Verfolgung", async (t) => {
    const { game, g, step } = await scene(t, 10, [{ type: "door", id: "gate", x: 8, y: 9 }]);
    step();
    assert.equal(g.state, "patrol");
    doorById(game.currentLevel, "gate").open = true;
    step();
    assert.equal(g.state, "chase");
    doorById(game.currentLevel, "gate").open = false;
    step();
    assert.equal(g.state, "return");
});
test("Patrouille vor Wand und Abgrund, Sicht- und Verfolgungsgrenze, Rückkehr", async () => {
    const definition = {
        name: "Grenzen",
        width: 40,
        height: 12,
        spawn: [2, 10],
        areas: [
            { type: "solid", x: 0, y: 10, width: 3, height: 2 },
            { type: "solid", x: 18, y: 10, width: 6, height: 2 },
            { type: "solid", x: 23, y: 8, width: 1, height: 2 },
        ],
        objects: [{ type: "guard", x: 20, y: 9, patrolTiles: 10 }],
    };
    const { levels } = await loadLevelProject("levels", async (path) =>
        path.endsWith("manifest.json") ? { startLevel: "g.json", levels: ["g.json"] } : definition,
    );
    const hero = { globalPos: [64, 320], size: [30, 58] };
    const game = { currentLevel: levels[0], hero };
    const [g] = levelGuards(game.currentLevel);
    const directions = new Set();
    for (let i = 0; i < 300; i++) {
        updateGuards(game, dt);
        assert.ok(g.x >= 18 * 32 + 14 && g.x <= 23 * 32 - 14);
        directions.add(g.direction);
    }
    assert.equal(directions.size, 2);
    hero.globalPos[0] = g.x - 299;
    updateGuards(game, dt);
    assert.equal(g.state, "chase");
    hero.globalPos[0] = g.x - 410;
    updateGuards(game, dt);
    assert.equal(g.state, "chase");
    hero.globalPos[0] = g.x - 421;
    updateGuards(game, dt);
    assert.equal(g.state, "return");
    hero.globalPos[0] = 64;
    for (let i = 0; i < 130; i++) updateGuards(game, dt);
    assert.equal(g.state, "patrol");
});
test("Besiegte Wache trifft nicht mehr und reagiert nicht auf weitere Münzen", async (t) => {
    const { g, hero, step, game } = await scene(t, 5);
    step();
    const coin = {
        x: g.x - 5,
        y: g.y,
        radius: 6,
        velocityX: 800,
        velocityY: 0,
        metalSpeedGain: 50,
        allomanticMass: 1,
        hits: new Set(),
    };
    resolveCoinHits(coin, [g], g.x - 25, g.y);
    assert.equal(g.state, "dead");
    step(35);
    assert.equal(hero.health, 100);
    assert.equal(g.flash, 0);
    coin.hits.clear();
    resolveCoinHits(coin, combatTargets(game.currentLevel), g.x - 25, g.y);
    assert.equal(coin.hits.size, 0);
});
test("Nahkampf nutzt dieselbe Trefferliste und wirft die Wache zurück", async (t) => {
    const { g, step, press } = await scene(t);
    press("KeyF");
    step(16);
    assert.equal(g.health, 4);
    assert.ok(g.recoil > 0);
});

test("Eine Wand sperrt auch den verstärkten Schlag des Spielers", async (t) => {
    const { hero, g, press, step } = await scene(t, 6, [{ type: "metal", x: 5, y: 9 }]);
    press("Digit1");
    step();
    press("KeyF");
    step(19);
    assert.equal(g.health, GUARD.health);
    assert.equal(hero.health, 100);
});
test("Zwei Wachen im selben Schritt verursachen dank der Sperre nur einen Treffer", async (t) => {
    const { hero, step } = await scene(t, 5, [{ type: "guard", x: 3, y: 9 }]);
    step(22);
    assert.equal(hero.health, 85);
    assert.equal(Math.abs(hero.vel[0]), GUARD.knockback);
});
test("Individuelle Werte pro Wache und Neustart sind unabhängig", async (t) => {
    const { game, hero, step, press } = await setupGame(t, {
        objects: [{ type: "guard", x: 5, y: 9, health: 8, damage: 7, windup: 0.1, recovery: 0.4 }],
    });
    step(7);
    assert.equal(hero.health, 93);
    const [guard] = levelGuards(game.currentLevel);
    assert.equal(guard.health, 8);
    assert.equal(guard.timer, 0.4);
    press("KeyR");
    assert.equal(guard.timer, 0);
    assert.equal(guard.health, 8);
});
test("Schwebende oder eingeklemmte Wachen und ungültige Werte werden abgewiesen", async (t) => {
    const guard = { type: "guard", x: 6, y: 9 };
    await assert.rejects(setupGame(t, { objects: [{ ...guard, y: 8 }] }), /Boden/);
    await assert.rejects(setupGame(t, { objects: [guard, { type: "metal", x: 6, y: 8 }] }), /Platz/);
    await assert.rejects(setupGame(t, { objects: [{ ...guard, health: -1 }] }), /health/);
    await assert.rejects(setupGame(t, { objects: [{ ...guard, sight: 500 }] }), /Verfolgung/);
});
