import { isSolidTile } from "../world/LevelAccess.js";
import { TILE_SIZE } from "../../shared/config/config.js";
export function isSpriteGrounded(sprite, level) {
    const probeRow = Math.floor((sprite.globalPos[1] + 1) / TILE_SIZE);
    const firstColumn = Math.floor((sprite.globalPos[0] - sprite.size[0] / 2 + 2) / TILE_SIZE);
    const lastColumn = Math.floor((sprite.globalPos[0] + sprite.size[0] / 2 - 2) / TILE_SIZE);
    for (let column = firstColumn; column <= lastColumn; column++) {
        if (isSolidTile(level, column, probeRow)) return true;
    }
    return false;
}

export function moveSpriteWithTileCollisions(sprite, deltaX, deltaY, level) {
    const result = { left: false, right: false, top: false, bottom: false };
    const halfWidth = sprite.size[0] / 2;
    if (deltaX !== 0) {
        let targetX = sprite.globalPos[0] + deltaX;
        const firstRow = Math.floor((sprite.globalPos[1] - sprite.size[1] + 2) / TILE_SIZE);
        const lastRow = Math.floor((sprite.globalPos[1] - 2) / TILE_SIZE);
        const column = Math.floor((targetX + Math.sign(deltaX) * halfWidth) / TILE_SIZE);
        for (let row = firstRow; row <= lastRow; row++) {
            if (!isSolidTile(level, column, row)) continue;
            if (deltaX > 0) {
                targetX = Math.min(targetX, column * TILE_SIZE - halfWidth);
                result.right = true;
            } else {
                targetX = Math.max(targetX, (column + 1) * TILE_SIZE + halfWidth);
                result.left = true;
            }
        }
        sprite.globalPos[0] = targetX;
    }
    if (deltaY !== 0) {
        let targetY = sprite.globalPos[1] + deltaY;
        const firstColumn = Math.floor((sprite.globalPos[0] - halfWidth + 2) / TILE_SIZE);
        const lastColumn = Math.floor((sprite.globalPos[0] + halfWidth - 2) / TILE_SIZE);
        const edgeY = deltaY > 0 ? targetY : targetY - sprite.size[1];
        const row = Math.floor(edgeY / TILE_SIZE);
        for (let column = firstColumn; column <= lastColumn; column++) {
            if (!isSolidTile(level, column, row)) continue;
            if (deltaY > 0) {
                targetY = Math.min(targetY, row * TILE_SIZE);
                result.bottom = true;
            } else {
                targetY = Math.max(targetY, (row + 1) * TILE_SIZE + sprite.size[1]);
                result.top = true;
            }
        }
        sprite.globalPos[1] = targetY;
    }
    return result;
}
