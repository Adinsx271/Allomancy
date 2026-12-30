import test from "node:test";
import assert from "node:assert/strict";
import { TILE_SIZE as tile } from "../../shared/config/config.js";
import { setupGame } from "../fixtures/gameFixture.js";

test("Am Boden beschleunigt die Figur bis zum Lauflimit und bremst ohne Gegenbewegung", async (t) => {
    const { hero, game, press, step } = await setupGame(t);
    press("KeyD");
    step(25);
    assert.equal(hero.vel[0], hero.maxRunningSpeed);
    game.input.onKeyUp({ code: "KeyD" });
    step(25);
    assert.equal(hero.vel[0], 0);
    assert.ok(hero.globalPos[0] > hero.spawnPos[0]);
});

test("Im Sprung ändern Gegensteuern, Ducken und erneutes Springen den Impuls nicht", async (t) => {
    const { hero, game, press, step } = await setupGame(t);
    press("KeyD");
    step(4);
    press("KeyW");
    step();
    assert.ok(hero.vel[1] < 0);
    assert.equal(hero.isGrounded, false);
    const [vx, vy] = hero.vel;
    assert.ok(vx > 0);
    for (const code of ["KeyD", "KeyW"]) game.input.onKeyUp({ code });
    for (const code of ["KeyA", "KeyW", "KeyS"]) press(code);
    step(5);
    assert.equal(hero.vel[0], vx);
    assert.ok(hero.vel[1] > vy);
    assert.equal(hero.isCrouching, false);
    step(45);
    assert.equal(hero.isGrounded, true);
    assert.equal(hero.globalPos[1], hero.spawnPos[1]);
    assert.ok(hero.vel[0] < vx);
});

for (const direction of [-1, 1]) {
    test(`Levelgrenze stoppt schnelle Bewegung nach ${direction < 0 ? "links" : "rechts"}`, async (t) => {
        const { hero, step } = await setupGame(t);
        hero.vel[0] = direction * 3000;
        step(9);
        assert.equal(hero.globalPos[0], direction < 0 ? hero.size[0] / 2 : 16 * tile - hero.size[0] / 2);
        assert.equal(hero.vel[0], 0);
    });
}

test("Eine einzelne Wand wird auch bei mehreren Tiles pro Schritt nicht durchquert", async (t) => {
    const { hero, step } = await setupGame(t, { areas: [{ type: "solid", x: 6, y: 7, width: 1, height: 3 }] });
    hero.vel[0] = 6000;
    step();
    assert.equal(hero.globalPos[0], 6 * tile - hero.size[0] / 2);
    assert.equal(hero.vel[0], 0);
});

test("Ein Sprung endet an der Deckenunterseite und die Figur landet wieder", async (t) => {
    const { hero, step, press } = await setupGame(t, { areas: [{ type: "solid", x: 4, y: 6, width: 1, height: 1 }] });
    press("KeyW");
    for (let i = 0; i < 20; i++) {
        step();
        assert.ok(hero.globalPos[1] - hero.size[1] >= 7 * tile);
        if (hero.vel[1] === 0) break;
    }
    assert.equal(hero.globalPos[1] - hero.size[1], 7 * tile);
    assert.equal(hero.vel[1], 0);
    step(30);
    assert.equal(hero.isGrounded, true);
});

for (const blocked of [false, true]) {
    test(
        blocked ? "Zu wenig Kopffreiheit verhindert das Hochziehen" : "Die Figur zieht sich an einer freien Kante hoch",
        async (t) => {
            const areas = [{ type: "solid", x: 6, y: 7, width: 1, height: 3 }];
            if (blocked) areas.push({ type: "solid", x: 6, y: 5, width: 1, height: 1 });
            const { hero, step } = await setupGame(t, { areas });
            hero.globalPos = [6 * tile - hero.size[0] / 2 - 1, 7 * tile + hero.size[1] + 4];
            hero.vel = [120, -90];
            step();
            assert.equal(Boolean(hero.ledgeClimb), !blocked);
            if (!blocked) {
                step(32);
                assert.equal(hero.ledgeClimb, null);
                assert.equal(hero.globalPos[1], 7 * tile);
                assert.equal(hero.isGrounded, true);
            }
        },
    );
}
