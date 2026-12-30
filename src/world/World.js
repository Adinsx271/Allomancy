import {
    isSolidTile,
    levelGuards,
    levelObjects,
    levelVials,
    levelHazards,
    levelSwitches,
    doorById,
} from "./LevelAccess.js";
import { resetGuard } from "../entities/Enemy.js";
import { resetTrainingTarget } from "../combat/CombatSystem.js";

import { GAMEPLAY, TILE_SIZE } from "../../shared/config/config.js";

export { getLevelMetadata, isSolidTile } from "./LevelAccess.js";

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
