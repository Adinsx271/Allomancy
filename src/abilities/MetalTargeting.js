import { equipmentTargets } from "../entities/Equipment.js";
import { levelGuards, fixedMetalTargets } from "../world/LevelAccess.js";
export function getMetalTargets(game) {
    const fixedTargets = fixedMetalTargets(game.currentLevel);
    const coinTargets = game.projectiles.map((coin) => ({
        position: [coin.x, coin.y],
        type: "coin",
        coin,
    }));
    return [...fixedTargets, ...equipmentTargets(levelGuards(game.currentLevel)), ...coinTargets];
}
