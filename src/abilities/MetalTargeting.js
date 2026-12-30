import { equipmentTargets } from "../entities/Equipment.js";
import { levelGuards, fixedMetalTargets } from "../world/LevelAccess.js";
export function getMetalTargets(game) {
    const fixedTargets = fixedMetalTargets(game.currentLevel);
    const gear = equipmentTargets(levelGuards(game.currentLevel));
    if (!gear.length && !game.projectiles.length) return fixedTargets;
    const coinTargets = game.projectiles.map((coin) => ({
        position: [coin.x, coin.y],
        type: "coin",
        coin,
    }));
    return [...fixedTargets, ...gear, ...coinTargets];
}
