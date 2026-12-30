import {
    registerLevel,
    levelWidth,
    levelHeight,
    hasSolidTerrain,
    visualTileAt,
    isSolidTile,
    levelGuards,
    levelObjects,
    levelVials,
    levelHazards,
    levelSwitches,
    doorById,
} from "./LevelAccess.js";
export { getLevelMetadata, isSolidTile } from "./LevelAccess.js";
import { resetGuard } from "../entities/Enemy.js";
import { drawTrainingTarget } from "../../shared/rendering/trainingTarget.js";
import { resetTrainingTarget } from "../combat/CombatSystem.js";
import { drawVial } from "../../shared/rendering/vial.js";
import { GAMEPLAY, SCREEN_HEIGHT, SCREEN_WIDTH, TILE_SIZE } from "../../shared/config/config.js";
import { drawCheckpoint } from "../../shared/rendering/checkpointFlag.js";
import { LevelCore } from "../../shared/levels/levelModel.js";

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
    for (const object of levelObjects(level)) {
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

export async function loadLevelProject(directory = "levels", readJson = loadJson) {
    const rawManifest = await readJson(`${directory}/manifest.json`);
    const manifest = LevelCore.normalizeManifest(rawManifest);
    const definitions = new Map(
        await Promise.all(
            manifest.levels.map(async (fileName) => [fileName, await readJson(`${directory}/${fileName}`)]),
        ),
    );
    const projectValidation = LevelCore.validateProject(manifest, definitions);
    if (projectValidation.errors.length > 0) throw new Error(projectValidation.errors.join(" "));
    const levels = manifest.levels.map((fileName) => {
        return registerLevel(LevelCore.buildRuntimeLevel(definitions.get(fileName), fileName, TILE_SIZE));
    });
    return { manifest, levels };
}

async function loadJson(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path} konnte nicht geladen werden (${response.status}).`);
    return response.json();
}

export function resetLevelObjects(level) {
    levelGuards(level).forEach(resetGuard);
    for (const object of levelObjects(level)) {
        object.active = false;
        if (object.type === "training") resetTrainingTarget(object.body);
        if (object.type === "door") object.open = object.initialOpen;
    }
}

export function updateLevelObjects(game) {
    const level = game.currentLevel;
    // Wie bisher zählt nur die erste berührte Gefahr pro Schritt.
    const hazard = levelHazards(level).find((object) => objectTouchesHero(object, game.hero));
    if (hazard) {
        game.hero.takeDamage(hazard.damage);
        if (game.hero.health <= 0) {
            return;
        }
    }
    for (const object of levelSwitches(level)) {
        if (object.active || !objectTouchesHero(object, game.hero)) continue;
        object.active = true;
        const door = doorById(level, object.targetDoor);
        if (door) door.open = true;
    }
    for (const vial of levelVials(level)) {
        if (vial.active || !objectTouchesHero(vial, game.hero)) continue;
        const { burn } = game.hero;
        if (burn.iron >= GAMEPLAY.burnCapacity && burn.steel >= GAMEPLAY.burnCapacity) continue;
        for (const metal of ["iron", "steel"]) {
            burn[metal] = Math.min(GAMEPLAY.burnCapacity, burn[metal] + GAMEPLAY.vialRefill);
        }
        vial.active = true;
    }
}

export function objectTouchesHero(object, hero) {
    const left = object.x * TILE_SIZE;
    const top = object.y * TILE_SIZE;
    const heroLeft = hero.globalPos[0] - hero.size[0] / 2;
    const heroTop = hero.globalPos[1] - hero.size[1];
    return (
        heroLeft < left + TILE_SIZE &&
        heroLeft + hero.size[0] > left &&
        heroTop < top + TILE_SIZE &&
        hero.globalPos[1] > top
    );
}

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
