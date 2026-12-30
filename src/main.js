import { connectPad } from "./input/Gamepad.js";
import { createFeedback } from "./rendering/Effects.js";
import { setupSettings } from "./ui/SettingsMenu.js";
import { openTutorial } from "./persistence/SaveGame.js";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "../shared/config/config.js";
import { setGame } from "./core/GameState.js";
import { createGameSession } from "./core/GameSession.js";
import { bindGameAudio } from "./audio/AudioManager.js";
import { InputController } from "./input/InputManager.js";
import { animationLoop } from "./core/GameLoop.js";
import { canvas, context, tiles, titleScreen, layers, heroSprites, audioElement } from "./core/AssetLoader.js";

("use strict");

const AUTO_START = window.location.hash === "#play";

async function initializeGame() {
    const test = new URLSearchParams(window.location.search).get("test");
    const tutorial = test === null && new URLSearchParams(window.location.search).get("campaign") === "tutorial";
    const preview = test === "editor" ? window.frameElement?.playtest : null;
    if (test === "editor" && !preview) throw new Error("Bitte den Spieltest im Editor starten.");
    const session = await createGameSession({
        readJson: preview
            ? (path) =>
                  path === "levels/manifest.json" ? preview.manifest : preview.files.get(path.slice("levels/".length))
            : undefined,
        directory: tutorial
            ? "levels/tutorial"
            : test === "checkpoints"
              ? "levels/test/checkpoints"
              : test === "gear"
                ? "levels/test/gear"
                : test === "guards"
                  ? "levels/test/guards"
                  : test === "combat"
                    ? "levels/test/combat"
                    : test === "objects"
                      ? "levels/test/objects"
                      : "levels",
        autoStart: AUTO_START && !tutorial,
    });
    Object.assign(session, { canvas, context, tiles, titleScreen, layers, heroSprites });
    // Audio prüft wie bisher den Zustand vor der Eingabeverarbeitung.
    bindGameAudio(session, audioElement);
    session.input = new InputController(session);
    if (tutorial) {
        session.progress = await openTutorial(session);
        session.progress.restart = () =>
            !session.progress.record ||
            session.progress.readOnly ||
            (window.confirm("Tutorial neu starten und Spielstand löschen?") && session.progress.clear());
    }
    session.showTutorial = test === null && !tutorial;
    window.addEventListener("keydown", (event) => {
        if (session.state !== "title" || event.repeat) return;
        if (session.showTutorial && event.code === "KeyT") window.location.assign("?campaign=tutorial");
        if (
            tutorial &&
            !session.progress.readOnly &&
            event.code === "Delete" &&
            window.confirm("Tutorial-Spielstand löschen?")
        )
            session.progress.clear();
    });
    session.feedback = createFeedback(session);
    setupSettings(session, audioElement);
    session.pollPad = connectPad(session);
    setGame(session);
}

function renderLoadError(error) {
    context.clearRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    context.fillStyle = "#10131d";
    context.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    context.fillStyle = "#ff8b80";
    context.font = "bold 24px system-ui, sans-serif";
    context.fillText("Level konnten nicht geladen werden.", 40, 80);
    context.fillStyle = "white";
    context.font = "16px system-ui, sans-serif";
    context.fillText(error.message, 40, 116);
    console.error(error);
}

window.addEventListener("load", async () => {
    try {
        await initializeGame();
        requestAnimationFrame(animationLoop);
    } catch (error) {
        renderLoadError(error);
    }
});
