"use strict";

import { connectPad } from "./input/Gamepad.js";
import { createFeedback } from "./rendering/Effects.js";
import { setupSettings } from "./ui/SettingsMenu.js";
import { openTutorial } from "./persistence/SaveGame.js";
import { FIXED_TIME_STEP, MAX_FRAME_TIME, SCREEN_HEIGHT, SCREEN_WIDTH } from "../shared/config/config.js";
import { renderCurrentState } from "./rendering/Renderer.js";
import { updateGame } from "./core/Game.js";
import { game, setGame } from "./core/GameState.js";
import { createGameSession } from "./core/GameSession.js";
import { bindGameAudio } from "./audio/AudioManager.js";
import { InputController } from "./input/InputManager.js";

const AUTO_START = window.location.hash === "#play";

const canvas = document.getElementById("main_screen");
const context = canvas.getContext("2d");
const tiles = document.getElementById("tiles");
const titleScreen = document.getElementById("title-screen");
const layers = [
    document.getElementById("parallax-mountain-bg"),
    document.getElementById("parallax-mountain-montain-far"),
    document.getElementById("parallax-mountain-mountains"),
    document.getElementById("parallax-mountain-trees"),
    document.getElementById("parallax-mountain-foreground-trees"),
];
const heroSprites = {};
for (const state of ["idle", "run", "jump", "attack", "crouch", "hurt"]) {
    for (const direction of ["left", "right"]) {
        heroSprites[`${state}-${direction}`] = document.getElementById(`hero-${state}-${direction}`);
    }
}
for (const direction of ["left", "right"]) {
    heroSprites[`coinThrow-${direction}`] = document.getElementById(`hero-coin-throw-${direction}`);
}

const audioElement = document.getElementById("theAudio");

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

let previousTime = performance.now();
let accumulatedTime = 0;
function animationLoop(currentTime) {
    game.pollPad();
    const frameTime = Math.min((currentTime - previousTime) / 1000, MAX_FRAME_TIME);
    previousTime = currentTime;
    accumulatedTime += frameTime;
    while (accumulatedTime >= FIXED_TIME_STEP) {
        if (game.state === "playing") updateGame(game, FIXED_TIME_STEP);
        accumulatedTime -= FIXED_TIME_STEP;
    }
    renderCurrentState(game);
    requestAnimationFrame(animationLoop);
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
