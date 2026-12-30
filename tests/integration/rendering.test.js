import test from "node:test";
import assert from "node:assert/strict";
import { renderCurrentState } from "../../src/rendering/Renderer.js";

import { setupGame } from "../fixtures/gameFixture.js";

async function scene(t) {
    const { game } = await setupGame(t);
    const calls = [];
    const context = new Proxy({}, { get: (target, key) => target[key] ?? ((...args) => calls.push([key, ...args])) });
    Object.assign(game, {
        context,
        layers: ["sky"],
        titleScreen: "title",
        tiles: "tiles",
        heroSprites: { "idle-right": { height: 80 } },
    });
    return { game, calls };
}

test("Der Titel zeichnet keine Spielszene", async (t) => {
    const { game, calls } = await scene(t);
    game.state = "title";
    renderCurrentState(game);
    assert.deepEqual(calls, []);
});

test("Szene, HUD und Einblendungen behalten Reihenfolge und Spielzustand", async (t) => {
    const { game, calls } = await scene(t);
    game.camera.x = 42;
    game.points = 17;
    game.updateHud = () => calls.push(["hud", game.state, game.points]);
    for (const state of ["playing", "paused", "gameOver", "complete"]) {
        game.state = state;
        calls.length = 0;
        const before = structuredClone({ hero: game.hero, camera: game.camera, points: game.points, state });
        renderCurrentState(game);
        assert.ok(calls.some(([key]) => key === "drawImage"));
        assert.deepEqual(calls.at(-1), ["hud", state, 17]);
        assert.ok(!calls.some(([key]) => key === "fillText"));
        assert.deepEqual(
            structuredClone({ hero: game.hero, camera: game.camera, points: game.points, state: game.state }),
            before,
        );
    }
});
