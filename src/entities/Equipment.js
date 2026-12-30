import { moveSpriteWithTileCollisions } from "../physics/TileCollision.js";

import { levelHeight } from "../world/LevelAccess.js";
import { TILE_SIZE } from "../../shared/config/config.js";
import { clearSight } from "../ai/EnemyAI.js";

export function equipmentTargets(guards) {
    const targets = [];

    for (const g of guards) {
        if (!g.armor && !g.weapon) continue;
        const carriedMass = g.stats.bodyMass + (g.stats.armorMass ?? 0) + (g.weapon?.held ? g.stats.weaponMass : 0);
        if (g.health && g.armor)
            targets.push({ type: "armor", carriedMass, item: g.armor, position: [g.x, g.y], guard: g });
        const w = g.weapon;
        if (w && !w.lost && (!w.held || g.health))
            targets.push({
                type: "weapon",
                carriedMass,
                item: w,
                position: w.held ? [g.x + 9 * g.direction, g.y - 4] : [w.globalPos[0], w.globalPos[1] - 5],
                guard: g,
            });
    }
    return targets;
}

// Kraft in Simulationseinheiten. Beim Lösen wechselt nur der Träger des Impulses.
export function applyEquipmentForce(target, fx, fy, time) {
    const { guard: g, item, position } = target;
    if (item === g.weapon) {
        if (item.held && Math.hypot(fx, fy) >= g.stats.grip) {
            item.held = false;
            if (g.state === "windup") g.unarmedSwing = true;
            item.globalPos = [position[0], position[1] + 5];
            item.vx = g.vx;
            item.vy = g.vy;
        }
        if (!item.held) {
            item.forced = true;
            item.vx += (fx * time) / g.stats.weaponMass;
            item.vy += (fy * time) / g.stats.weaponMass;
            return;
        }
    }
    const mass = target.carriedMass;
    g.metalVelocity += (fx * time) / mass;
    g.vy += (fy * time) / mass;
}

export function updateWeapon(g, game, dt) {
    const w = g.weapon;
    if (!w || w.held || w.lost) return;
    const level = game.currentLevel;
    w.vy += game.gravity * dt;
    const speed = Math.hypot(w.vx, w.vy);
    if (speed > 850) {
        w.vx *= 850 / speed;
        w.vy *= 850 / speed;
    }
    const hit = moveSpriteWithTileCollisions(w, w.vx * dt, w.vy * dt, level);
    if (hit.left || hit.right) w.vx = 0;
    if (hit.top || hit.bottom) w.vy = 0;
    w.available = hit.bottom && !w.forced;
    if (hit.bottom) w.vx *= Math.exp(-10 * dt);
    const [x, y] = w.globalPos;
    if (y > levelHeight(level) * TILE_SIZE + 160) w.lost = true;
    if (
        !w.lost &&
        !w.forced &&
        g.health &&
        Math.hypot(x - g.x, y - 5 - g.y) <= g.stats.pickupRange &&
        clearSight(level, g.x, g.y, x, y - 5)
    ) {
        w.held = true;
        w.vx = w.vy = 0;
    }
    w.forced = false;
}
