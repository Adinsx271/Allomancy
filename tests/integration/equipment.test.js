import test from "node:test";
import assert from "node:assert/strict";
import { setupGame } from "../fixtures/gameFixture.js";
import { levelGuards } from "../../src/world/LevelAccess.js";
import { beginMetalAction, updateMetalTarget } from "../../src/input/GameActions.js";
import { FIXED_TIME_STEP as dt } from "../../shared/config/config.js";
import { updateMetalInteraction, reconcileTargets, snapshotTargets } from "../../src/abilities/MetalPushPull.js";

import { getMetalTargets } from "../../src/abilities/MetalTargeting.js";

import { updateGuards } from "../../src/ai/GuardSystem.js";
import { updateWeapon } from "../../src/entities/Equipment.js";
import { fireCoin } from "../../src/entities/Coin.js";

import { parseDefinition, serializeLevel } from "../../level-editor/model/editor-model.js";
import { readFileSync } from "node:fs";
const both = { armorMetal: 1, weaponMetal: 0.5 };
async function scene(t, gear = both, x = 8, areas = []) {
    const f = await setupGame(t, { objects: [{ type: "guard", x, y: 9, ...gear }], areas });
    const { game } = f;
    const [g] = levelGuards(game.currentLevel);
    game.input.pointerDown = true;
    game.input.getCursorWorldPosition = () => [g.x, g.y];
    beginMetalAction(game, "push");
    updateMetalTarget(game);
    return { ...f, g, act: () => updateMetalInteraction(game, dt) };
}
test("Vier Kombinationen verwenden dieselbe Wache und denselben Editor-Rundlauf", () => {
    const file = JSON.parse(readFileSync("levels/test/gear/watch.json", "utf8"));
    for (const gear of [{}, { armorMetal: 1 }, { weaponMetal: 0.5 }, both]) {
        const guard = file.objects[0];
        delete guard.armorMetal;
        delete guard.weaponMetal;
        Object.assign(guard, gear);
        const a = serializeLevel(parseDefinition(file));
        assert.equal(a.objects[0].type, "guard");
        assert.equal(a.objects[0].armorMetal, gear.armorMetal);
        assert.equal(a.objects[0].weaponMetal, gear.weaponMetal);
        assert.deepEqual(serializeLevel(parseDefinition(a)), a);
    }
    for (const invalid of [{ armorMetal: 0 }, { weaponMass: -1 }, { unarmedDamage: 15 }, { grip: null }]) {
        Object.assign(file.objects[0], both, { weaponMass: 5, unarmedDamage: 5 }, invalid);
        assert.throws(() => parseDefinition(file));
    }
});
test("Rüstung: horizontaler Gegenimpuls berücksichtigt Ausrüstung und Feruchemie", async (t) => {
    for (const mode of ["pull", "push"])
        for (const weight of ["storing", "tapping"]) {
            const { game, hero, g, act } = await scene(t);
            hero.metalArts.ironMode = weight;
            beginMetalAction(game, mode);
            game.selectedMetalIndex = 0;
            act();
            assert.equal(Math.sign(g.metalVelocity), mode === "push" ? 1 : -1);
            assert.ok(Math.abs(g.metalVelocity * 95 + hero.vel[0] * 60 * hero.getWeightMultiplier()) < 1e-8);
        }
});
test("Wand nimmt Wachenimpuls auf, Rückstoß bleibt", async (t) => {
    const { game, g, hero, act } = await scene(t, { armorMetal: 1 }, 8, [
        { type: "solid", x: 9, y: 8, width: 1, height: 2 },
    ]);
    g.globalPos[0] = 9 * 32 - 14;
    g.state = "recovery";
    g.timer = 1;
    act();
    updateGuards(game, dt);
    assert.equal(g.metalVelocity, 0);
    assert.ok(hero.vel[0] < 0);
});
test("Kein Lösen durch Auswahl, leeren Vorrat oder unzureichende Kraft", async (t) => {
    const { hero, g, act } = await scene(t, { weaponMetal: 0.5, grip: 50000 });
    assert.ok(g.weapon.held);
    hero.burn.steel = 0;
    act();
    assert.ok(g.weapon.held);
    assert.equal(g.metalVelocity, 0);
    hero.burn.steel = 10;
    act();
    assert.ok(g.weapon.held);
    assert.ok(g.metalVelocity > 0);
});
test("X erfasst zwei unabhängige Ziele, danach bleibt die gelöste Waffe identisch", async (t) => {
    const { game, g, hero, press, act } = await scene(t);
    const w = g.weapon;
    press("KeyX");
    act();
    assert.equal(game.activeMetalIndices.size, 2);
    assert.equal(hero.burn.steel, 100 - 7.5 * 1.5 * dt);
    assert.equal(w.held, false);
    assert.ok(w.vx > 0);
    updateWeapon(g, game, dt);
    assert.equal(w.held, false);
    assert.equal(getMetalTargets(game)[1].item, w);
    game.selectedMetalIndex = 1;
    beginMetalAction(game, "pull");
    const vx = w.vx;
    act();
    assert.ok(w.vx < vx);
    press("KeyR");
    assert.notEqual(g.weapon, w);
    assert.ok(g.weapon.held);
});
test("Aufnahme nur lebend, in Reichweite und ohne Wand", async (t) => {
    const { game, g, act } = await scene(t, { weaponMetal: 0.5, pickupRange: 120 }, 8, [
        { type: "solid", x: 9, y: 8, width: 1, height: 2 },
    ]);
    act();
    const w = g.weapon;
    for (const x of [g.x + 150, g.x + 64, g.x]) {
        w.globalPos = [x, g.y];
        w.vx = w.vy = 0;
        updateWeapon(g, game, dt);
        assert.equal(w.held, x === g.x);
    }
    assert.equal(getMetalTargets(game)[0].item, w);
    act();
    g.health = 0;
    updateWeapon(g, game, dt);
    updateWeapon(g, game, dt);
    assert.equal(w.held, false);
});
test("Entwaffnung während Vorbereitung und Wiederaufnahme stärken erst den nächsten Angriff", async (t) => {
    const { game, g, hero, act } = await scene(t, { weaponMetal: 0.5 }, 6);
    hero.globalPos[0] = g.x - 40;
    updateGuards(game, dt);
    assert.equal(g.state, "windup");
    act();
    assert.equal(g.weapon.held, false);
    for (let i = 0; i < 21; i++) updateGuards(game, dt);
    assert.ok(g.weapon.held);
    assert.equal(hero.health, 95);
    hero.health = 100;
    hero.damageCooldown = 0;
    g.state = "chase";
    g.timer = 0;
    for (let i = 0; i < 22; i++) updateGuards(game, dt);
    assert.equal(hero.health, 85);
});
test("Tod entfernt Körperziele, Markierung bleibt auf Münze und freier Waffe", async (t) => {
    const { game, g, act } = await scene(t);
    game.selectedMetalIndex = 1;
    act();
    fireCoin(game);
    game.selectedMetalIndices = new Set([0, 1, 2]);
    const before = snapshotTargets(game);
    g.health = 0;
    reconcileTargets(game, before);
    assert.deepEqual([...game.activeMetalIndices], [0]);
    assert.deepEqual([...game.selectedMetalIndices], [0, 1]);
    assert.equal(getMetalTargets(game)[0].item, g.weapon);
    assert.equal(getMetalTargets(game)[1].coin, game.projectiles[0]);
});
test("Ohne Waffe bleibt die Warnzeit gleich und die Faust trifft nur einmal", async (t) => {
    const { game, g, hero, act } = await scene(t, { weaponMetal: 0.5 }, 6);
    act();
    const w = g.weapon;
    w.globalPos = [420, 318];
    w.vx = w.vy = 0;
    hero.globalPos[0] = g.x - 40;
    for (let i = 0; i < 21; i++) updateGuards(game, dt);
    assert.equal(g.state, "windup");
    assert.equal(hero.health, 100);
    assert.equal(g.unarmedSwing, true);
    updateGuards(game, dt);
    assert.equal(hero.health, 95);
    assert.equal(g.state, "recovery");
    hero.damageCooldown = 0;
    updateGuards(game, dt);
    assert.equal(hero.health, 95);
});
test("Zwei Wachen nehmen ausschließlich ihre eigene Waffe auf", async (t) => {
    const { game } = await setupGame(t, {
        objects: [6, 11].map((x) => ({ type: "guard", x, y: 9, weaponMetal: 0.5 })),
    });
    const [a, b] = levelGuards(game.currentLevel);
    beginMetalAction(game, "pull");
    game.input.pointerDown = true;
    game.selectedMetalIndices = new Set([0, 1]);
    updateMetalInteraction(game, dt);
    for (const [owner, other] of [
        [a, b],
        [b, a],
    ]) {
        const w = owner.weapon;
        assert.equal(w.held, false);
        w.globalPos = [other.x, other.y];
        w.vx = w.vy = 0;
    }
    for (let i = 0; i < 2; i++) updateGuards(game, dt);
    assert.equal(a.weapon.held, false);
    assert.equal(b.weapon.held, false);
    a.weapon.globalPos = [a.x, a.y];
    updateGuards(game, dt);
    assert.equal(a.weapon.held, true);
    assert.equal(b.weapon.held, false);
});
async function dropped(t, areas = []) {
    const f = await scene(t, { weaponMetal: 0.5 }, 8, areas);
    f.act();
    Object.assign(f.g.weapon, { globalPos: [420, 320], vx: 0, vy: 0, forced: false });
    return f;
}
test("Wache holt die eigene Waffe auf geradem Boden und verfolgt wieder", async (t) => {
    const { game, g } = await dropped(t);
    updateGuards(game, dt);
    assert.equal(g.state, "retrieve");
    assert.ok(g.vx > 0);
    for (let i = 0; i < 80; i++) updateGuards(game, dt);
    assert.ok(g.weapon.held);
    assert.equal(g.state, "chase");
    assert.ok(g.vx < 0);
});
test("Nahkampf unterbricht Rückholung, Lücke oder niedrige Decke verhindern sie", async (t) => {
    for (const obstacle of ["player", "gap", "ceiling", "wall"]) {
        const { game, g, hero } = await dropped(
            t,
            obstacle === "ceiling" || obstacle === "wall"
                ? [{ type: "solid", x: 10, y: 8, width: 1, height: obstacle === "wall" ? 2 : 1 }]
                : [],
        );
        if (obstacle === "gap") game.currentLevel[10][10] = 0;
        if (obstacle === "player") {
            updateGuards(game, dt);
            hero.globalPos[0] = g.x - 40;
        }
        updateGuards(game, dt);
        if (obstacle === "player") {
            assert.equal(g.state, "windup");
            assert.ok(g.unarmedSwing);
        } else {
            assert.equal(g.state, "chase");
            assert.ok(g.vx < 0);
        }
    }
});
test("Eisen hebt gegen Schwerkraft an, Gegenimpuls stimmt, danach Landung ohne KI-Sprung", async (t) => {
    const { game, g, hero, act } = await scene(t, { armorMetal: 1.5 });
    hero.globalPos = [g.x, g.y - 90];
    hero.metalArts.ironMode = "tapping";
    beginMetalAction(game, "pull");
    for (let i = 0; i < 12; i++) {
        const before = g.vy,
            player = hero.vel[1];
        act();
        assert.ok(Math.abs((g.vy - before) * 90 + (hero.vel[1] - player) * 60 * 1.9) < 1e-7);
        updateGuards(game, dt);
    }
    assert.ok(g.globalPos[1] < g.feet - 5);
    assert.ok(g.vy < 0);
    for (let i = 0; i < 90; i++) updateGuards(game, dt);
    assert.equal(g.globalPos[1], g.feet);
    assert.equal(g.vy, 0);
});
test("Boden und Decke stoppen nur die einwärts gerichtete Kraft", async (t) => {
    const { game, g, hero, act } = await scene(t, { armorMetal: 2 }, 8, [
        { type: "solid", x: 8, y: 7, width: 1, height: 1 },
    ]);
    hero.globalPos = [g.x, g.y - 90];
    act();
    updateGuards(game, dt);
    assert.equal(g.vy, 0);
    assert.equal(g.globalPos[1], 320);
    beginMetalAction(game, "pull");
    for (let i = 0; i < 30; i++) {
        act();
        updateGuards(game, dt);
    }
    assert.equal(g.globalPos[1], 256 + 52);
    assert.equal(g.vy, 0);
    beginMetalAction(game, "push");
    act();
    updateGuards(game, dt);
    assert.ok(g.vy > 0);
});
