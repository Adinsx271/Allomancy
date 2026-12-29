import { TILE_SIZE } from "../gameConfig.js";
import { levelWidth, levelGuards, hasSolidTerrain } from "../levelAccess.js";
import { moveSpriteWithTileCollisions } from "../level.js";
import { decideGuard } from "./guardAI.js";

export function updateGuards(game, dt) {
    const level = game.currentLevel;
    for (const g of levelGuards(level)) {
        if (!g.health) continue;
        const speed = decideGuard(g, game.hero, level, dt);
        const dx = (speed + g.recoil) * dt;
        g.recoil *= Math.exp(-12 * dt);
        const edge = g.x + dx + (Math.sign(dx) * g.size[0]) / 2;
        const row = Math.floor(g.globalPos[1] / TILE_SIZE);
        const column = Math.floor(edge / TILE_SIZE);
        const ground = column >= 0 && column < levelWidth(level) && hasSolidTerrain(level, column, row);
        const before = g.x;
        const collision = moveSpriteWithTileCollisions(g, ground ? dx : 0, 0, level);
        g.vx = (g.x - before) / dt;
        if (!ground || collision.left || collision.right) {
            g.recoil = 0;
            if (g.state === "patrol" && dx * g.direction > 0) g.direction *= -1;
        }
    }
}
