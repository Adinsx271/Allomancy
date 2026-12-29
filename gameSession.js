import { levelHeight, levelSpawn } from "./levelAccess.js";
import { GAMEPLAY, SCREEN_HEIGHT, TILE_SIZE } from "./gameConfig.js";
import { Hero } from "./hero.js";
import { loadLevelProject } from "./level.js";

export async function createGameSession({ directory = "levels", autoStart = false, readJson } = {}) {
    const { manifest, levels } = await loadLevelProject(directory, readJson);
    const startLevelIndex = manifest.levels.indexOf(manifest.startLevel);
    const level = levels[startLevelIndex];
    const spawnPosition = levelSpawn(level);
    const hero = new Hero(...spawnPosition);
    const camera = createInitialCamera(level, spawnPosition);
    hero.adjustRenderPos(camera.x, camera.y);
    return {
        manifest,
        levels,
        startLevelIndex,
        levelIndex: startLevelIndex,
        get currentLevel() {
            return this.levels[this.levelIndex];
        },
        state: autoStart ? "playing" : "title",
        camera,
        hero,
        points: 0,
        gravity: GAMEPLAY.gravity,
        selectedMetalIndex: null,
        metalRange: GAMEPLAY.metalRange,
        metalAimTolerance: GAMEPLAY.metalAimTolerance,
        metalActive: false,
        projectiles: [],
        coinInventory: GAMEPLAY.startingCoins,
        elapsedTime: 0,
        debug: false,
    };
}

export function createInitialCamera(level, spawnPosition) {
    return {
        x: 0,
        y: Math.max(
            0,
            Math.min(spawnPosition[1] - SCREEN_HEIGHT * 0.78, levelHeight(level) * TILE_SIZE - SCREEN_HEIGHT),
        ),
    };
}
