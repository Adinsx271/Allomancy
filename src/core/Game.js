import { saveContact, restoreCheckpoint } from "../persistence/WorldSnapshot.js";
import { clearSight } from "../ai/EnemyAI.js";
import { updateGuards } from "../ai/GuardSystem.js";
import { updateCombat } from "../combat/CombatSystem.js";

import { combatTargets, levelHeight, levelGoals } from "../world/LevelAccess.js";
import { updateProjectiles } from "../entities/Coin.js";

import { TILE_SIZE } from "../../shared/config/config.js";
import { setGameState } from "./GameState.js";
import { objectTouchesHero, updateLevelObjects } from "../world/World.js";
import { LevelCore } from "../../shared/levels/levelModel.js";

import { snapshotTargets, reconcileTargets, updateMetalInteraction } from "../abilities/MetalPushPull.js";

import { updateCamera } from "../rendering/Camera.js";
import { enterLevel } from "../world/LevelManager.js";

function onDeath(game) {
    game.feedback?.reset();
    if (!restoreCheckpoint(game)) setGameState(game, "gameOver");
}
export function updateGame(game, deltaTime) {
    game.elapsedTime += deltaTime;
    game.hero.beginStep(deltaTime, game.currentLevel);
    game.input.update(deltaTime);
    game.hero.regenerateHealth(deltaTime);

    const goals = levelGoals(game.currentLevel);
    updateMetalInteraction(game, deltaTime);
    game.hero.update(deltaTime, game.currentLevel, game.gravity);
    if (game.hero.health <= 0) {
        onDeath(game);
        return;
    }
    const { hero, currentLevel } = game;
    const previousTargets = snapshotTargets(game);
    updateCombat(
        hero,
        combatTargets(currentLevel),
        deltaTime,
        (target) =>
            !target.stats ||
            clearSight(currentLevel, hero.globalPos[0], hero.globalPos[1] - hero.size[1] / 2, target.x, target.y),
    );
    updateProjectiles(game, deltaTime, null);
    updateGuards(game, deltaTime);
    reconcileTargets(game, previousTargets);
    if (game.hero.health <= 0) {
        onDeath(game);
        return;
    }
    updateLevelObjects(game);
    game.feedback?.step(deltaTime);
    if (hero.health <= 0) return onDeath(game);
    if (game.state !== "playing") return;

    if (game.hero.globalPos[1] > levelHeight(game.currentLevel) * TILE_SIZE + 160) {
        onDeath(game);
        return;
    }
    const reachedGoal = goals.find(
        (goal) =>
            Math.hypot(
                game.hero.globalPos[0] - goal.position[0],
                game.hero.globalPos[1] - game.hero.size[1] / 2 - goal.position[1],
            ) < 58,
    );
    if (reachedGoal) {
        const transition = LevelCore.resolveGoalTransition(reachedGoal, game.manifest);
        if (!game.practice && transition.kind === "level") {
            enterLevel(game, transition.levelIndex, game.hero);
            game.progress?.save("entry");
            return;
        }
        game.points = Math.max(100, 1500 - Math.floor(game.elapsedTime * 10));
        game.progress?.save("complete");
        setGameState(game, "complete");
    }

    updateCamera(game, deltaTime);
    game.hero.adjustRenderPos(game.camera.x, game.camera.y);
    const previous = game.checkpoint;
    if (game.state === "playing") saveContact(game, objectTouchesHero);
    if (game.checkpoint !== previous) {
        game.feedback?.emit("flag", hero.globalPos[0], hero.globalPos[1] - 32);
        game.progress?.save("checkpoint");
    }
}
