import { drawPlayer } from "./SpriteRenderer.js";
import { drawGuard } from "./EnemyRenderer.js";
import { levelGuards, levelGoals } from "../world/LevelAccess.js";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "../../shared/config/config.js";
import { drawProjectiles } from "./CoinRenderer.js";

import { drawLevelObjects, drawLevelTiles } from "./TileRenderer.js";
import { drawMetalLinks } from "./MetalRenderer.js";

import { drawParallax } from "./Parallax.js";

export function renderCurrentState(game) {
    if (game.state === "title") return;
    renderGame(game);
    game.updateHud?.();
}

function renderGame(game) {
    const { context } = game;
    context.clearRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    drawParallax(context, game.layers, game.camera.x, game.camera.y);
    drawLevelTiles(context, game.tiles, game.currentLevel, game.camera.x, game.camera.y);
    drawLevelObjects(context, game.tiles, game.currentLevel, game.camera.x, game.camera.y);
    drawGoals(context, game);
    for (const guard of levelGuards(game.currentLevel)) drawGuard(context, guard, game.camera);
    drawMetalLinks(context, game);
    drawProjectiles(context, game);
    drawPlayer(game.hero, context, game.heroSprites);
    game.feedback?.draw(context);
}

function drawGoals(context, game) {
    for (const goal of levelGoals(game.currentLevel)) {
        const x = goal.position[0] - game.camera.x;
        const y = goal.position[1] - game.camera.y;
        context.save();
        context.strokeStyle = "#f7e36d";
        context.lineWidth = 3;
        context.shadowColor = "#f7e36d";
        context.shadowBlur = 12;
        context.strokeRect(x - 17, y - 17, 34, 34);
        context.restore();
    }
}
