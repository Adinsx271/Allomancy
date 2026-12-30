import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_TIME_STEP, HERO_SIZE, TILE_SIZE } from "../../shared/config/config.js";
import { setupGame } from "../fixtures/gameFixture.js";

test("Ducken hält die Füße am Boden, halbiert das Lauftempo und sperrt den Sprung", async (t) => {
    const { hero, game, press, step } = await setupGame(t);
    press("KeyS");
    press("KeyD");
    press("KeyW");
    step(16);
    assert.equal(hero.isCrouching, true);
    assert.deepEqual(hero.size, [HERO_SIZE[0], Math.round(HERO_SIZE[1] * 0.6)]);
    assert.equal(hero.globalPos[1], hero.spawnPos[1]);
    assert.equal(hero.vel[0], hero.maxRunningSpeed / 2);
    assert.equal(hero.isGrounded, true);
    game.input.onKeyUp({ code: "KeyS" });
    step();
    assert.deepEqual(hero.size, HERO_SIZE);
    assert.equal(hero.vel[1], 0);
    game.input.onKeyUp({ code: "KeyW" });
    press("KeyW");
    step();
    assert.ok(hero.vel[1] < 0);
});

for (const key of ["KeyA", "KeyD"]) {
    test(`Schlittern mit ${key} erhält den Schwung und geht in Ducktempo über`, async (t) => {
        const { hero, press, step } = await setupGame(t);
        press(key);
        step(15);
        const initial = hero.vel[0];
        press("KeyS");
        step();
        assert.equal(Math.sign(hero.vel[0]), Math.sign(initial));
        const loss = Math.abs(initial) - Math.abs(hero.vel[0]);
        assert.ok(loss > 0 && loss < hero.groundDeceleration * FIXED_TIME_STEP);
        assert.ok(Math.abs(hero.vel[0]) > hero.maxRunningSpeed / 2);
        step(24);
        assert.equal(hero.vel[0], initial / 2);
    });
}

test("Schlittern ohne Lauftaste kommt ohne Richtungswechsel zum Stillstand", async (t) => {
    const { hero, press, step } = await setupGame(t);
    hero.vel[0] = hero.maxRunningSpeed;
    press("KeyS");
    step();
    assert.ok(hero.vel[0] > hero.maxRunningSpeed / 2);
    step(40);
    assert.equal(hero.vel[0], 0);
});

test("Eine Wand stoppt auch eine rutschende Figur", async (t) => {
    const { hero, press, step } = await setupGame(t, { areas: [{ type: "solid", x: 6, y: 8, width: 1, height: 2 }] });
    hero.vel[0] = hero.maxRunningSpeed;
    press("KeyS");
    step(18);
    assert.equal(hero.globalPos[0], 6 * TILE_SIZE - hero.size[0] / 2);
    assert.equal(hero.vel[0], 0);
});

test("Unter einem Überhang bleibt die Figur klein, bis der Kopf frei ist", async (t) => {
    const { hero, game, press, step } = await setupGame(t, {
        areas: [{ type: "solid", x: 4, y: 7, width: 1, height: 1 }],
    });
    press("KeyS");
    step();
    // Eine aufwärts gerichtete Kraft bringt die Figur unter die Decke.
    hero.vel[1] = -500;
    step(4);
    game.input.onKeyUp({ code: "KeyS" });
    step();
    assert.equal(hero.isCrouching, true);
    assert.ok(hero.globalPos[1] - hero.size[1] >= 8 * TILE_SIZE);
    step(30);
    assert.deepEqual(hero.size, HERO_SIZE);
    assert.equal(hero.isGrounded, true);
});

test("Beim Verlassen des Bodens wirkt keine Gleitreibung in der Luft", async (t) => {
    const { hero, press, step } = await setupGame(t);
    hero.vel[0] = hero.maxRunningSpeed;
    press("KeyS");
    step();
    const vx = hero.vel[0];
    hero.globalPos[1] -= TILE_SIZE;
    press("KeyA");
    step(3);
    assert.equal(hero.isGrounded, false);
    assert.equal(hero.isCrouching, false);
    assert.equal(hero.vel[0], vx);
});

test("Bei gleichem Abstand und Winkel bleibt die Metallkraft beim Ducken gleich", async (t) => {
    const { hero, press, step, game } = await setupGame(t);
    const impulse = () => {
        hero.vel = [0, 0];
        const target = [hero.globalPos[0] + 80, hero.globalPos[1] - hero.size[1] / 2 - 60];
        assert.equal(hero.applyMetalForce(target, "pull", FIXED_TIME_STEP, game.metalRange), true);
        return [...hero.vel];
    };
    const standing = impulse();
    hero.vel = [0, 0];
    press("KeyS");
    step();
    assert.equal(hero.isCrouching, true);
    assert.deepEqual(impulse(), standing);
});
