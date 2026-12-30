import { saveContact, restoreCheckpoint, restoreWorld } from "../persistence/WorldSnapshot.js";
import { clearSight } from "../ai/EnemyAI.js";
import { updateGuards } from "../ai/GuardSystem.js";
import { updateCombat } from "../combat/CombatSystem.js";
import { combatTargets, levelHeight, levelWidth, levelSpawn, levelGoals } from "../world/LevelAccess.js";
import { updateProjectiles } from "../entities/Coin.js";
import { SCREEN_HEIGHT, SCREEN_WIDTH, TILE_SIZE, GAMEPLAY } from "../../shared/config/config.js";
import { setGameState } from "./GameState.js";
import { createInitialCamera } from "./GameSession.js";
import { Hero } from "../entities/Player.js";
import { objectTouchesHero, isSpriteGrounded, resetLevelObjects, updateLevelObjects } from "../world/World.js";
import { LevelCore } from "../../shared/levels/levelModel.js";
import { snapshotTargets, reconcileTargets, updateMetalInteraction } from "../abilities/MetalPushPull.js";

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
        if (transition.kind === "level") {
            enterLevel(game, transition.levelIndex, game.hero);
            game.progress?.save("entry");
            return;
        }
        game.points = Math.max(100, 1500 - Math.floor(game.elapsedTime * 10));
        setGameState(game, "complete");
        game.progress?.save("complete");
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

function updateCamera(game, deltaTime) {
    const width = levelWidth(game.currentLevel) * TILE_SIZE;
    const height = levelHeight(game.currentLevel) * TILE_SIZE;
    const lookAhead = Math.max(-90, Math.min(90, game.hero.vel[0] * 0.3));
    const desiredX = game.hero.globalPos[0] - SCREEN_WIDTH * 0.43 + lookAhead;
    const desiredY = game.hero.globalPos[1] - SCREEN_HEIGHT * 0.78;
    const targetX = Math.max(0, Math.min(desiredX, width - SCREEN_WIDTH));
    const targetY = Math.max(0, Math.min(desiredY, height - SCREEN_HEIGHT));
    const smoothing = 1 - Math.exp(-7 * deltaTime);
    game.camera.x += (targetX - game.camera.x) * smoothing;
    game.camera.y += (targetY - game.camera.y) * smoothing;
}

export function startGame(game) {
    const record = game.progress?.record;
    if (record) {
        enterLevel(game, record.levelIndex);
        if (restoreWorld(game, record)) {
            if (record.kind === "checkpoint") game.checkpoint = record;
            setGameState(game, record.kind === "complete" ? "complete" : "playing");
            return;
        }
    }
    resetGame(game);
}

function enterLevel(game, levelIndex, previousHero = null) {
    if (levelIndex < 0 || levelIndex >= game.levels.length) throw new Error(`Ungültiger Levelindex: ${levelIndex}`);
    game.input.releaseMetalTarget();
    game.input.resetAbilityToggles();
    game.feedback?.reset();
    game.checkpoint = null;
    game.checkpointContacts = new Set();
    game.levelIndex = levelIndex;
    resetLevelObjects(game.currentLevel);
    const spawnPosition = levelSpawn(game.currentLevel);
    game.hero = new Hero(...spawnPosition);
    // Nur beim regulären Übergang. Der Münzvorrat liegt bereits auf game.
    if (previousHero) {
        game.hero.health = previousHero.health;
        Object.assign(game.hero.burn, previousHero.burn);
        for (const reserve of ["ironReserve", "steelReserve", "pewterReserve"]) {
            game.hero.metalArts[reserve] = previousHero.metalArts[reserve];
        }
    }
    game.projectiles = [];
    Object.assign(game.camera, createInitialCamera(game.currentLevel, spawnPosition));
    game.hero.isGrounded = isSpriteGrounded(game.hero, game.currentLevel);
    game.hero.adjustRenderPos(game.camera.x, game.camera.y);
}

export function resetGame(game) {
    game.input.releaseMetalTarget();
    enterLevel(game, game.startLevelIndex);
    game.coinInventory = GAMEPLAY.startingCoins;
    game.points = 0;
    game.elapsedTime = 0;
    setGameState(game, "playing");
}
