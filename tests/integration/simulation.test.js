import test from "node:test";
import assert from "node:assert/strict";
import { setupGame } from "../fixtures/gameFixture.js";
import { getLevelMetadata } from "../../src/world/World.js";

test("Referenz 575411a: Laufen, Gewicht speichern und durch die Gefahr schlittern", async (t) => {
    const { game, hero, step, press } = await setupGame(t, {
        objects: [
            { type: "switch", x: 6, y: 9, targetDoor: "door" },
            { type: "door", id: "door", x: 9, y: 9 },
            { type: "hazard", x: 7, y: 9, damage: 10 },
        ],
    });
    const [button, door] = getLevelMetadata(game.currentLevel).objects;
    function run(key, frames) {
        press(key);
        step(frames);
        return [...hero.globalPos, ...hero.vel, hero.health, hero.metalArts.ironReserve, button.active, door.open];
    }
    assert.deepEqual(run("KeyD", 12), [163.5, 320, 180, 0, 100, 50, false, false]);
    assert.deepEqual(run("KeyE", 8), [191.25, 320, 210, 0, 100, 52.666666666666686, true, true]);
    assert.deepEqual(run("KeyS", 10), [
        222.04861111111111,
        320,
        164.16666666666657,
        0,
        90.13333333333333,
        56.00000000000004,
        true,
        true,
    ]);
});
