import { drawBullseye } from "../../shared/rendering/trainingTarget.js";
import { drawCheckpoint } from "../../shared/rendering/checkpointFlag.js";
import { drawVial } from "../../shared/rendering/vial.js";
import {
    TILE_SIZE,
    TILE,
    TILESET_COLUMNS,
    DEFAULT_VISUAL,
    TILE_COLORS,
    normalizedRectangle,
} from "../model/editor-model.js";
export function createEditorRenderer(editor, actions) {
    function resizeCanvas() {
        const rect = editor.elements.canvas.getBoundingClientRect();
        const pixelRatio = window.devicePixelRatio || 1;
        editor.elements.canvas.width = Math.max(1, Math.round(rect.width * pixelRatio));
        editor.elements.canvas.height = Math.max(1, Math.round(rect.height * pixelRatio));
        render();
    }
    function render() {
        const pixelRatio = window.devicePixelRatio || 1;
        const width = editor.elements.canvas.width / pixelRatio;
        const height = editor.elements.canvas.height / pixelRatio;
        editor.context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        editor.context.clearRect(0, 0, width, height);
        drawBackdrop(width, height);

        const size = TILE_SIZE * editor.view.zoom;
        editor.context.save();
        editor.context.translate(editor.view.x, editor.view.y);
        drawLevelBackground(size);
        drawTiles(size);
        if (editor.gesture?.type === "rectangle" && editor.gesture.current) drawRectanglePreview(size);
        if (editor.activeTool === "paste" && editor.region && editor.pointerTile) {
            const { x, y } = editor.pointerTile;
            const fits =
                actions.isInside(x, y) && actions.isInside(x + editor.region.width - 1, y + editor.region.height - 1);
            editor.context.fillStyle = fits ? "#42ebae44" : "#fe575766";
            editor.context.fillRect(x * size, y * size, editor.region.width * size, editor.region.height * size);
        }
        drawSpawn(size);
        drawGrid(size);
        drawLevelOutline(size);
        if (editor.inspectedTile && actions.isInside(editor.inspectedTile.x, editor.inspectedTile.y))
            drawInspectedTile(size);
        if (editor.pointerTile && actions.isInside(editor.pointerTile.x, editor.pointerTile.y)) drawCursor(size);
        editor.context.restore();
    }
    function drawBackdrop(width, height) {
        editor.context.fillStyle = "#080a0f";
        editor.context.fillRect(0, 0, width, height);
        editor.context.fillStyle = "#0c1018";
        const spacing = 24;
        for (let y = 0; y < height; y += spacing) {
            for (let x = ((y / spacing) % 2) * spacing; x < width; x += spacing * 2) {
                editor.context.fillRect(x, y, 1, 1);
            }
        }
    }
    function drawLevelBackground(size) {
        editor.context.fillStyle = "#101521";
        editor.context.fillRect(0, 0, editor.level.width * size, editor.level.height * size);
    }
    function drawTiles(size) {
        const bounds = visibleTileBounds(size);
        for (let y = bounds.top; y <= bounds.bottom; y++) {
            for (let x = bounds.left; x <= bounds.right; x++) {
                const tile = editor.level.tiles[y][x] ?? TILE.empty;
                if (tile === TILE.empty) continue;
                const visualTile = editor.level.visuals[y][x] ?? DEFAULT_VISUAL[tile];
                if (editor.tilesetImage.complete && editor.tilesetImage.naturalWidth > 0) {
                    const sourceX = (visualTile % TILESET_COLUMNS) * TILE_SIZE;
                    const sourceY = Math.floor(visualTile / TILESET_COLUMNS) * TILE_SIZE;
                    editor.context.imageSmoothingEnabled = false;
                    editor.context.drawImage(
                        editor.tilesetImage,
                        sourceX,
                        sourceY,
                        TILE_SIZE,
                        TILE_SIZE,
                        x * size,
                        y * size,
                        size,
                        size,
                    );
                } else {
                    const [base, highlight] = TILE_COLORS[tile];
                    editor.context.fillStyle = base;
                    editor.context.fillRect(x * size, y * size, size, size);
                    editor.context.fillStyle = highlight;
                    editor.context.fillRect(
                        x * size + size * 0.08,
                        y * size + size * 0.08,
                        size * 0.84,
                        Math.max(2, size * 0.1),
                    );
                }
                editor.context.strokeStyle = "#00000055";
                editor.context.strokeRect(x * size + 0.5, y * size + 0.5, size - 1, size - 1);
                if (tile === TILE.guard) {
                    editor.context.fillStyle = "#732e30";
                    editor.context.fillRect(x * size, y * size, size, size);
                    drawObjectSymbol(x, y, size, tile);
                }
                if (tile === TILE.training)
                    drawBullseye(editor.context, (x + 0.5) * size, (y + 0.5) * size, (size * 15) / 32);
                if (tile === TILE.checkpoint) drawCheckpoint(editor.context, x * size, y * size, size, false);
                if (tile === TILE.vial) drawVial(editor.context, x * size, y * size, size);
                if (tile === TILE.metal) drawMetalSymbol(x, y, size);
                if (tile === TILE.goal) drawGoalSymbol(x, y, size);
                if ([TILE.door, TILE.switch, TILE.hazard].includes(tile)) drawObjectSymbol(x, y, size, tile);
            }
        }
    }
    function drawMetalSymbol(x, y, size) {
        const centerX = (x + 0.5) * size;
        const centerY = (y + 0.54) * size;
        editor.context.strokeStyle = "#d8f6ff";
        editor.context.lineWidth = Math.max(1, size * 0.07);
        editor.context.beginPath();
        editor.context.arc(centerX, centerY, size * 0.22, 0, Math.PI * 2);
        editor.context.moveTo(centerX - size * 0.16, centerY);
        editor.context.lineTo(centerX + size * 0.16, centerY);
        editor.context.stroke();
    }
    function drawGoalSymbol(x, y, size) {
        editor.context.strokeStyle = "#fff7c7";
        editor.context.lineWidth = Math.max(1, size * 0.065);
        editor.context.strokeRect((x + 0.25) * size, (y + 0.2) * size, size * 0.5, size * 0.66);
        editor.context.beginPath();
        editor.context.arc((x + 0.61) * size, (y + 0.54) * size, Math.max(1.5, size * 0.045), 0, Math.PI * 2);
        editor.context.fillStyle = "#fff7c7";
        editor.context.fill();
    }
    function drawObjectSymbol(x, y, size, tile) {
        const symbols = { [TILE.guard]: "W", [TILE.door]: "D", [TILE.switch]: "S", [TILE.hazard]: "!" };
        editor.context.fillStyle = tile === TILE.hazard ? "#ff5e58" : "#eaf5ff";
        editor.context.font = `bold ${Math.max(9, size * 0.38)}px system-ui, sans-serif`;
        editor.context.textAlign = "center";
        editor.context.textBaseline = "middle";
        editor.context.fillText(symbols[tile], (x + 0.5) * size, (y + 0.55) * size);
        editor.context.textAlign = "start";
        editor.context.textBaseline = "alphabetic";
    }
    function drawSpawn(size) {
        const x = editor.level.spawn[0] * size;
        const y = editor.level.spawn[1] * size;
        editor.context.save();
        editor.context.strokeStyle = "#7de391";
        editor.context.fillStyle = "#7de39133";
        editor.context.lineWidth = Math.max(2, size * 0.07);
        editor.context.beginPath();
        editor.context.arc(x, y - size * 0.5, size * 0.28, 0, Math.PI * 2);
        editor.context.fill();
        editor.context.stroke();
        editor.context.beginPath();
        editor.context.moveTo(x, y - size * 0.22);
        editor.context.lineTo(x, y);
        editor.context.moveTo(x - size * 0.2, y);
        editor.context.lineTo(x + size * 0.2, y);
        editor.context.stroke();
        editor.context.restore();
    }
    function drawGrid(size) {
        if (size < 8) return;
        editor.context.beginPath();
        editor.context.strokeStyle = size >= 20 ? "#8290aa24" : "#8290aa14";
        editor.context.lineWidth = 1;
        const { left, right, top, bottom } = visibleTileBounds(size);
        for (let x = left; x <= right + 1; x++) {
            editor.context.moveTo(Math.round(x * size) + 0.5, 0);
            editor.context.lineTo(Math.round(x * size) + 0.5, editor.level.height * size);
        }
        for (let y = top; y <= bottom + 1; y++) {
            editor.context.moveTo(0, Math.round(y * size) + 0.5);
            editor.context.lineTo(editor.level.width * size, Math.round(y * size) + 0.5);
        }
        editor.context.stroke();
    }
    function drawLevelOutline(size) {
        editor.context.strokeStyle = "#b9c7df88";
        editor.context.lineWidth = 2;
        editor.context.strokeRect(0, 0, editor.level.width * size, editor.level.height * size);
    }
    function drawCursor(size) {
        editor.context.fillStyle = "#ffffff18";
        editor.context.strokeStyle = "#ffffffcc";
        editor.context.lineWidth = 2;
        editor.context.fillRect(editor.pointerTile.x * size, editor.pointerTile.y * size, size, size);
        editor.context.strokeRect(editor.pointerTile.x * size + 1, editor.pointerTile.y * size + 1, size - 2, size - 2);
    }
    function drawInspectedTile(size) {
        editor.context.save();
        editor.context.strokeStyle = "#66c6ff";
        editor.context.lineWidth = Math.max(2, size * 0.08);
        editor.context.setLineDash([Math.max(3, size * 0.16), Math.max(2, size * 0.1)]);
        editor.context.strokeRect(
            editor.inspectedTile.x * size + 2,
            editor.inspectedTile.y * size + 2,
            size - 4,
            size - 4,
        );
        editor.context.restore();
    }
    function drawRectanglePreview(size) {
        const rect = normalizedRectangle(editor.gesture.start, editor.gesture.current);
        const tileValue = editor.activeTool === "erase" ? TILE.empty : TILE[editor.activeTile];
        editor.context.fillStyle =
            tileValue === TILE.empty ? "#ff716b55" : `${TILE_COLORS[tileValue]?.[1] ?? "#ffffff"}66`;
        editor.context.strokeStyle = tileValue === TILE.empty ? "#ff938e" : (TILE_COLORS[tileValue]?.[1] ?? "#ffffff");
        editor.context.lineWidth = 2;
        editor.context.fillRect(rect.x * size, rect.y * size, rect.width * size, rect.height * size);
        editor.context.strokeRect(rect.x * size, rect.y * size, rect.width * size, rect.height * size);
    }
    function visibleTileBounds(size) {
        const canvasWidth = editor.elements.canvas.clientWidth;
        const canvasHeight = editor.elements.canvas.clientHeight;
        return {
            left: Math.max(0, Math.floor(-editor.view.x / size)),
            top: Math.max(0, Math.floor(-editor.view.y / size)),
            right: Math.min(editor.level.width - 1, Math.ceil((canvasWidth - editor.view.x) / size)),
            bottom: Math.min(editor.level.height - 1, Math.ceil((canvasHeight - editor.view.y) / size)),
        };
    }
    return { resizeCanvas, render };
}
