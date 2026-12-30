import { TILE_SIZE, TILE, TILESET_COLUMNS, DEFAULT_VISUAL, validateVisualTile } from "../model/editor-model.js";
import {
    TILESET_GROUPS,
    getVisualTileName,
    groupContainsTile,
    validateTilesetGroups,
} from "../model/tileset-catalog.js";
export function createToolbar(editor, actions) {
    function initializeTilesetPalette() {
        validateTilesetGroups();
        const fragment = document.createDocumentFragment();
        TILESET_GROUPS.forEach((group) => {
            const details = document.createElement("details");
            details.className = "tileset-category";
            details.open = groupContainsTile(group, editor.selectedVisualTile);
            const summary = document.createElement("summary");
            summary.textContent = group.name;
            const grid = document.createElement("div");
            grid.className = "tileset-grid";
            details.append(summary, grid);
            details.addEventListener("toggle", () => {
                if (details.open && grid.childElementCount === 0) populateTilesetCategory(grid, group);
            });
            if (details.open) populateTilesetCategory(grid, group);
            fragment.append(details);
        });
        editor.elements.tilesetCategories.replaceChildren(fragment);
        updateSelectedTileLabel();
    }
    function populateTilesetCategory(grid, group) {
        const fragment = document.createDocumentFragment();
        for (let variant = 0; variant < group.count; variant++) {
            const tileIndex = group.row * TILESET_COLUMNS + group.startColumn + variant;
            const option = document.createElement("button");
            option.type = "button";
            option.className = "tileset-option";
            option.dataset.visualTile = tileIndex;
            option.title = getVisualTileName(tileIndex);
            option.setAttribute("aria-label", option.title);
            option.classList.toggle("selected", tileIndex === editor.selectedVisualTile);
            const preview = document.createElement("canvas");
            preview.width = TILE_SIZE;
            preview.height = TILE_SIZE;
            option.append(preview);
            drawTilesetPreview(preview, tileIndex);
            option.addEventListener("click", () => selectVisualTile(tileIndex));
            fragment.append(option);
        }
        grid.append(fragment);
    }
    function drawTilesetPreview(canvas, tileIndex) {
        const previewContext = canvas.getContext("2d");
        previewContext.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
        if (!editor.tilesetImage.complete || editor.tilesetImage.naturalWidth === 0) return;
        previewContext.imageSmoothingEnabled = false;
        previewContext.drawImage(
            editor.tilesetImage,
            (tileIndex % TILESET_COLUMNS) * TILE_SIZE,
            Math.floor(tileIndex / TILESET_COLUMNS) * TILE_SIZE,
            TILE_SIZE,
            TILE_SIZE,
            0,
            0,
            TILE_SIZE,
            TILE_SIZE,
        );
    }
    function refreshTilesetPreviews() {
        document.querySelectorAll(".tileset-option").forEach((option) => {
            drawTilesetPreview(option.querySelector("canvas"), Number(option.dataset.visualTile));
        });
        actions.updatePropertyInspector();
        actions.render();
    }
    function selectVisualTile(tileIndex) {
        editor.selectedVisualTile = validateVisualTile(tileIndex, DEFAULT_VISUAL[TILE.solid]);
        actions.setTileType("solid");
        document.querySelectorAll(".tileset-option").forEach((option) => {
            option.classList.toggle("selected", Number(option.dataset.visualTile) === editor.selectedVisualTile);
        });
        updateSelectedTileLabel();
    }
    function updateSelectedTileLabel() {
        editor.elements.selectedTileName.textContent = getVisualTileName(editor.selectedVisualTile);
        editor.elements.selectedTileName.title = editor.elements.selectedTileName.textContent;
    }
    function updateToolStatus() {
        const toolNames = {
            brush: "Pinsel",
            rectangle: "Rechteck",
            copy: "Bereich kopieren",
            paste: "Einfügen",
            erase: "Radierer",
            picker: "Pipette",
            inspect: "Eigenschaften",
            pan: "Hand",
        };
        const tileNames = {
            solid: "Fester Block",
            metal: "Metall",
            goal: "Ausgang",
            spawn: "Spawnpunkt",
            door: "Tür",
            switch: "Schalter",
            hazard: "Gefahr",
            vial: "Metallphiole",
            checkpoint: "Checkpoint",
            training: "Trainingsziel",
            guard: "Wache",
        };
        const selectedName =
            editor.activeTile === "solid" ? getVisualTileName(editor.selectedVisualTile) : tileNames[editor.activeTile];
        editor.elements.toolStatus.textContent = `${toolNames[editor.activeTool]} · ${selectedName}`;
    }
    return { initializeTilesetPalette, drawTilesetPreview, refreshTilesetPreviews, selectVisualTile, updateToolStatus };
}
