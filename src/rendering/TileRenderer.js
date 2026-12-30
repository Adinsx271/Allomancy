import { levelWidth, levelHeight, hasSolidTerrain, visualTileAt, visibleObjects } from "../world/LevelAccess.js";
import { drawTrainingTarget } from "./TrainingTarget.js";
import { drawVial } from "../../shared/rendering/vial.js";
import { SCREEN_HEIGHT, SCREEN_WIDTH, TILE_SIZE } from "../../shared/config/config.js";
import { drawCheckpoint } from "../../shared/rendering/checkpointFlag.js";
function drawTile(context, tiles, x, y, tileIndex) {
    const sourceX = TILE_SIZE * (tileIndex % 64);
    const sourceY = TILE_SIZE * Math.floor(tileIndex / 64);
    context.drawImage(tiles, sourceX, sourceY, TILE_SIZE, TILE_SIZE, x, y, TILE_SIZE, TILE_SIZE);
}

export function drawLevelTiles(context, tiles, level, cameraX, cameraY) {
    const firstColumn = Math.max(0, Math.floor(cameraX / TILE_SIZE));
    const lastColumn = Math.min(levelWidth(level), Math.ceil((cameraX + SCREEN_WIDTH) / TILE_SIZE) + 1);
    const firstRow = Math.max(0, Math.floor(cameraY / TILE_SIZE));
    const lastRow = Math.min(levelHeight(level), Math.ceil((cameraY + SCREEN_HEIGHT) / TILE_SIZE) + 1);
    for (let row = firstRow; row < lastRow; row++) {
        for (let column = firstColumn; column < lastColumn; column++) {
            if (!hasSolidTerrain(level, column, row)) continue;
            drawTile(
                context,
                tiles,
                column * TILE_SIZE - cameraX,
                row * TILE_SIZE - cameraY,
                visualTileAt(level, column, row),
            );
        }
    }
}

export function drawLevelObjects(context, tiles, level, cameraX, cameraY) {
    for (const object of visibleObjects(level, cameraX, cameraY, cameraX + SCREEN_WIDTH, cameraY + SCREEN_HEIGHT)) {
        if (object.type === "guard" || (object.type === "door" && object.open)) continue;
        const x = object.x * TILE_SIZE - cameraX;
        const y = object.y * TILE_SIZE - cameraY;
        if (x < -TILE_SIZE || y < -TILE_SIZE || x > SCREEN_WIDTH || y > SCREEN_HEIGHT) continue;
        if (object.type === "training") {
            drawTrainingTarget(context, object.body, cameraX, cameraY);
            continue;
        }
        if (object.type === "checkpoint") {
            drawCheckpoint(context, x, y, TILE_SIZE, object.active);
            continue;
        }
        if (object.type === "vial") {
            if (!object.active) drawVial(context, x, y, TILE_SIZE);
            continue;
        }
        drawTile(context, tiles, x, y, object.tile);
        drawObjectState(context, object, x, y);
    }
}

function drawObjectState(context, object, x, y) {
    context.save();
    if (object.type === "switch") {
        context.fillStyle = object.active ? "rgba(105, 255, 137, 0.72)" : "rgba(255, 205, 85, 0.62)";
        context.fillRect(x + 5, y + 22, TILE_SIZE - 10, 6);
    } else if (object.type === "hazard") {
        context.strokeStyle = "rgba(255, 75, 68, 0.9)";
        context.lineWidth = 2;
        context.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    } else if (object.type === "door") {
        context.strokeStyle = "rgba(107, 215, 255, 0.8)";
        context.lineWidth = 2;
        context.strokeRect(x + 2, y + 1, TILE_SIZE - 4, TILE_SIZE - 2);
    }
    context.restore();
}
