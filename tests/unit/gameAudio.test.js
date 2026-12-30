import test from "node:test";
import assert from "node:assert/strict";
import { setGameState } from "../../src/core/GameState.js";
import { bindGameAudio } from "../../src/audio/AudioManager.js";

test("Zustandswechsel funktionieren ohne Browser und Audio", () => {
    const game = {};
    for (const state of ["title", "playing", "paused", "playing", "gameOver", "playing", "complete"]) {
        setGameState(game, state);
        assert.equal(game.state, state);
    }
});

test("Audio startet erst nach erfolgreicher Geste und folgt den Zustandswechseln", async (t) => {
    const events = new EventTarget();
    const game = { canvas: new EventTarget(), state: "title" };
    const audio = { play: t.mock.fn(async () => {}), pause: t.mock.fn() };
    audio.play.mock.mockImplementationOnce(async () => {
        throw new Error("blockiert");
    });
    bindGameAudio(game, audio, events);
    events.dispatchEvent(new Event("keydown"));
    setGameState(game, "playing");
    assert.equal(audio.play.mock.callCount(), 0);
    events.dispatchEvent(new Event("keydown"));
    await Promise.resolve();
    game.canvas.dispatchEvent(new Event("pointerdown"));
    await Promise.resolve();
    events.dispatchEvent(new Event("keydown"));
    assert.equal(audio.play.mock.callCount(), 2);
    for (const state of ["paused", "gameOver", "complete", "title"]) {
        setGameState(game, state);
        setGameState(game, "playing");
    }
    assert.equal(audio.pause.mock.callCount(), 4);
    assert.equal(audio.play.mock.callCount(), 6);
});
