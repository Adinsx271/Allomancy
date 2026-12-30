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
