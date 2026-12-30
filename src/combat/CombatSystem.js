import { takeDamage } from "./DamageSystem.js";

export const COMBAT = Object.freeze({
    health: 4,
    coinDamage: 1,
    impulsePerBonus: 100,
    radius: 15,
    meleeDamage: 2,
    pewterFactor: 1.5,
    activeStart: 0.25,
    activeEnd: 0.75,
    arcWidth: 4,
    flashTime: 0.18,
    kick: 75,
    spring: 180,
    damping: 22,
});

export function attackPhase(hero) {
    if (!hero.attackType) return hero.attackCooldown > 0 ? "recovery" : "idle";
    if (hero.attackType === "ranged") return "recovery"; // Der Schuss erfolgt sofort beim Tastendruck.
    const progress = 1 - hero.attackTime / hero.attackDuration;
    return progress < COMBAT.activeStart ? "windup" : progress < COMBAT.activeEnd ? "active" : "recovery";
}

export function meleeArc(hero, position = hero.globalPos) {
    const progress = 1 - hero.attackTime / hero.attackDuration;
    const direction = hero.looksRight ? 1 : -1;
    const start = hero.looksRight ? -1.2 + progress * 0.8 : Math.PI + 0.4 - progress * 0.8;
    return {
        x: position[0] + direction * 18,
        y: position[1] - hero.size[1] / 2,
        radius: 34 * hero.getPewterMultiplier(),
        start,
        end: start + direction * 1.25,
        direction,
    };
}

export function touchesArc(arc, target) {
    const dx = target.x - arc.x,
        dy = target.y - arc.y;
    // Nächster Punkt des gezeichneten Kreisbogens, einschließlich beider Enden.
    const angle = Math.atan2(dy, dx);
    const delta = Math.atan2(Math.sin(angle - arc.start), Math.cos(angle - arc.start));
    const nearest =
        arc.start + arc.direction * Math.max(0, Math.min(Math.abs(arc.end - arc.start), arc.direction * delta));
    return (
        Math.hypot(dx - arc.radius * Math.cos(nearest), dy - arc.radius * Math.sin(nearest)) <=
        COMBAT.radius + COMBAT.arcWidth / 2
    );
}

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
