import { GAMEPLAY } from "../../shared/config/config.js";

export function calculateFallDamage(impactSpeed, weightMultiplier = 1, pewterActive = false) {
    const excessSpeed = Math.max(0, impactSpeed - GAMEPLAY.safeFallSpeed);
    const weightFactor = Math.max(0.1, weightMultiplier);
    const pewterFactor = pewterActive ? GAMEPLAY.pewterFallDamageMultiplier : 1;
    return excessSpeed * GAMEPLAY.fallDamagePerSpeed * weightFactor * pewterFactor;
}

export function calculateRegenerationRate(pewterActive = false) {
    return GAMEPLAY.healthRegeneration * (pewterActive ? GAMEPLAY.pewterRegenerationMultiplier : 1);
}
