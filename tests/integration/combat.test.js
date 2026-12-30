import test from "node:test";
import assert from "node:assert/strict";
import { setupGame } from "../fixtures/gameFixture.js";

test("Der Nahkampf endet vor der gemeinsamen Angriffssperre", async (t) => {
    const { hero, game, press, step } = await setupGame(t);
    const coins = game.coinInventory;
    press("KeyF");
    assert.equal(hero.attackDuration, 0.42);
    assert.equal(hero.attackCooldown, 0.5);
    step(27);
    assert.equal(hero.attackType, null);
    assert.ok(hero.attackCooldown > 0);
    press("Space");
    assert.equal(game.coinInventory, coins);
    assert.equal(game.projectiles.length, 0);
    step(4);
    press("Space");
    assert.equal(hero.attackDuration, 0.28);
    assert.equal(hero.attackCooldown, 0.4);
    assert.equal(game.coinInventory, coins - 1);
    press("KeyF");
    assert.equal(hero.attackType, "ranged");
});

test("Leerer Münzvorrat blockiert keinen Nahkampf und Neustart löscht laufende Angriffe", async (t) => {
    const { game, press } = await setupGame(t);
    game.coinInventory = 0;
    press("Space");
    assert.equal(game.hero.attackCooldown, 0);
    assert.equal(game.projectiles.length, 0);
    press("KeyF");
    assert.equal(game.hero.attackType, "melee");
    press("KeyR");
    assert.equal(game.hero.attackType, null);
    assert.equal(game.hero.attackTime, 0);
    assert.equal(game.hero.attackCooldown, 0);
});

test("Beim Klettern werden weder Angriff noch Münzverbrauch ausgelöst", async (t) => {
    const { game, hero, press } = await setupGame(t);
    const coins = game.coinInventory;
    hero.ledgeClimb = { elapsed: 0 };
    press("Space");
    press("KeyF");
    assert.equal(hero.attackType, null);
    assert.equal(hero.attackCooldown, 0);
    assert.equal(game.coinInventory, coins);
    assert.equal(game.projectiles.length, 0);
});

for (const [key, duration, cooldown] of [
    ["KeyF", 0.42, 0.5],
    ["Space", 0.28, 0.4],
]) {
    test(`${key}: Stahl und Weißblech bestimmen die Zeiten beim Angriffsbeginn`, async (t) => {
        const { hero, press, step } = await setupGame(t);
        press("ShiftLeft");
        press("Digit1");
        step();
        press(key);
        const factor = 1.75 * 1.22;
        assert.equal(hero.attackDuration, duration / factor);
        assert.equal(hero.attackCooldown, cooldown / factor);
        press("ShiftLeft");
        press("Digit1");
        step();
        assert.equal(hero.attackDuration, duration / factor);
        assert.equal(hero.attackCooldown, cooldown / factor - 1 / 60);
    });
}
