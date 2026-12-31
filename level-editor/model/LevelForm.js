import { copyRow } from "./columns.js";
import { checkAllocation, rasterBytes } from "./grid-memory.js";
import { isValidLevelSize } from "../../shared/levels/levelValidation.js";

import { TILE, createTileGrid, createVisualGrid } from "./editor-model.js";
export function createLevelForm(editor, actions) {
    function resizeLevel() {
        const width = editor.elements.width.valueAsNumber;
        const height = editor.elements.height.valueAsNumber;
        if (!isValidLevelSize(width, height)) return actions.showToast("Ungültige Levelgröße", true);
        if (width === editor.level.width && height === editor.level.height) return;
        try {
            checkAllocation(rasterBytes({ width, height }) + rasterBytes(editor.level));
        } catch (error) {
            syncForm();
            return actions.showToast(error.message, true);
        }
        actions.pushHistory();
        const tiles = createTileGrid(width, height);
        const visuals = createVisualGrid(width, height);
        for (let y = 0; y < Math.min(height, editor.level.height); y++) {
            if (!tiles[y].length) {
                tiles[y] = copyRow(editor.level.tiles[y], width);
                visuals[y] = copyRow(editor.level.visuals[y], width);
                continue;
            }
            for (let x = 0; x < Math.min(width, editor.level.tiles[y].length); x++) {
                tiles[y][x] = editor.level.tiles[y][x] ?? TILE.empty;
                visuals[y][x] = editor.level.visuals[y][x] ?? null;
            }
        }
        editor.level.width = width;
        editor.level.height = height;
        editor.level.tiles = tiles;
        editor.level.visuals = visuals;
        editor.level.goalTargets = Object.fromEntries(
            Object.entries(editor.level.goalTargets).filter(([key]) => {
                const [x, y] = key.split(",").map(Number);
                return x >= 0 && y >= 0 && x < width && y < height && tiles[y][x] === TILE.goal;
            }),
        );
        editor.level.objectData = Object.fromEntries(
            Object.entries(editor.level.objectData).filter(([key]) => {
                const [x, y] = key.split(",").map(Number);
                return x >= 0 && y >= 0 && x < width && y < height && tiles[y][x] >= TILE.metal;
            }),
        );
        if (editor.level.spawn[0] >= width) editor.level.spawn[0] = width - 0.5;
        editor.level.spawn[1] = Math.max(0, Math.min(height, editor.level.spawn[1]));
        syncForm();
        actions.refreshEditor();
        actions.fitView();
    }
    function applySpawnFromForm() {
        const x = editor.elements.spawnX.valueAsNumber;
        const y = editor.elements.spawnY.valueAsNumber;
        if (
            !Number.isFinite(x) ||
            !Number.isFinite(y) ||
            x < 0 ||
            x >= editor.level.width ||
            y < 0 ||
            y > editor.level.height
        )
            return actions.showToast("Ungültiger Spawnpunkt", true);
        actions.pushHistory();
        editor.level.spawn = [x, y];
        syncForm();
        actions.refreshEditor();
    }
    function syncForm() {
        editor.elements.name.value = editor.level.name;
        editor.elements.width.value = editor.level.width;
        editor.elements.height.value = editor.level.height;
        editor.elements.spawnX.value = editor.level.spawn[0];
        editor.elements.spawnY.value = editor.level.spawn[1];
        editor.elements.spawnX.max = editor.level.width - 0.01;
        editor.elements.spawnY.max = editor.level.height;
        editor.elements.currentFile.value = editor.level.fileName;
    }
    return { resizeLevel, applySpawnFromForm, syncForm };
}
