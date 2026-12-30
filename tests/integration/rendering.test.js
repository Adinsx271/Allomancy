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
    assert.deepEqual(
        calls.filter(([key]) => key === "drawImage"),
        [["drawImage", "title", 0, 0, 816, 480]],
    );
    assert.ok(calls.some(([, text]) => text === "ENTER zum Starten"));
});

test("Szene, HUD und Einblendungen behalten Reihenfolge und Spielzustand", async (t) => {
    const { game, calls } = await scene(t);
    game.camera.x = 42;
    game.points = 17;
    for (const [state, label] of [
        ["playing", null],
        ["paused", "Pause"],
        ["gameOver", "Gefallen"],
        ["complete", "Demo abgeschlossen"],
    ]) {
        game.state = state;
        calls.length = 0;
        const before = structuredClone({ hero: game.hero, camera: game.camera, points: game.points, state });
        renderCurrentState(game);
        const text = calls.filter(([key]) => key === "fillText").map(([, value]) => value);
        assert.equal(text[0], "LEVEL 1/1 · 17 PTS");
        assert.equal(text.at(-2), label ?? "C/Shift Tempo umschalten · 1 Weißblech umschalten");
        assert.ok(calls.findLastIndex(([key]) => key === "drawImage") < calls.findIndex(([key]) => key === "fillText"));
        assert.deepEqual(
            structuredClone({ hero: game.hero, camera: game.camera, points: game.points, state: game.state }),
            before,
        );
    }
});
