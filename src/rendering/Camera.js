import { levelHeight, levelWidth } from "../world/LevelAccess.js";
import { SCREEN_HEIGHT, SCREEN_WIDTH, TILE_SIZE } from "../../shared/config/config.js";
export function updateCamera(game, deltaTime) {
    const width = levelWidth(game.currentLevel) * TILE_SIZE;
    const height = levelHeight(game.currentLevel) * TILE_SIZE;
    const lookAhead = Math.max(-90, Math.min(90, game.hero.vel[0] * 0.3));
    const desiredX = game.hero.globalPos[0] - SCREEN_WIDTH * 0.43 + lookAhead;
    const desiredY = game.hero.globalPos[1] - SCREEN_HEIGHT * 0.78;
    const targetX = Math.max(0, Math.min(desiredX, width - SCREEN_WIDTH));
    const targetY = Math.max(0, Math.min(desiredY, height - SCREEN_HEIGHT));
    const smoothing = 1 - Math.exp(-7 * deltaTime);
    game.camera.x += (targetX - game.camera.x) * smoothing;
    game.camera.y += (targetY - game.camera.y) * smoothing;
}
