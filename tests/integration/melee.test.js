import test from "node:test";
import assert from "node:assert/strict";
import { setupGame } from "../fixtures/gameFixture.js";
import { trainingTargets } from "../../src/world/LevelAccess.js";
import { meleeArc, touchesArc } from "../../src/combat/Hitbox.js";

import { attackPhase, COMBAT } from "../../src/combat/Attacks.js";

test("Ein aktiver Schlag trifft beide Scheiben je einmal, die hintere bleibt unverletzt", async (t) => {
    const { game, hero, step, press } = await setupGame(t, {
        objects: [6, 5, 3].map((x) => ({ type: "training", x, y: 9 })),
    });
    hero.globalPos[0] = 143;
    const targets = trainingTargets(game.currentLevel);
    const health = () => targets.map((o) => o.health);
    press("KeyF");
    step(6);
    assert.equal(attackPhase(hero), "windup");
    assert.deepEqual(health(), [4, 4, 4]);
    step(11);
    assert.equal(attackPhase(hero), "active");
    assert.deepEqual(health(), [2, 2, 4]);
    step(5);
    assert.equal(attackPhase(hero), "recovery");
    assert.deepEqual(health(), [2, 2, 4]);
    assert.ok(targets[0].x > targets[0].position[0]);
    step(12);
    press("KeyF");
    step(18);
    assert.deepEqual(health(), [0, 0, 4]);
    press("KeyR");
    assert.deepEqual(health(), [4, 4, 4]);
});
test("Weißblech verstärkt den Treffer, Stahl allein nur das Tempo", async (t) => {
    for (const key of ["Digit1", "ShiftLeft"]) {
        const { game, step, press } = await setupGame(t, { objects: [{ type: "training", x: 6, y: 9 }] });
        press(key);
        step();
        press("KeyF");
        step(17);
        assert.equal(trainingTargets(game.currentLevel)[0].lastDamage, key === "Digit1" ? 3 : 2);
    }
});
test("Der gezeichnete Bogen gilt in beiden Blickrichtungen einschließlich der Endpunkte", async (t) => {
    const { hero, press } = await setupGame(t);
    press("KeyF");
    hero.attackTime = hero.attackDuration / 2;
    for (const right of [true, false]) {
        hero.looksRight = right;
        const a = meleeArc(hero);
        for (const angle of [a.start, a.end]) {
            assert.ok(touchesArc(a, { x: a.x + a.radius * Math.cos(angle), y: a.y + a.radius * Math.sin(angle) }));
        }
        assert.equal(touchesArc(a, { x: a.x - a.direction * a.radius, y: a.y }), false);
        assert.equal(touchesArc(a, { x: a.x + a.direction * (a.radius + COMBAT.radius + 5), y: a.y }), false);
    }
});

test("Ein Ziel nur in Vorbereitung oder Erholung bleibt unversehrt", async (t) => {
    const { game, hero, press, step } = await setupGame(t, { objects: [{ type: "training", x: 6, y: 9 }] });
    const [target] = trainingTargets(game.currentLevel);
    press("KeyF");
    step(6);
    const start = hero.globalPos[0];
    hero.globalPos[0] = start - 90;
    step(13);
    hero.globalPos[0] = start;
    step(13);
    assert.equal(target.health, COMBAT.health);
    assert.equal(target.flash, 0);
    assert.equal(attackPhase(hero), "idle");
});

test("Der Standfuß bleibt fest, der Rückstoß klingt in der Simulation ab", async (t) => {
    const { game, press, step } = await setupGame(t, { objects: [{ type: "training", x: 6, y: 9 }] });
    const [target] = trainingTargets(game.currentLevel);
    const origin = [...target.position];
    press("KeyF");
    step(12);
    assert.ok(target.x > origin[0]);
    assert.ok(target.flash > 0);
    step(120);
    assert.deepEqual(target.position, origin);
    assert.ok(Math.abs(target.x - origin[0]) < 0.01);
    assert.equal(target.flash, 0);
});
