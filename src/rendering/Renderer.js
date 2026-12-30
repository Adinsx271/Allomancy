import { keyText } from "../ui/SettingsMenu.js";
import { drawGuard } from "./EnemyRenderer.js";
import { levelGuards, levelGoals } from "../world/LevelAccess.js";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "../../shared/config/config.js";
import { drawProjectiles } from "../entities/Coin.js";
import { drawLevelObjects, drawLevelTiles } from "../world/World.js";
import { drawMetalLinks } from "../abilities/MetalPushPull.js";
import { drawHud, renderMessageOverlay, renderTitleScreen } from "../ui/HUD.js";

export function renderCurrentState(game) {
    if (game.state === "title") {
        renderTitleScreen(game);
        return;
    }
    renderGame(game);
    if (game.state === "paused")
        renderMessageOverlay(game.context, "Pause", keyText(game, "Esc: fortsetzen · R: Neustart"));
    if (game.state === "gameOver") renderMessageOverlay(game.context, "Gefallen", keyText(game, "R: erneut versuchen"));
    if (game.state === "complete")
        game.progress
            ? renderMessageOverlay(
                  game.context,
                  "Tutorial abgeschlossen",
                  game.progress.warning || keyText(game, "R · Tutorial neu starten"),
              )
            : renderMessageOverlay(
                  game.context,
                  "Demo abgeschlossen",
                  keyText(game, `${game.points} Punkte · R: erneut spielen`),
              );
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
    game.hero.draw(context, game.heroSprites);
    game.feedback?.draw(context);
    drawHud(context, game);
}

function drawParallax(context, layers, cameraX, cameraY) {
    context.drawImage(layers[0], 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    for (let index = 1; index < layers.length; index++) {
        const parallaxX = -((cameraX * (0.015 * Math.pow(2, index))) % SCREEN_WIDTH);
        const parallaxY = -cameraY * (0.015 * index);
        context.drawImage(layers[index], parallaxX, parallaxY, SCREEN_WIDTH, SCREEN_HEIGHT);
        context.drawImage(layers[index], parallaxX + SCREEN_WIDTH, parallaxY, SCREEN_WIDTH, SCREEN_HEIGHT);
    }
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
