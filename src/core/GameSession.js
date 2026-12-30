import { levelHeight, levelSpawn } from "../world/LevelAccess.js";
import { GAMEPLAY, SCREEN_HEIGHT, TILE_SIZE } from "../../shared/config/config.js";
import { Hero } from "../entities/Player.js";
import { loadLevelProject } from "../world/LevelLoader.js";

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
        checkpoint: null,
        selectedMetalIndices: new Set(),
        activeMetalIndices: new Set(),
        get selectedMetalIndex() {
            return this.selectedMetalIndices.values().next().value ?? null;
        },
        set selectedMetalIndex(index) {
            this.selectedMetalIndices = new Set(index === null ? [] : [index]);
            this.activeMetalIndices.clear();
        },
        metalRange: GAMEPLAY.metalRange,
        metalAimTolerance: GAMEPLAY.metalAimTolerance,
        get metalActive() {
            return this.activeMetalIndices.size > 0;
        },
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
