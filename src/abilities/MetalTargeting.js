import { equipmentTargets } from "../entities/Equipment.js";
import { getLevelMetadata, levelGuards, fixedMetalTargets } from "../world/LevelAccess.js";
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
export function targetsInRange(game) {
    const { metalTargets, anchorIndex } = getLevelMetadata(game.currentLevel);
    const heroCenter = [game.hero.globalPos[0], game.hero.globalPos[1] - game.hero.size[1] / 2];
    const positions = [],
        indicesInRange = [];
    function consider(position, i) {
        if (Math.hypot(position[0] - heroCenter[0], position[1] - heroCenter[1]) <= game.metalRange) {
            positions.push(position);
            indicesInRange.push(i);
        }
    }

    const [x, y] = heroCenter,
        r = game.metalRange;
    const indices = anchorIndex(x - r, y - r, x + r, y + r);
    if (indices) for (const i of indices) consider(metalTargets[i].position, i);
    else for (let i = 0; i < metalTargets.length; i++) consider(metalTargets[i].position, i);
    let index = metalTargets.length;
    for (const item of equipmentTargets(levelGuards(game.currentLevel))) consider(item.position, index++);
    for (const coin of game.projectiles) consider([coin.x, coin.y], index++);
    return { heroCenter, positions, indicesInRange };
}
