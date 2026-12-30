import { takeDamage } from "./DamageSystem.js";
import { COMBAT, attackPhase } from "./Attacks.js";
import { meleeArc, touchesArc } from "./Hitbox.js";

export function resetTrainingTarget(target) {
    const [x, y] = target.position;
    Object.assign(target, { x, y, vx: 0, vy: 0, health: COMBAT.health, flash: 0, lastDamage: 0 });
}

function hit(target, hits, amount, dx, dy) {
    if (hits.has(target) || target.health <= 0) return;
    const damage = takeDamage(target, amount, false);
    if (!damage) return;
    hits.add(target);
    target.lastDamage = damage;
    target.flash = COMBAT.flashTime;
    const impulse = (COMBAT.kick * damage) / (Math.hypot(dx, dy) || 1);
    if (target.receiveImpulse) {
        target.receiveImpulse(dx * impulse, dy * impulse);
        return;
    }
    target.vx += dx * impulse;
    target.vy += dy * impulse;
}

export function updateCombat(hero, targets, dt, canStrike = () => true) {
    const arc = attackPhase(hero) === "active" ? meleeArc(hero) : null;
    for (const target of targets) {
        target.flash = Math.max(0, target.flash - dt);
        if (!target.health && !target.flash) continue;
        if (target.position) {
            const [x, y] = target.position;
            target.vx += ((x - target.x) * COMBAT.spring - target.vx * COMBAT.damping) * dt;
            target.vy += ((y - target.y) * COMBAT.spring - target.vy * COMBAT.damping) * dt;
            target.x += target.vx * dt;
            target.y += target.vy * dt;
        }
        if (arc && touchesArc(arc, target) && canStrike(target)) {
            const damage = COMBAT.meleeDamage * (hero.metalArts.pewterActive ? COMBAT.pewterFactor : 1);
            hit(target, hero.meleeHits, damage, arc.direction, 0);
        }
    }
}

export function coinDamage(coin, relativeSpeed) {
    if (!(coin.metalSpeedGain > 1e-9)) return COMBAT.coinDamage;
    return COMBAT.coinDamage + Math.floor((coin.allomanticMass * relativeSpeed) / COMBAT.impulsePerBonus);
}

// Kürzester Abstand zum tatsächlich zurückgelegten Teilstück, auch bei schnellen Münzen.
export function resolveCoinHits(coin, targets, x, y) {
    const dx = coin.x - x,
        dy = coin.y - y;
    const lengthSquared = dx * dx + dy * dy;
    if (!lengthSquared) return;
    for (const target of targets) {
        if (!target.health || coin.hits.has(target)) continue;
        const tx = target.x - x,
            ty = target.y - y;
        const projection = tx * dx + ty * dy;
        if (projection <= 0) continue;
        const t = Math.min(1, projection / lengthSquared);
        if (Math.hypot(tx - dx * t, ty - dy * t) > coin.radius + COMBAT.radius) continue;
        const vx = coin.velocityX - target.vx,
            vy = coin.velocityY - target.vy;
        const speed = Math.hypot(vx, vy);
        if (speed > 0) hit(target, coin.hits, coinDamage(coin, speed), vx, vy);
    }
}
