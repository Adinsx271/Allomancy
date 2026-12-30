import { GUARD, TILE_SIZE } from "../../shared/config/config.js";
import { hasSolidTerrain, isSolidTile } from "../world/LevelAccess.js";

// Rasterdurchlauf entlang der Sichtlinie. Auch geschlossene Türen blockieren.
export function clearSight(level, x, y, endX, endY) {
    const dx = endX - x,
        dy = endY - y;
    let col = Math.floor(x / TILE_SIZE),
        row = Math.floor(y / TILE_SIZE);
    const lastCol = Math.floor(endX / TILE_SIZE),
        lastRow = Math.floor(endY / TILE_SIZE);
    const sx = Math.sign(dx),
        sy = Math.sign(dy);
    while (col !== lastCol || row !== lastRow) {
        const tx = col === lastCol ? Infinity : ((col + (sx > 0 ? 1 : 0)) * TILE_SIZE - x) / dx;
        const ty = row === lastRow ? Infinity : ((row + (sy > 0 ? 1 : 0)) * TILE_SIZE - y) / dy;
        if (tx === ty && (isSolidTile(level, col + sx, row) || isSolidTile(level, col, row + sy))) return false;
        if (tx <= ty) col += sx;
        if (ty <= tx) row += sy;
        if (isSolidTile(level, col, row)) return false;
    }
    return true;
}

// Nur das gerade Bodenstück bis zur eigenen Waffe prüfen, inklusive Kopffreiheit.
function retrievalDirection(g, level) {
    const w = g.weapon;
    if (!w || w.held || w.lost || !w.available) return 0;
    const [x, feet] = w.globalPos;
    if (feet !== g.globalPos[1] || g.stats.pickupRange < Math.abs(feet - 5 - g.y)) return 0;
    const row = feet / TILE_SIZE;
    const first = Math.floor(Math.min(g.x, x) / TILE_SIZE);
    const last = Math.floor(Math.max(g.x, x) / TILE_SIZE);
    for (let col = first; col <= last; col++) {
        if (!hasSolidTerrain(level, col, row)) return 0;
        for (let r = Math.floor((feet - g.size[1]) / TILE_SIZE); r < row; r++) {
            if (isSolidTile(level, col, r)) return 0;
        }
    }
    return Math.sign(x - g.x);
}

// Die KI liefert eine gewünschte Laufgeschwindigkeit. Nur der Angriff am Ende
// der Vorbereitung darf Schaden auslösen.
export function decideGuard(g, hero, level, dt) {
    const dx = hero.globalPos[0] - g.x;
    const y = hero.globalPos[1] - hero.size[1] / 2;
    const distance = Math.hypot(dx, y - g.y);
    const tracking = g.state !== "patrol" && g.state !== "return";
    const sees =
        distance <= (tracking ? g.stats.pursuit : g.stats.sight) && clearSight(level, g.x, g.y, hero.globalPos[0], y);
    g.timer = Math.max(0, g.timer - dt);
    if (g.state === "windup") {
        if (g.timer > 1e-9) return 0;
        if (
            sees &&
            distance <= g.stats.reach &&
            dx * g.direction >= 0 &&
            hero.takeDamage(g.unarmedSwing || g.weapon?.held === false ? g.stats.unarmedDamage : g.stats.damage) > 0
        ) {
            hero.vel[0] += g.direction * GUARD.knockback;
        }
        g.state = "recovery";
        g.timer = g.stats.recovery;
        return 0;
    }
    if (g.state === "recovery" && g.timer > 1e-9) return 0;
    if (!sees || distance > g.stats.reach) {
        const direction = retrievalDirection(g, level);
        if (direction) {
            g.state = "retrieve";
            g.direction = direction;
            return direction * Math.min(GUARD.run, Math.abs(g.weapon.globalPos[0] - g.x) / dt);
        }
    }
    if (sees) {
        g.direction = Math.sign(dx) || g.direction;
        if (distance <= g.stats.reach) {
            g.unarmedSwing = g.weapon?.held === false;
            g.state = "windup";
            g.timer = g.stats.windup;
            return 0;
        }
        g.state = "chase";
        return Math.sign(dx) * GUARD.run;
    }
    if (g.state !== "patrol") {
        const home = g.home - g.x;
        if (Math.abs(home) > GUARD.walk * dt) {
            g.state = "return";
            g.direction = Math.sign(home);
            return g.direction * GUARD.walk;
        }
        g.state = "patrol";
    }
    if (g.patrol === 0) return 0;
    if ((g.x - g.home) * g.direction >= g.patrol) g.direction *= -1;
    return g.direction * Math.min(GUARD.walk, Math.max(0, g.patrol - (g.x - g.home) * g.direction) / dt);
}
