import { FIXED_TIME_STEP, MAX_FRAME_TIME } from "../../shared/config/config.js";
import { renderCurrentState } from "../rendering/Renderer.js";
import { updateGame } from "./Game.js";
import { game } from "./GameState.js";
let previousTime = performance.now();
let accumulatedTime = 0;
export function animationLoop(currentTime) {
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
