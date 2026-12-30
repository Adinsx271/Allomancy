import { calculateFallDamage, calculateRegenerationRate } from "../components/Health.js";

export function regenerateHealth(hero, deltaTime) {
    if (hero.health <= 0 || hero.health >= hero.maxHealth) return;
    const rate = calculateRegenerationRate(hero.metalArts.pewterActive);
    hero.health = Math.min(hero.maxHealth, hero.health + rate * deltaTime);
}

export function takeDamage(target, amount, useCooldown = true) {
    if (amount <= 0 || target.health <= 0 || (useCooldown && target.damageCooldown > 0)) return 0;
    const appliedDamage = Math.min(target.health, amount);
    target.health -= appliedDamage;
    if (useCooldown) target.damageCooldown = 0.45;
    return appliedDamage;
}

export function applyFallDamage(hero, impactSpeed) {
    const damage = calculateFallDamage(impactSpeed, hero.getWeightMultiplier(), hero.metalArts.pewterActive);
    return hero.takeDamage(damage, false);
}
