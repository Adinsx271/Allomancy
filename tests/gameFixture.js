import { FIXED_TIME_STEP, GAMEPLAY } from "../gameConfig.js";
import { setGame, setLevels, setCurrentLevel } from "../gameRuntime.js";
import { startGame, updateGame } from "../gameStates.js";
import { InputController } from "../inputs.js";
import { loadLevels } from "../level.js";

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
    t.mock.method(globalThis, "fetch", async (path) => Response.json(files[path]));
    setLevels(await loadLevels());
    const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
    globalThis.window = new EventTarget();
    t.after(() => {
        if (previous) Object.defineProperty(globalThis, "window", previous);
        else delete globalThis.window;
        setGame(null);
        setCurrentLevel(null);
        setLevels([]);
    });
    const game = {
        ...GAMEPLAY,
        input: new InputController(new EventTarget()),
        startLevelIndex: 0,
        camera: { x: 0, y: 0 },
        audio: { pause() {} },
    };
    setGame(game);
    startGame(game);
    function step(count = 1) {
        for (let i = 0; i < count; i++) updateGame(game, FIXED_TIME_STEP);
    }
    function press(code) {
        game.input.onKeyDown({ code, preventDefault() {} });
    }
    return { game, hero: game.hero, step, press };
}
