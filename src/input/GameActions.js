import { fireCoin } from "../entities/Coin.js";

import { setGameState } from "../core/GameState.js";
import { findClosestTargetInCone, targetIndicesInCone } from "../../shared/math/angles.js";
import { getMetalMode } from "../abilities/MetalMode.js";

import { getMetalTargets } from "../abilities/MetalTargeting.js";

import { resetGame, startGame } from "../world/LevelManager.js";

// Einmalige Aktionen laufen synchron mit der Eingabe, auch zwischen zwei Simulationsschritten.
export function performAction(game, action) {
    if (action === "start" && game.state === "title") return startGame(game);
    if (action === "pause" && ["playing", "paused"].includes(game.state)) {
        return setGameState(game, game.state === "playing" ? "paused" : "playing");
    }
    if (action === "restart" && game.state !== "title" && (!game.progress || game.progress.restart()))
        return resetGame(game);
    if (action === "releaseJump" && game.hero?.isGrounded) return game.hero.cutJump();
    if (game.state !== "playing") return;

    const modes = game.input.abilityModes;
    switch (action) {
        case "jump":
            if (game.hero.isGrounded) game.hero.queueJump();
            break;
        case "melee":
            game.hero.startAttack("melee");
            break;
        case "shoot":
            if (game.coinInventory > 0 && game.hero.startAttack("ranged")) fireCoin(game);
            break;
        case "tapWeight":
            modes.iron = modes.iron === "tapping" ? "normal" : "tapping";
            break;
        case "storeWeight":
            modes.iron = modes.iron === "storing" ? "normal" : "storing";
            break;
        case "storeSpeed":
            modes.steel = modes.steel === "storing" ? "normal" : "storing";
            break;
        case "tapSpeed":
            modes.steel = modes.steel === "tapping" ? "normal" : "tapping";
            break;
        case "toggleMulti":
            modes.multi = !modes.multi;
            updateMetalTarget(game);
            break;
        case "burnPewter":
            modes.pewter = !modes.pewter;
            break;
    }
}

export function applyHeldActions(game, direction, crouch, deltaTime) {
    const { hero } = game;
    const modes = game.input.abilityModes;
    hero.updateMetalArts(
        {
            storeWeight: modes.iron === "storing",
            tapWeight: modes.iron === "tapping",
            burnPewter: modes.pewter,
            storeSpeed: modes.steel === "storing",
            tapSpeed: modes.steel === "tapping",
        },
        deltaTime,
    );
    if (modes.iron === "storing" && hero.metalArts.ironReserve >= hero.metalArts.ironMax) {
        modes.iron = "normal";
    }
    if (modes.steel === "storing" && hero.metalArts.steelReserve >= hero.metalArts.steelMax) {
        modes.steel = "normal";
    }

    hero.updateCrouch(crouch, game.currentLevel);
    hero.applyMovementInput(hero.isGrounded ? direction : 0, deltaTime);
    hero.consumeBufferedJump();
    updateMetalTarget(game);
}

export function beginMetalAction(game, mode) {
    if (game.state !== "playing") return false;
    game.activeMetalIndices.clear();
    game.hero.inputFlags.pullMetal = mode === "pull";
    game.hero.inputFlags.pushMetal = mode === "push";
    return true;
}

export function updateMetalTarget(game) {
    const cursor = game.input.pointerDown && game.input.getCursorWorldPosition();
    if (!cursor || !getMetalMode(game.hero)) {
        game.selectedMetalIndex = null;
        return;
    }
    const metals = getMetalTargets(game).map((target) => target.position);
    const heroCenter = [game.hero.globalPos[0], game.hero.globalPos[1] - game.hero.size[1] / 2];
    const targetsInRange = metals
        .map((position, index) => ({ position, index }))
        .filter(
            (target) =>
                Math.hypot(target.position[0] - heroCenter[0], target.position[1] - heroCenter[1]) <= game.metalRange,
        );
    const positions = targetsInRange.map((target) => target.position);
    if (game.input.abilityModes.multi) {
        const indices = targetIndicesInCone(heroCenter, cursor, positions, game.metalAimTolerance);
        game.selectedMetalIndices = new Set(indices.map((i) => targetsInRange[i].index));
        game.activeMetalIndices.clear();
    } else {
        const closest = findClosestTargetInCone(heroCenter, cursor, positions, game.metalAimTolerance);
        game.selectedMetalIndex = closest === null ? null : targetsInRange[closest].index;
    }
}

export function endMetalAction(game) {
    if (game.hero) {
        game.hero.inputFlags.pullMetal = false;
        game.hero.inputFlags.pushMetal = false;
    }
    game.selectedMetalIndex = null;
}
