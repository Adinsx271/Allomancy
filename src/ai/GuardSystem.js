import { updateWeapon } from "../entities/Equipment.js";
import { GAMEPLAY, TILE_SIZE } from "../../shared/config/config.js";
import { levelHeight, levelGuards, isSolidTile } from "../world/LevelAccess.js";
import { isSpriteGrounded, moveSpriteWithTileCollisions } from "../physics/TileCollision.js";

import { decideGuard } from "./EnemyAI.js";

export function updateGuards(game, dt) {
    const level = game.currentLevel;
    for (const g of levelGuards(level)) {
        updateWeapon(g, game, dt);
        if (!g.health) continue;
        const desired = decideGuard(g, game.hero, level, dt);
        g.vy = Math.min(850, Math.max(-850, g.vy + (game.gravity ?? GAMEPLAY.gravity) * dt));
        const walking = g.vy >= 0 && isSpriteGrounded(g, level);
        const speed = walking ? desired : 0;
        g.metalVelocity = Math.max(-850, Math.min(850, g.metalVelocity));
        const dx = (speed + g.recoil + g.metalVelocity) * dt;
        g.metalVelocity *= Math.exp(-3 * dt);
        g.recoil *= Math.exp(-12 * dt);
        const edge = g.x + dx + (Math.sign(dx) * g.size[0]) / 2;
        const row = Math.floor(g.globalPos[1] / TILE_SIZE);
        const column = Math.floor(edge / TILE_SIZE);
        const ground = !walking || isSolidTile(level, column, row);
        const before = g.x;
        const collision = moveSpriteWithTileCollisions(g, ground ? dx : 0, g.vy * dt, level);
        if (collision.top || collision.bottom) g.vy = 0;
        if (g.globalPos[1] > levelHeight(level) * TILE_SIZE + 160) {
            g.health = 0;
            g.state = "dead";
        }
        g.vx = (g.x - before) / dt;
        if (!ground || collision.left || collision.right) {
            g.metalVelocity = 0;
            g.recoil = 0;
            if (g.state === "patrol" && dx * g.direction > 0) g.direction *= -1;
        }
    }
}
