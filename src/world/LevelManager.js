import { restoreWorld } from "../persistence/WorldSnapshot.js";
import { levelSpawn } from "./LevelAccess.js";
import { GAMEPLAY } from "../../shared/config/config.js";
import { setGameState } from "../core/GameState.js";
import { createInitialCamera } from "../core/GameSession.js";
import { Hero } from "../entities/Player.js";
import { resetLevelObjects } from "./World.js";
import { isSpriteGrounded } from "../physics/TileCollision.js";
export function startGame(game) {
    const record = game.progress?.record;
    if (record) {
        enterLevel(game, record.levelIndex);
        if (restoreWorld(game, record)) {
            if (record.kind === "checkpoint") {
                const { id, levelIndex, contacts, snapshot } = record;
                game.checkpoint = { id, levelIndex, contacts, snapshot };
            }
            if (record.kind === "manual") game.checkpoint = record.checkpoint ?? null;
            setGameState(game, record.kind === "complete" ? "complete" : "playing");
            return;
        }
    }
    resetGame(game);
}

export function enterLevel(game, levelIndex, previousHero = null) {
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
