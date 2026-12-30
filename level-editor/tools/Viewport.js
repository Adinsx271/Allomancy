import {
    TILE_SIZE,
    TILE,
    DEFAULT_VISUAL,
    coordinateKey,
    getTypeForTile,
    normalizedRectangle,
} from "../model/editor-model.js";
export function createViewport(editor, actions) {
    function commitRectangle() {
        const rect = normalizedRectangle(editor.gesture.start, editor.gesture.current);
        if (editor.activeTile === "spawn") {
            editor.level.spawn = [editor.gesture.current.x + 0.5, editor.gesture.current.y + 1];
            return;
        }
        const value = TILE[editor.activeTile];
        for (let y = rect.y; y < rect.y + rect.height; y++) {
            actions.rememberRow(y);
            for (let x = rect.x; x < rect.x + rect.width; x++) {
                const key = coordinateKey(x, y);
                if (editor.level.tiles[y][x] === TILE.goal && value !== TILE.goal)
                    delete editor.level.goalTargets[coordinateKey(x, y)];
                if (getTypeForTile(editor.level.tiles[y][x]) !== getTypeForTile(value))
                    delete editor.level.objectData[key];
                editor.level.tiles[y][x] = value;
                editor.level.visuals[y][x] = value === TILE.solid ? editor.selectedVisualTile : DEFAULT_VISUAL[value];
                if (value === TILE.goal) editor.level.goalTargets[key] ??= "";
                if (value >= TILE.metal) actions.ensureObjectData(x, y, getTypeForTile(value));
            }
        }
    }
    function onWheel(event) {
        event.preventDefault();
        const rect = editor.elements.canvas.getBoundingClientRect();
        const mouseX = event.clientX - rect.left;
        const mouseY = event.clientY - rect.top;
        const worldX = (mouseX - editor.view.x) / editor.view.zoom;
        const worldY = (mouseY - editor.view.y) / editor.view.zoom;
        const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
        setZoom(editor.view.zoom * factor, false);
        editor.view.x = mouseX - worldX * editor.view.zoom;
        editor.view.y = mouseY - worldY * editor.view.zoom;
        actions.render();
    }
    function setZoom(value, center = true) {
        const oldZoom = editor.view.zoom;
        editor.view.zoom = Math.max(0.25, Math.min(3, value));
        if (center) {
            const centerX = editor.elements.canvas.clientWidth / 2;
            const centerY = editor.elements.canvas.clientHeight / 2;
            editor.view.x = centerX - ((centerX - editor.view.x) / oldZoom) * editor.view.zoom;
            editor.view.y = centerY - ((centerY - editor.view.y) / oldZoom) * editor.view.zoom;
        }
        editor.elements.zoom.value = Math.round(editor.view.zoom * 100);
        editor.elements.zoomOutput.value = `${Math.round(editor.view.zoom * 100)} %`;
    }
    function fitView() {
        const padding = 50;
        const availableWidth = Math.max(100, editor.elements.canvas.clientWidth - padding * 2);
        const availableHeight = Math.max(100, editor.elements.canvas.clientHeight - padding * 2);
        editor.view.zoom = Math.max(
            0.25,
            Math.min(
                2,
                availableWidth / (editor.level.width * TILE_SIZE),
                availableHeight / (editor.level.height * TILE_SIZE),
            ),
        );
        editor.view.x = (editor.elements.canvas.clientWidth - editor.level.width * TILE_SIZE * editor.view.zoom) / 2;
        editor.view.y = (editor.elements.canvas.clientHeight - editor.level.height * TILE_SIZE * editor.view.zoom) / 2;
        setZoom(editor.view.zoom, false);
        actions.render();
    }
    function setTool(tool) {
        editor.activeTool = tool;
        editor.elements.canvas.dataset.tool = tool;
        document
            .querySelectorAll("button[data-tool]")
            .forEach((button) => button.classList.toggle("active", button.dataset.tool === tool));
        actions.updateToolStatus();
    }
    function setTileType(type) {
        editor.activeTile = type;
        document
            .querySelectorAll("[data-tile]")
            .forEach((button) => button.classList.toggle("active", button.dataset.tile === type));
        actions.updateToolStatus();
    }
    return { commitRectangle, onWheel, setZoom, fitView, setTool, setTileType };
}
