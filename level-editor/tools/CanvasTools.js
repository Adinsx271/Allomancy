import { checkAllocation, rasterBytes } from "../model/grid-memory.js";
import { copyRegion, pasteRegion } from "./region.js";
import {
    TILE_SIZE,
    TILE,
    DEFAULT_VISUAL,
    TILE_NAMES,
    coordinateKey,
    getTypeForTile,
    normalizedRectangle,
} from "../model/editor-model.js";
export function createCanvasTools(editor, actions) {
    function screenToTile(clientX, clientY) {
        const rect = editor.elements.canvas.getBoundingClientRect();
        const size = TILE_SIZE * editor.view.zoom;
        return {
            x: Math.floor((clientX - rect.left - editor.view.x) / size),
            y: Math.floor((clientY - rect.top - editor.view.y) / size),
        };
    }
    function isInside(x, y) {
        return x >= 0 && y >= 0 && x < editor.level.width && y < editor.level.height;
    }
    function onPointerDown(event) {
        editor.elements.canvas.focus();
        editor.elements.canvas.setPointerCapture(event.pointerId);
        const panRequested = event.button === 1 || editor.spaceHeld || editor.activeTool === "pan";
        if (panRequested) {
            editor.gesture = {
                type: "pan",
                startX: event.clientX,
                startY: event.clientY,
                viewX: editor.view.x,
                viewY: editor.view.y,
            };
            editor.elements.canvas.classList.add("panning");
            event.preventDefault();
            return;
        }
        if (![0, 2].includes(event.button)) return;
        editor.pointerTile = screenToTile(event.clientX, event.clientY);
        if (!isInside(editor.pointerTile.x, editor.pointerTile.y)) return;
        const temporaryErase = event.button === 2;
        if (editor.activeTool === "picker" && !temporaryErase) {
            pickTile(editor.pointerTile.x, editor.pointerTile.y);
            return;
        }
        if (editor.activeTool === "inspect") {
            if (!temporaryErase) inspectTile(editor.pointerTile.x, editor.pointerTile.y);
            return;
        }
        if (editor.activeTool === "copy" || editor.activeTool === "paste") {
            if (temporaryErase) {
                actions.setTool("brush");
                return;
            }
            if (editor.activeTool === "copy")
                editor.gesture = {
                    type: "rectangle",
                    copy: true,
                    start: editor.pointerTile,
                    current: editor.pointerTile,
                };
            else if (editor.region) {
                try {
                    checkAllocation(
                        rasterBytes(editor.level) +
                            rasterBytes({ width: editor.level.width, height: editor.region.height }),
                    );
                    const draft = pasteRegion(editor.level, editor.region, editor.pointerTile);
                    actions.beginRasterEdit();
                    for (let i = 0; i < editor.region.height; i++) actions.rememberRow(editor.pointerTile.y + i);
                    editor.level = draft;
                    actions.refreshEditor();
                } catch (error) {
                    actions.showToast(error.message, true);
                }
            } else actions.showToast("Zuerst einen Bereich kopieren.", true);
            return;
        }
        actions.beginRasterEdit();
        if (editor.activeTool === "rectangle" && !temporaryErase) {
            editor.gesture = { type: "rectangle", start: editor.pointerTile, current: editor.pointerTile };
        } else {
            editor.gesture = { type: "paint", erase: temporaryErase || editor.activeTool === "erase", last: null };
            paintAt(editor.pointerTile.x, editor.pointerTile.y, editor.gesture.erase);
        }
        actions.render();
    }
    function onPointerMove(event) {
        editor.pointerTile = screenToTile(event.clientX, event.clientY);
        editor.elements.cursorStatus.textContent = isInside(editor.pointerTile.x, editor.pointerTile.y)
            ? `Tile: ${editor.pointerTile.x}, ${editor.pointerTile.y}`
            : "Tile: außerhalb";
        if (!editor.gesture) {
            actions.render();
            return;
        }
        if (editor.gesture.type === "pan") {
            editor.view.x = editor.gesture.viewX + event.clientX - editor.gesture.startX;
            editor.view.y = editor.gesture.viewY + event.clientY - editor.gesture.startY;
        } else if (editor.gesture.type === "paint" && isInside(editor.pointerTile.x, editor.pointerTile.y)) {
            paintAt(editor.pointerTile.x, editor.pointerTile.y, editor.gesture.erase);
        } else if (editor.gesture.type === "rectangle") {
            editor.gesture.current = {
                x: Math.max(0, Math.min(editor.level.width - 1, editor.pointerTile.x)),
                y: Math.max(0, Math.min(editor.level.height - 1, editor.pointerTile.y)),
            };
        }
        actions.render();
    }
    function onPointerUp(event) {
        if (editor.gesture?.copy) {
            const rect = normalizedRectangle(editor.gesture.start, editor.gesture.current);
            editor.gesture = null;
            if (event.type !== "pointercancel") {
                try {
                    checkAllocation(rect.width * rect.height * 96);
                    editor.region = copyRegion(editor.level, rect);
                    actions.setTool("paste");
                    actions.showToast(rect.width + " × " + rect.height + " kopiert. Zum Einfügen klicken.");
                } catch (error) {
                    actions.showToast(error.message, true);
                }
            }
            actions.render();
            return;
        }
        if (editor.gesture?.type === "rectangle") actions.commitRectangle();
        const changed = editor.gesture && editor.gesture.type !== "pan";
        editor.gesture = null;
        editor.elements.canvas.classList.remove("panning");
        if (changed) actions.refreshEditor();
        else actions.render();
    }
    function paintAt(x, y, erase) {
        const key = `${x},${y}`;
        if (editor.gesture?.last === key) return;
        if (editor.gesture) editor.gesture.last = key;
        actions.rememberRow(y);
        if (erase) {
            if (x < editor.level.tiles[y].length) editor.level.tiles[y][x] = TILE.empty;
            if (x < editor.level.visuals[y].length) editor.level.visuals[y][x] = null;
            delete editor.level.goalTargets[coordinateKey(x, y)];
            delete editor.level.objectData[coordinateKey(x, y)];
        } else if (editor.activeTile === "spawn") {
            editor.level.spawn = [x + 0.5, y + 1];
        } else {
            setTile(x, y, TILE[editor.activeTile]);
        }
    }
    function setTile(x, y, value) {
        const key = coordinateKey(x, y);
        const previousType = getTypeForTile(editor.level.tiles[y][x]);
        const nextType = getTypeForTile(value);
        if (editor.level.tiles[y][x] === TILE.goal && value !== TILE.goal) delete editor.level.goalTargets[key];
        if (previousType !== nextType) delete editor.level.objectData[key];
        editor.level.tiles[y][x] = value;
        editor.level.visuals[y][x] = value === TILE.solid ? editor.selectedVisualTile : DEFAULT_VISUAL[value];
        if (value === TILE.goal) editor.level.goalTargets[key] ??= "";
        if (value >= TILE.metal) ensureObjectData(x, y, nextType);
    }
    function ensureObjectData(x, y, type) {
        const key = coordinateKey(x, y);
        const existing = editor.level.objectData[key];
        if (existing?.type === type) return existing;
        const data = { type, id: createObjectId(type) };
        if (type === "switch") data.targetDoor = "";
        if (type === "door") data.open = false;
        if (type === "hazard") data.damage = 1;
        editor.level.objectData[key] = data;
        return data;
    }
    function createObjectId(type) {
        const usedIds = new Set(Object.values(editor.level.objectData).map((data) => data.id));
        let suffix = 1;
        while (usedIds.has(`${type}-${suffix}`)) suffix++;
        return `${type}-${suffix}`;
    }
    function pickTile(x, y) {
        const value = editor.level.tiles[y][x] ?? TILE.empty;
        if (value === TILE.empty) {
            actions.setTool("erase");
        } else {
            const type = Object.keys(TILE).find((name) => TILE[name] === value);
            if (value === TILE.solid) actions.selectVisualTile(editor.level.visuals[y][x] ?? DEFAULT_VISUAL[value]);
            actions.setTileType(type);
            actions.setTool("brush");
        }
        actions.showToast(`${TILE_NAMES[value]} ausgewählt`);
    }
    function inspectTile(x, y) {
        editor.inspectedTile = { x, y };
        actions.updatePropertyInspector();
        actions.render();
    }
    return { isInside, onPointerDown, onPointerMove, onPointerUp, setTile, ensureObjectData, createObjectId };
}
