import { FIXED_TIME_STEP } from "../../shared/config/config.js";
import { createGameSession } from "../../src/core/GameSession.js";
import { updateGame } from "../../src/core/Game.js";
import { startGame } from "../../src/world/LevelManager.js";

import { InputController } from "../../src/input/InputManager.js";

// Nur die Browserumgebung ersetzen. Levelaufbau, Eingaben und Simulation laufen wie im Spiel.
export async function setupGame(t, { areas = [], objects = [], nextLevel = false } = {}) {
    const level = {
        width: 16,
        height: 12,
        spawn: [4.5, 10],
        areas: [{ type: "solid", x: 0, y: 10, width: 16, height: 2 }, ...areas],
        objects,
    };
    const files = {
        "levels/manifest.json": { startLevel: "test.json", levels: ["test.json"] },
        "levels/test.json": level,
    };
    if (nextLevel) {
        files["levels/manifest.json"].levels.push("next.json");
        files["levels/next.json"] = { ...level, spawn: [8.5, 10], objects: [{ type: "goal", x: 14, y: 9 }] };
    }
    const game = await createGameSession({ readJson: async (path) => files[path] });
    game.canvas = new EventTarget();
    const events = new EventTarget();
    game.input = new InputController(game, events);
    startGame(game);
    function step(count = 1) {
        for (let i = 0; i < count; i++) updateGame(game, FIXED_TIME_STEP);
    }
    function press(code) {
        game.input.onKeyDown({ code, preventDefault() {} });
    }
    return { game, hero: game.hero, step, press, events };
}
