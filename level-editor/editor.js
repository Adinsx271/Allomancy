import { checkAllocation, rasterBytes, snapshotRows } from "./model/grid-memory.js";
import { copyRegion, pasteRegion } from "./tools/region.js";
import { createPlaytest } from "./project/playtest.js";
import { GUARD, guardFields, EQUIPMENT } from "../shared/config/config.js";
import { drawBullseye } from "../shared/rendering/trainingTarget.js";
import { drawCheckpoint } from "../shared/rendering/checkpointFlag.js";
import { drawVial } from "../shared/rendering/vial.js";
import { LevelCore, isValidLevelSize, getSpawnIssue } from "../shared/levels/levelModel.js";
import {
    TILE_SIZE,
    TILE,
    TILESET_COLUMNS,
    TILESET_ROWS,
    DEFAULT_VISUAL,
    TILE_NAMES,
    TILE_COLORS,
    createBlankLevel,
    createTileGrid,
    createVisualGrid,
    coordinateKey,
    getTypeForTile,
    normalizedRectangle,
    slugify,
    normalizeLevelFileName,
    renameObject,
    validateVisualTile,
    serializeLevel as serializeLevelModel,
    parseDefinition as parseDefinitionModel,
} from "./model/editor-model.js";
import {
    TILESET_GROUPS,
    getVisualTileName,
    groupContainsTile,
    validateTilesetGroups,
} from "./model/tileset-catalog.js";
import { drawConnectionGraph } from "./rendering/project-graph.js";
import { downloadJson, loadDraft, saveDraft } from "./storage/editor-storage.js";
import { loadProject } from "./project/editor-project.js";
const STORAGE_KEY = "allomancy-level-editor-v1";
const HISTORY_LIMIT = 100;

const elements = {
    canvas: document.getElementById("editor-canvas"),
    viewport: document.getElementById("canvas-viewport"),
    name: document.getElementById("level-name"),
    width: document.getElementById("level-width"),
    height: document.getElementById("level-height"),
    spawnX: document.getElementById("spawn-x"),
    spawnY: document.getElementById("spawn-y"),
    cursorStatus: document.getElementById("cursor-status"),
    toolStatus: document.getElementById("tool-status"),
    saveStatus: document.getElementById("save-status"),
    zoom: document.getElementById("zoom"),
    zoomOutput: document.getElementById("zoom-output"),
    objectList: document.getElementById("object-list"),
    propertyInspector: document.getElementById("property-inspector"),
    validationList: document.getElementById("validation-list"),
    solidCount: document.getElementById("solid-count"),
    metalCount: document.getElementById("metal-count"),
    goalCount: document.getElementById("goal-count"),
    levelFiles: document.getElementById("level-files"),
    currentFile: document.getElementById("current-file"),
    startLevel: document.getElementById("start-level"),
    projectLevelList: document.getElementById("project-level-list"),
    projectValidation: document.getElementById("project-validation"),
    connectionGraph: document.getElementById("connection-graph"),
    selectedTileName: document.getElementById("selected-tile-name"),
    tilesetCategories: document.getElementById("tileset-categories"),
    undo: document.getElementById("undo"),
    redo: document.getElementById("redo"),
    fileInput: document.getElementById("file-input"),
    newDialog: document.getElementById("new-dialog"),
    toast: document.getElementById("toast"),
};
const context = elements.canvas.getContext("2d");
const tilesetImage = new Image();
tilesetImage.src = "../assets/tilesets/Tileset.png";

let level = createBlankLevel("Neues Level", 48, 24, true);
let activeTool = "brush";
let activeTile = "solid";
let selectedVisualTile = DEFAULT_VISUAL[TILE.solid];
let region = null;
let pointerTile = null;
let inspectedTile = null;
let gesture = null;
let spaceHeld = false;
let toastTimer = null;
let saveTimer = null;
let protectDraft = false;
let edited = false;
let projectEdited = false;
const history = { undo: [], redo: [] };
const view = { x: 42, y: 42, zoom: 1 };
const knownLevelFiles = new Set();
let project = { startLevel: "level-01.json", levels: ["level-01.json"] };
const projectDefinitions = new Map();

function snapshot() {
    const previous = history.undo.at(-1);
    return {
        fileName: level.fileName,
        name: level.name,
        width: level.width,
        height: level.height,
        spawn: [...level.spawn],
        tiles: snapshotRows(level.tiles, previous?.tiles),
        visuals: snapshotRows(level.visuals, previous?.visuals),
        goalTargets: { ...level.goalTargets },
        objectData: structuredClone(level.objectData),
    };
}

function restore(state) {
    level = {
        fileName: state.fileName,
        name: state.name,
        width: state.width,
        height: state.height,
        spawn: [...state.spawn],
        tiles: state.tiles.map((row) => [...row]),
        visuals: state.visuals.map((row) => [...row]),
        goalTargets: { ...state.goalTargets },
        objectData: structuredClone(state.objectData),
    };
    syncForm();
    refreshEditor();
}

function pushHistory() {
    edited = true;
    history.undo.push(snapshot());
    if (history.undo.length > HISTORY_LIMIT) history.undo.shift();
    history.redo.length = 0;
    updateHistoryButtons();
}

function undo() {
    const previous = history.undo.pop();
    if (!previous) return;
    history.redo.push(snapshot());
    restore(previous);
    updateHistoryButtons();
}

function redo() {
    const next = history.redo.pop();
    if (!next) return;
    history.undo.push(snapshot());
    restore(next);
    updateHistoryButtons();
}

function updateHistoryButtons() {
    elements.undo.disabled = history.undo.length === 0;
    elements.redo.disabled = history.redo.length === 0;
}

function resizeCanvas() {
    const rect = elements.canvas.getBoundingClientRect();
    const pixelRatio = window.devicePixelRatio || 1;
    elements.canvas.width = Math.max(1, Math.round(rect.width * pixelRatio));
    elements.canvas.height = Math.max(1, Math.round(rect.height * pixelRatio));
    render();
}

function render() {
    const pixelRatio = window.devicePixelRatio || 1;
    const width = elements.canvas.width / pixelRatio;
    const height = elements.canvas.height / pixelRatio;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    drawBackdrop(width, height);

    const size = TILE_SIZE * view.zoom;
    context.save();
    context.translate(view.x, view.y);
    drawLevelBackground(size);
    drawTiles(size);
    if (gesture?.type === "rectangle" && gesture.current) drawRectanglePreview(size);
    if (activeTool === "paste" && region && pointerTile) {
        const { x, y } = pointerTile;
        const fits = isInside(x, y) && isInside(x + region.width - 1, y + region.height - 1);
        context.fillStyle = fits ? "#42ebae44" : "#fe575766";
        context.fillRect(x * size, y * size, region.width * size, region.height * size);
    }
    drawSpawn(size);
    drawGrid(size);
    drawLevelOutline(size);
    if (inspectedTile && isInside(inspectedTile.x, inspectedTile.y)) drawInspectedTile(size);
    if (pointerTile && isInside(pointerTile.x, pointerTile.y)) drawCursor(size);
    context.restore();
}

function drawBackdrop(width, height) {
    context.fillStyle = "#080a0f";
    context.fillRect(0, 0, width, height);
    context.fillStyle = "#0c1018";
    const spacing = 24;
    for (let y = 0; y < height; y += spacing) {
        for (let x = ((y / spacing) % 2) * spacing; x < width; x += spacing * 2) {
            context.fillRect(x, y, 1, 1);
        }
    }
}

function drawLevelBackground(size) {
    context.fillStyle = "#101521";
    context.fillRect(0, 0, level.width * size, level.height * size);
}

function drawTiles(size) {
    const bounds = visibleTileBounds(size);
    for (let y = bounds.top; y <= bounds.bottom; y++) {
        for (let x = bounds.left; x <= bounds.right; x++) {
            const tile = level.tiles[y][x];
            if (tile === TILE.empty) continue;
            const visualTile = level.visuals[y][x] ?? DEFAULT_VISUAL[tile];
            if (tilesetImage.complete && tilesetImage.naturalWidth > 0) {
                const sourceX = (visualTile % TILESET_COLUMNS) * TILE_SIZE;
                const sourceY = Math.floor(visualTile / TILESET_COLUMNS) * TILE_SIZE;
                context.imageSmoothingEnabled = false;
                context.drawImage(tilesetImage, sourceX, sourceY, TILE_SIZE, TILE_SIZE, x * size, y * size, size, size);
            } else {
                const [base, highlight] = TILE_COLORS[tile];
                context.fillStyle = base;
                context.fillRect(x * size, y * size, size, size);
                context.fillStyle = highlight;
                context.fillRect(x * size + size * 0.08, y * size + size * 0.08, size * 0.84, Math.max(2, size * 0.1));
            }
            context.strokeStyle = "#00000055";
            context.strokeRect(x * size + 0.5, y * size + 0.5, size - 1, size - 1);
            if (tile === TILE.guard) {
                context.fillStyle = "#732e30";
                context.fillRect(x * size, y * size, size, size);
                drawObjectSymbol(x, y, size, tile);
            }
            if (tile === TILE.training) drawBullseye(context, (x + 0.5) * size, (y + 0.5) * size, (size * 15) / 32);
            if (tile === TILE.checkpoint) drawCheckpoint(context, x * size, y * size, size, false);
            if (tile === TILE.vial) drawVial(context, x * size, y * size, size);
            if (tile === TILE.metal) drawMetalSymbol(x, y, size);
            if (tile === TILE.goal) drawGoalSymbol(x, y, size);
            if ([TILE.door, TILE.switch, TILE.hazard].includes(tile)) drawObjectSymbol(x, y, size, tile);
        }
    }
}

function drawMetalSymbol(x, y, size) {
    const centerX = (x + 0.5) * size;
    const centerY = (y + 0.54) * size;
    context.strokeStyle = "#d8f6ff";
    context.lineWidth = Math.max(1, size * 0.07);
    context.beginPath();
    context.arc(centerX, centerY, size * 0.22, 0, Math.PI * 2);
    context.moveTo(centerX - size * 0.16, centerY);
    context.lineTo(centerX + size * 0.16, centerY);
    context.stroke();
}

function drawGoalSymbol(x, y, size) {
    context.strokeStyle = "#fff7c7";
    context.lineWidth = Math.max(1, size * 0.065);
    context.strokeRect((x + 0.25) * size, (y + 0.2) * size, size * 0.5, size * 0.66);
    context.beginPath();
    context.arc((x + 0.61) * size, (y + 0.54) * size, Math.max(1.5, size * 0.045), 0, Math.PI * 2);
    context.fillStyle = "#fff7c7";
    context.fill();
}

function drawObjectSymbol(x, y, size, tile) {
    const symbols = { [TILE.guard]: "W", [TILE.door]: "D", [TILE.switch]: "S", [TILE.hazard]: "!" };
    context.fillStyle = tile === TILE.hazard ? "#ff5e58" : "#eaf5ff";
    context.font = `bold ${Math.max(9, size * 0.38)}px system-ui, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(symbols[tile], (x + 0.5) * size, (y + 0.55) * size);
    context.textAlign = "start";
    context.textBaseline = "alphabetic";
}

function drawSpawn(size) {
    const x = level.spawn[0] * size;
    const y = level.spawn[1] * size;
    context.save();
    context.strokeStyle = "#7de391";
    context.fillStyle = "#7de39133";
    context.lineWidth = Math.max(2, size * 0.07);
    context.beginPath();
    context.arc(x, y - size * 0.5, size * 0.28, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.beginPath();
    context.moveTo(x, y - size * 0.22);
    context.lineTo(x, y);
    context.moveTo(x - size * 0.2, y);
    context.lineTo(x + size * 0.2, y);
    context.stroke();
    context.restore();
}

function drawGrid(size) {
    if (size < 8) return;
    context.beginPath();
    context.strokeStyle = size >= 20 ? "#8290aa24" : "#8290aa14";
    context.lineWidth = 1;
    for (let x = 0; x <= level.width; x++) {
        context.moveTo(Math.round(x * size) + 0.5, 0);
        context.lineTo(Math.round(x * size) + 0.5, level.height * size);
    }
    for (let y = 0; y <= level.height; y++) {
        context.moveTo(0, Math.round(y * size) + 0.5);
        context.lineTo(level.width * size, Math.round(y * size) + 0.5);
    }
    context.stroke();
}

function drawLevelOutline(size) {
    context.strokeStyle = "#b9c7df88";
    context.lineWidth = 2;
    context.strokeRect(0, 0, level.width * size, level.height * size);
}

function drawCursor(size) {
    context.fillStyle = "#ffffff18";
    context.strokeStyle = "#ffffffcc";
    context.lineWidth = 2;
    context.fillRect(pointerTile.x * size, pointerTile.y * size, size, size);
    context.strokeRect(pointerTile.x * size + 1, pointerTile.y * size + 1, size - 2, size - 2);
}

function drawInspectedTile(size) {
    context.save();
    context.strokeStyle = "#66c6ff";
    context.lineWidth = Math.max(2, size * 0.08);
    context.setLineDash([Math.max(3, size * 0.16), Math.max(2, size * 0.1)]);
    context.strokeRect(inspectedTile.x * size + 2, inspectedTile.y * size + 2, size - 4, size - 4);
    context.restore();
}

function drawRectanglePreview(size) {
    const rect = normalizedRectangle(gesture.start, gesture.current);
    const tileValue = activeTool === "erase" ? TILE.empty : TILE[activeTile];
    context.fillStyle = tileValue === TILE.empty ? "#ff716b55" : `${TILE_COLORS[tileValue]?.[1] ?? "#ffffff"}66`;
    context.strokeStyle = tileValue === TILE.empty ? "#ff938e" : (TILE_COLORS[tileValue]?.[1] ?? "#ffffff");
    context.lineWidth = 2;
    context.fillRect(rect.x * size, rect.y * size, rect.width * size, rect.height * size);
    context.strokeRect(rect.x * size, rect.y * size, rect.width * size, rect.height * size);
}

function visibleTileBounds(size) {
    const canvasWidth = elements.canvas.clientWidth;
    const canvasHeight = elements.canvas.clientHeight;
    return {
        left: Math.max(0, Math.floor(-view.x / size)),
        top: Math.max(0, Math.floor(-view.y / size)),
        right: Math.min(level.width - 1, Math.ceil((canvasWidth - view.x) / size)),
        bottom: Math.min(level.height - 1, Math.ceil((canvasHeight - view.y) / size)),
    };
}

function screenToTile(clientX, clientY) {
    const rect = elements.canvas.getBoundingClientRect();
    const size = TILE_SIZE * view.zoom;
    return {
        x: Math.floor((clientX - rect.left - view.x) / size),
        y: Math.floor((clientY - rect.top - view.y) / size),
    };
}

function isInside(x, y) {
    return x >= 0 && y >= 0 && x < level.width && y < level.height;
}

function onPointerDown(event) {
    elements.canvas.focus();
    elements.canvas.setPointerCapture(event.pointerId);
    const panRequested = event.button === 1 || spaceHeld || activeTool === "pan";
    if (panRequested) {
        gesture = { type: "pan", startX: event.clientX, startY: event.clientY, viewX: view.x, viewY: view.y };
        elements.canvas.classList.add("panning");
        event.preventDefault();
        return;
    }
    if (![0, 2].includes(event.button)) return;
    pointerTile = screenToTile(event.clientX, event.clientY);
    if (!isInside(pointerTile.x, pointerTile.y)) return;
    const temporaryErase = event.button === 2;
    if (activeTool === "picker" && !temporaryErase) {
        pickTile(pointerTile.x, pointerTile.y);
        return;
    }
    if (activeTool === "inspect") {
        if (!temporaryErase) inspectTile(pointerTile.x, pointerTile.y);
        return;
    }
    if (activeTool === "copy" || activeTool === "paste") {
        if (temporaryErase) {
            setTool("brush");
            return;
        }
        if (activeTool === "copy")
            gesture = { type: "rectangle", copy: true, start: pointerTile, current: pointerTile };
        else if (region) {
            try {
                checkAllocation(rasterBytes(level) + rasterBytes({ width: level.width, height: region.height }));
                const draft = pasteRegion(level, region, pointerTile);
                pushHistory();
                level = draft;
                refreshEditor();
            } catch (error) {
                showToast(error.message, true);
            }
        } else showToast("Zuerst einen Bereich kopieren.", true);
        return;
    }
    pushHistory();
    if (activeTool === "rectangle" && !temporaryErase) {
        gesture = { type: "rectangle", start: pointerTile, current: pointerTile };
    } else {
        gesture = { type: "paint", erase: temporaryErase || activeTool === "erase", last: null };
        paintAt(pointerTile.x, pointerTile.y, gesture.erase);
    }
    render();
}

function onPointerMove(event) {
    pointerTile = screenToTile(event.clientX, event.clientY);
    elements.cursorStatus.textContent = isInside(pointerTile.x, pointerTile.y)
        ? `Tile: ${pointerTile.x}, ${pointerTile.y}`
        : "Tile: außerhalb";
    if (!gesture) {
        render();
        return;
    }
    if (gesture.type === "pan") {
        view.x = gesture.viewX + event.clientX - gesture.startX;
        view.y = gesture.viewY + event.clientY - gesture.startY;
    } else if (gesture.type === "paint" && isInside(pointerTile.x, pointerTile.y)) {
        paintAt(pointerTile.x, pointerTile.y, gesture.erase);
    } else if (gesture.type === "rectangle") {
        gesture.current = {
            x: Math.max(0, Math.min(level.width - 1, pointerTile.x)),
            y: Math.max(0, Math.min(level.height - 1, pointerTile.y)),
        };
    }
    render();
}

function onPointerUp(event) {
    if (gesture?.copy) {
        const rect = normalizedRectangle(gesture.start, gesture.current);
        gesture = null;
        if (event.type !== "pointercancel") {
            try {
                checkAllocation(rect.width * rect.height * 96);
                region = copyRegion(level, rect);
                setTool("paste");
                showToast(rect.width + " × " + rect.height + " kopiert. Zum Einfügen klicken.");
            } catch (error) {
                showToast(error.message, true);
            }
        }
        render();
        return;
    }
    if (gesture?.type === "rectangle") commitRectangle();
    const changed = gesture && gesture.type !== "pan";
    gesture = null;
    elements.canvas.classList.remove("panning");
    if (changed) refreshEditor();
    else render();
}

function paintAt(x, y, erase) {
    const key = `${x},${y}`;
    if (gesture?.last === key) return;
    if (gesture) gesture.last = key;
    if (erase) {
        level.tiles[y][x] = TILE.empty;
        level.visuals[y][x] = null;
        delete level.goalTargets[coordinateKey(x, y)];
        delete level.objectData[coordinateKey(x, y)];
    } else if (activeTile === "spawn") {
        level.spawn = [x + 0.5, y + 1];
    } else {
        setTile(x, y, TILE[activeTile]);
    }
}

function setTile(x, y, value) {
    const key = coordinateKey(x, y);
    const previousType = getTypeForTile(level.tiles[y][x]);
    const nextType = getTypeForTile(value);
    if (level.tiles[y][x] === TILE.goal && value !== TILE.goal) delete level.goalTargets[key];
    if (previousType !== nextType) delete level.objectData[key];
    level.tiles[y][x] = value;
    level.visuals[y][x] = value === TILE.solid ? selectedVisualTile : DEFAULT_VISUAL[value];
    if (value === TILE.goal) level.goalTargets[key] ??= "";
    if (value >= TILE.metal) ensureObjectData(x, y, nextType);
}

function ensureObjectData(x, y, type) {
    const key = coordinateKey(x, y);
    const existing = level.objectData[key];
    if (existing?.type === type) return existing;
    const data = { type, id: createObjectId(type) };
    if (type === "switch") data.targetDoor = "";
    if (type === "door") data.open = false;
    if (type === "hazard") data.damage = 1;
    level.objectData[key] = data;
    return data;
}

function createObjectId(type) {
    const usedIds = new Set(Object.values(level.objectData).map((data) => data.id));
    let suffix = 1;
    while (usedIds.has(`${type}-${suffix}`)) suffix++;
    return `${type}-${suffix}`;
}

function pickTile(x, y) {
    const value = level.tiles[y][x];
    if (value === TILE.empty) {
        setTool("erase");
    } else {
        const type = Object.keys(TILE).find((name) => TILE[name] === value);
        if (value === TILE.solid) selectVisualTile(level.visuals[y][x] ?? DEFAULT_VISUAL[value]);
        setTileType(type);
        setTool("brush");
    }
    showToast(`${TILE_NAMES[value]} ausgewählt`);
}

function inspectTile(x, y) {
    inspectedTile = { x, y };
    updatePropertyInspector();
    render();
}

function updatePropertyInspector() {
    if (!inspectedTile || !isInside(inspectedTile.x, inspectedTile.y)) {
        inspectedTile = null;
        const message = document.createElement("p");
        message.className = "inspector-empty";
        message.textContent = "Eigenschaften-Werkzeug wählen und ein Feld anklicken.";
        elements.propertyInspector.replaceChildren(message);
        return;
    }

    const { x, y } = inspectedTile;
    const value = level.tiles[y][x];
    const type = getTypeForTile(value);
    const typeLabels = getInspectorTypeLabels();
    const fragment = document.createDocumentFragment();
    const summary = document.createElement("p");
    summary.className = "inspector-summary";
    const title = document.createElement("strong");
    title.textContent = typeLabels[type];
    summary.append(title, document.createTextNode(" bei " + x + ", " + y));
    fragment.append(summary, createInspectorTypeField(type, x, y));

    if (value !== TILE.empty) {
        const visualTile = level.visuals[y][x] ?? DEFAULT_VISUAL[value];
        fragment.append(createInspectorPreview(visualTile));
        fragment.append(
            createObjectField(
                "Tileset-Index",
                visualTile,
                (inputValue) => {
                    const tileIndex = Number(inputValue);
                    if (!Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex >= TILESET_COLUMNS * TILESET_ROWS) {
                        showToast("Der Tileset-Index muss zwischen 0 und 639 liegen", true);
                        return;
                    }
                    level.visuals[y][x] = tileIndex;
                },
                { type: "number", min: 0, max: TILESET_COLUMNS * TILESET_ROWS - 1, step: 1 },
            ),
        );

        const collision = document.createElement("p");
        collision.className = "inspector-summary";
        const objectData = value >= TILE.metal ? ensureObjectData(x, y, type) : null;
        const isSolid = type === "solid" || type === "metal" || (type === "door" && !objectData.open);
        collision.textContent = "Kollision: " + (isSolid ? "solide" : "passierbar");
        fragment.append(collision);

        if (objectData) appendObjectProperties(fragment, objectData, type, x, y);
    }

    const actions = document.createElement("div");
    actions.className = "inspector-actions";
    const clearSelection = document.createElement("button");
    clearSelection.type = "button";
    clearSelection.textContent = "Auswahl aufheben";
    clearSelection.addEventListener("click", () => {
        inspectedTile = null;
        updatePropertyInspector();
        render();
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "danger";
    remove.textContent = "Feld leeren";
    remove.disabled = value === TILE.empty;
    remove.addEventListener("click", () => {
        pushHistory();
        setTile(x, y, TILE.empty);
        refreshEditor();
    });
    actions.append(clearSelection, remove);
    fragment.append(actions);
    elements.propertyInspector.replaceChildren(fragment);
}

function getInspectorTypeLabels() {
    return {
        empty: "Leer",
        solid: "Fester Block",
        metal: "Metallblock",
        goal: "Ausgang",
        door: "Tür",
        switch: "Schalter",
        hazard: "Gefahr",
        vial: "Metallphiole",
        checkpoint: "Checkpoint",
        training: "Trainingsziel",
        guard: "Wache",
    };
}

function createInspectorTypeField(type, x, y) {
    const label = document.createElement("label");
    label.textContent = "Typ";
    const select = document.createElement("select");
    for (const [value, name] of Object.entries(getInspectorTypeLabels())) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = name;
        option.selected = value === type;
        select.append(option);
    }
    select.addEventListener("change", () => {
        pushHistory();
        setTile(x, y, TILE[select.value]);
        refreshEditor();
    });
    label.append(select);
    return label;
}

function createInspectorPreview(tileIndex) {
    const preview = document.createElement("div");
    preview.className = "inspector-preview";
    const canvas = document.createElement("canvas");
    canvas.width = TILE_SIZE;
    canvas.height = TILE_SIZE;
    drawTilesetPreview(canvas, tileIndex);
    const description = document.createElement("span");
    description.textContent = getVisualTileName(tileIndex);
    preview.append(canvas, description);
    return preview;
}

function guardSettings(data) {
    const labels = {
        bodyMass: "Körpermasse",
        armorMetal: "Metall der Rüstung",
        armorMass: "Rüstungsmasse",
        weaponMetal: "Metall der Waffe",
        weaponMass: "Waffenmasse",
        grip: "Haltekraft",
        pickupRange: "Aufnahme (px)",
        unarmedDamage: "Faustschaden",
        health: "Lebenspunkte",
        sight: "Sicht (px)",
        pursuit: "Verfolgung (px)",
        reach: "Reichweite (px)",
        windup: "Vorbereitung (s)",
        damage: "Schaden",
        recovery: "Pause (s)",
        patrolTiles: "Radius (Felder)",
    };
    const details = document.createElement("details");
    const heading = document.createElement("summary");
    heading.textContent = "Wachenwerte";
    details.append(heading);
    for (const [key, label] of [
        ["armorMetal", "Metallrüstung"],
        ["weaponMetal", "Metallwaffe"],
    ]) {
        details.append(
            createObjectCheckbox(label, data[key] !== undefined, (enabled) => {
                if (enabled) {
                    if (key === "weaponMetal" && (data.damage ?? GUARD.damage) <= 1)
                        return showToast("Waffenschaden muss mindestens 2 betragen.", true);
                    data[key] = EQUIPMENT[key];
                    if (key === "weaponMetal")
                        data.unarmedDamage = Math.min(
                            data.unarmedDamage ?? EQUIPMENT.unarmedDamage,
                            (data.damage ?? GUARD.damage) - 1,
                        );
                } else delete data[key];
            }),
        );
    }
    for (const key of guardFields(data)) {
        const integer = ["health", "damage", "unarmedDamage", "patrolTiles"].includes(key);
        const min = key === "patrolTiles" ? 0 : integer ? 1 : 0.01;
        details.append(
            createObjectField(
                labels[key],
                data[key] ?? EQUIPMENT[key] ?? GUARD[key],
                (value) => {
                    const next = Number(value);
                    if (!value || !Number.isFinite(next) || next < min || (integer && !Number.isSafeInteger(next))) {
                        showToast("Ungültiger Wert für " + labels[key], true);
                        return;
                    }
                    const settings = { ...GUARD, ...data, [key]: next };
                    if (
                        settings.weaponMetal !== undefined &&
                        (settings.unarmedDamage ?? EQUIPMENT.unarmedDamage) >= settings.damage
                    )
                        return showToast("Faustschaden muss geringer sein.", true);
                    if (settings.reach > settings.sight || settings.sight > settings.pursuit) {
                        showToast(
                            "Reichweite ≤ Sicht ≤ Verfolgung. Bitte die Werte in passender Reihenfolge ändern.",
                            true,
                        );
                        return;
                    }
                    data[key] = next;
                },
                { type: "number", min, step: integer ? 1 : 0.01 },
            ),
        );
    }
    return details;
}

function changeId(key, value, type) {
    try {
        renameObject(level, key, value || createObjectId(type));
    } catch (error) {
        showToast(error.message, true);
    }
}

function metalField(data) {
    return createObjectField(
        "Metallmenge",
        data.metalAmount ?? 1,
        (value) => {
            const amount = Number(value);
            if (!Number.isFinite(amount) || amount <= 0) return showToast("Die Metallmenge muss positiv sein.", true);
            data.metalAmount = amount;
        },
        { type: "number", step: "any", min: 0 },
    );
}

function appendObjectProperties(fragment, objectData, type, x, y) {
    if (type === "metal") fragment.append(metalField(objectData));
    if (type === "guard") fragment.append(guardSettings(objectData));
    const key = coordinateKey(x, y);
    fragment.append(
        createObjectField("Objekt-ID", objectData.id, (value) => {
            changeId(key, value, type);
        }),
    );
    if (type === "goal") {
        fragment.append(
            createObjectField(
                "Folgelevel",
                level.goalTargets[key] ?? "",
                (value) => {
                    level.goalTargets[key] = value;
                },
                { list: "level-files", placeholder: "leer = Spielende" },
            ),
        );
    } else if (type === "switch") {
        fragment.append(
            createObjectField(
                "Zieltür-ID",
                objectData.targetDoor ?? "",
                (value) => {
                    level.objectData[key].targetDoor = value;
                },
                { placeholder: "door-1" },
            ),
        );
    } else if (type === "door") {
        fragment.append(
            createObjectCheckbox("Anfangs geöffnet", objectData.open, (checked) => {
                level.objectData[key].open = checked;
            }),
        );
    } else if (type === "hazard") {
        fragment.append(
            createObjectField(
                "Schaden",
                objectData.damage ?? 1,
                (value) => {
                    level.objectData[key].damage = Math.max(0, Number(value) || 1);
                },
                { type: "number", min: 0, step: 1 },
            ),
        );
    }
}

function commitRectangle() {
    const rect = normalizedRectangle(gesture.start, gesture.current);
    if (activeTile === "spawn") {
        level.spawn = [gesture.current.x + 0.5, gesture.current.y + 1];
        return;
    }
    const value = TILE[activeTile];
    for (let y = rect.y; y < rect.y + rect.height; y++) {
        for (let x = rect.x; x < rect.x + rect.width; x++) {
            const key = coordinateKey(x, y);
            if (level.tiles[y][x] === TILE.goal && value !== TILE.goal) delete level.goalTargets[coordinateKey(x, y)];
            if (getTypeForTile(level.tiles[y][x]) !== getTypeForTile(value)) delete level.objectData[key];
            level.tiles[y][x] = value;
            level.visuals[y][x] = value === TILE.solid ? selectedVisualTile : DEFAULT_VISUAL[value];
            if (value === TILE.goal) level.goalTargets[key] ??= "";
            if (value >= TILE.metal) ensureObjectData(x, y, getTypeForTile(value));
        }
    }
}

function onWheel(event) {
    event.preventDefault();
    const rect = elements.canvas.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;
    const worldX = (mouseX - view.x) / view.zoom;
    const worldY = (mouseY - view.y) / view.zoom;
    const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
    setZoom(view.zoom * factor, false);
    view.x = mouseX - worldX * view.zoom;
    view.y = mouseY - worldY * view.zoom;
    render();
}

function setZoom(value, center = true) {
    const oldZoom = view.zoom;
    view.zoom = Math.max(0.25, Math.min(3, value));
    if (center) {
        const centerX = elements.canvas.clientWidth / 2;
        const centerY = elements.canvas.clientHeight / 2;
        view.x = centerX - ((centerX - view.x) / oldZoom) * view.zoom;
        view.y = centerY - ((centerY - view.y) / oldZoom) * view.zoom;
    }
    elements.zoom.value = Math.round(view.zoom * 100);
    elements.zoomOutput.value = `${Math.round(view.zoom * 100)} %`;
}

function fitView() {
    const padding = 50;
    const availableWidth = Math.max(100, elements.canvas.clientWidth - padding * 2);
    const availableHeight = Math.max(100, elements.canvas.clientHeight - padding * 2);
    view.zoom = Math.max(
        0.25,
        Math.min(2, availableWidth / (level.width * TILE_SIZE), availableHeight / (level.height * TILE_SIZE)),
    );
    view.x = (elements.canvas.clientWidth - level.width * TILE_SIZE * view.zoom) / 2;
    view.y = (elements.canvas.clientHeight - level.height * TILE_SIZE * view.zoom) / 2;
    setZoom(view.zoom, false);
    render();
}

function setTool(tool) {
    activeTool = tool;
    elements.canvas.dataset.tool = tool;
    document
        .querySelectorAll("button[data-tool]")
        .forEach((button) => button.classList.toggle("active", button.dataset.tool === tool));
    updateToolStatus();
}

function setTileType(type) {
    activeTile = type;
    document
        .querySelectorAll("[data-tile]")
        .forEach((button) => button.classList.toggle("active", button.dataset.tile === type));
    updateToolStatus();
}

function initializeTilesetPalette() {
    validateTilesetGroups();
    const fragment = document.createDocumentFragment();
    TILESET_GROUPS.forEach((group) => {
        const details = document.createElement("details");
        details.className = "tileset-category";
        details.open = groupContainsTile(group, selectedVisualTile);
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
    elements.tilesetCategories.replaceChildren(fragment);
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
        option.classList.toggle("selected", tileIndex === selectedVisualTile);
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
    if (!tilesetImage.complete || tilesetImage.naturalWidth === 0) return;
    previewContext.imageSmoothingEnabled = false;
    previewContext.drawImage(
        tilesetImage,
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
    updatePropertyInspector();
    render();
}

function selectVisualTile(tileIndex) {
    selectedVisualTile = validateVisualTile(tileIndex, DEFAULT_VISUAL[TILE.solid]);
    setTileType("solid");
    document.querySelectorAll(".tileset-option").forEach((option) => {
        option.classList.toggle("selected", Number(option.dataset.visualTile) === selectedVisualTile);
    });
    updateSelectedTileLabel();
}

function updateSelectedTileLabel() {
    elements.selectedTileName.textContent = getVisualTileName(selectedVisualTile);
    elements.selectedTileName.title = elements.selectedTileName.textContent;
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
    const selectedName = activeTile === "solid" ? getVisualTileName(selectedVisualTile) : tileNames[activeTile];
    elements.toolStatus.textContent = `${toolNames[activeTool]} · ${selectedName}`;
}

function resizeLevel() {
    const width = elements.width.valueAsNumber;
    const height = elements.height.valueAsNumber;
    if (!isValidLevelSize(width, height)) return showToast("Ungültige Levelgröße", true);
    if (width === level.width && height === level.height) return;
    try {
        checkAllocation(rasterBytes({ width, height }) + rasterBytes(level));
    } catch (error) {
        syncForm();
        return showToast(error.message, true);
    }
    pushHistory();
    const tiles = createTileGrid(width, height);
    const visuals = createVisualGrid(width, height);
    for (let y = 0; y < Math.min(height, level.height); y++) {
        for (let x = 0; x < Math.min(width, level.width); x++) {
            tiles[y][x] = level.tiles[y][x];
            visuals[y][x] = level.visuals[y][x];
        }
    }
    level.width = width;
    level.height = height;
    level.tiles = tiles;
    level.visuals = visuals;
    level.goalTargets = Object.fromEntries(
        Object.entries(level.goalTargets).filter(([key]) => {
            const [x, y] = key.split(",").map(Number);
            return x >= 0 && y >= 0 && x < width && y < height && tiles[y][x] === TILE.goal;
        }),
    );
    level.objectData = Object.fromEntries(
        Object.entries(level.objectData).filter(([key]) => {
            const [x, y] = key.split(",").map(Number);
            return x >= 0 && y >= 0 && x < width && y < height && tiles[y][x] >= TILE.metal;
        }),
    );
    if (level.spawn[0] >= width) level.spawn[0] = width - 0.5;
    level.spawn[1] = Math.max(0, Math.min(height, level.spawn[1]));
    syncForm();
    refreshEditor();
    fitView();
}

function applySpawnFromForm() {
    const x = elements.spawnX.valueAsNumber;
    const y = elements.spawnY.valueAsNumber;
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x >= level.width || y < 0 || y > level.height)
        return showToast("Ungültiger Spawnpunkt", true);
    pushHistory();
    level.spawn = [x, y];
    syncForm();
    refreshEditor();
}

function syncForm() {
    elements.name.value = level.name;
    elements.width.value = level.width;
    elements.height.value = level.height;
    elements.spawnX.value = level.spawn[0];
    elements.spawnY.value = level.spawn[1];
    elements.spawnX.max = level.width - 0.01;
    elements.spawnY.max = level.height;
    elements.currentFile.value = level.fileName;
}

function refreshEditor() {
    updateStats();
    updateObjectList();
    updatePropertyInspector();
    let definition;
    try {
        definition = serializeLevel();
    } catch (error) {
        clearTimeout(saveTimer);
        elements.saveStatus.textContent = "Ungültiger Entwurf";
        elements.validationList.textContent = error.message;
        projectDefinitions.delete(level.fileName);
        updateProjectUI();
        render();
        return;
    }
    updateValidation(definition);
    syncCurrentProjectDefinition(definition);
    updateProjectUI();
    scheduleSave();
    render();
}

function updateStats() {
    const counts = countTiles();
    elements.solidCount.textContent = counts[TILE.solid];
    elements.metalCount.textContent = counts[TILE.metal];
    elements.goalCount.textContent = counts[TILE.goal];
}

function countTiles() {
    const counts = Array(Object.keys(TILE).length).fill(0);
    for (const row of level.tiles) for (const tile of row) counts[tile]++;
    return counts;
}

function getObjects() {
    const objects = [{ type: "spawn", x: level.spawn[0], y: level.spawn[1] }];
    for (let y = 0; y < level.height; y++) {
        for (let x = 0; x < level.width; x++) {
            const value = level.tiles[y][x];
            if (value < TILE.metal) continue;
            const type = getTypeForTile(value);
            const data = ensureObjectData(x, y, type);
            objects.push({
                ...data,
                type,
                x,
                y,
                targetLevel: type === "goal" ? (level.goalTargets[coordinateKey(x, y)] ?? "") : undefined,
            });
        }
    }
    return objects;
}

function updateObjectList() {
    const names = {
        spawn: "Spawn",
        metal: "Metall",
        goal: "Ausgang",
        door: "Tür",
        switch: "Schalter",
        hazard: "Gefahr",
        vial: "Metallphiole",
        checkpoint: "Checkpoint",
        training: "Trainingsziel",
        guard: "Wache",
    };
    const objects = getObjects();
    elements.objectList.replaceChildren(
        ...objects.map((object) => {
            const entry = document.createElement("div");
            entry.className = "object-entry";
            const text = document.createElement("span");
            text.textContent = `${names[object.type]} · ${object.x}, ${object.y}`;
            const content = document.createElement("span");
            content.className = "object-content";
            content.append(text);
            if (object.type !== "spawn") {
                content.append(
                    createObjectField("ID", object.id, (value) => {
                        changeId(coordinateKey(object.x, object.y), value, object.type);
                    }),
                );
            }
            if (object.type === "metal")
                content.append(metalField(level.objectData[coordinateKey(object.x, object.y)]));
            if (object.type === "guard")
                content.append(guardSettings(level.objectData[coordinateKey(object.x, object.y)]));
            if (object.type === "goal") {
                content.append(
                    createObjectField(
                        "Folgelevel",
                        object.targetLevel,
                        (value) => {
                            level.goalTargets[coordinateKey(object.x, object.y)] = value;
                        },
                        { list: "level-files", placeholder: "leer = Spielende" },
                    ),
                );
            } else if (object.type === "switch") {
                content.append(
                    createObjectField(
                        "Zieltür-ID",
                        object.targetDoor ?? "",
                        (value) => {
                            level.objectData[coordinateKey(object.x, object.y)].targetDoor = value;
                        },
                        { placeholder: "door-1" },
                    ),
                );
            } else if (object.type === "door") {
                content.append(
                    createObjectCheckbox("Anfangs geöffnet", object.open, (checked) => {
                        level.objectData[coordinateKey(object.x, object.y)].open = checked;
                    }),
                );
            } else if (object.type === "hazard") {
                content.append(
                    createObjectField(
                        "Schaden",
                        object.damage ?? 1,
                        (value) => {
                            level.objectData[coordinateKey(object.x, object.y)].damage = Math.max(
                                0,
                                Number(value) || 1,
                            );
                        },
                        { type: "number" },
                    ),
                );
            }
            const actions = document.createElement("span");
            actions.className = "object-actions";
            const locate = document.createElement("button");
            locate.type = "button";
            locate.textContent = "Zeigen";
            locate.addEventListener("click", () => centerOn(object.x, object.y));
            actions.append(locate);
            if (object.type !== "spawn") {
                const remove = document.createElement("button");
                remove.type = "button";
                remove.textContent = "×";
                remove.title = "Objekt entfernen";
                remove.addEventListener("click", () => {
                    pushHistory();
                    level.tiles[object.y][object.x] = TILE.empty;
                    level.visuals[object.y][object.x] = null;
                    delete level.goalTargets[coordinateKey(object.x, object.y)];
                    delete level.objectData[coordinateKey(object.x, object.y)];
                    refreshEditor();
                });
                actions.append(remove);
            }
            entry.append(content, actions);
            return entry;
        }),
    );
}

function createObjectField(labelText, value, applyValue, options = {}) {
    const label = document.createElement("label");
    label.textContent = labelText;
    const input = document.createElement("input");
    input.type = options.type ?? "text";
    input.value = value;
    if (options.list) input.setAttribute("list", options.list);
    if (options.placeholder) input.placeholder = options.placeholder;
    if (options.min !== undefined) input.min = options.min;
    if (options.max !== undefined) input.max = options.max;
    if (options.step !== undefined) input.step = options.step;
    input.addEventListener("change", () => {
        pushHistory();
        applyValue(input.value.trim());
        refreshEditor();
    });
    label.append(input);
    return label;
}

function createObjectCheckbox(labelText, checked, applyValue) {
    const label = document.createElement("label");
    label.className = "checkbox";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = Boolean(checked);
    input.addEventListener("change", () => {
        pushHistory();
        applyValue(input.checked);
        refreshEditor();
    });
    label.append(input, labelText);
    return label;
}

function centerOn(tileX, tileY) {
    view.x = elements.canvas.clientWidth / 2 - (tileX + 0.5) * TILE_SIZE * view.zoom;
    view.y = elements.canvas.clientHeight / 2 - (tileY + 0.5) * TILE_SIZE * view.zoom;
    render();
}

function validateLevel(definition) {
    const issues = [];
    const counts = countTiles();
    if (!level.name.trim()) issues.push("Der Levelname fehlt.");
    if (counts[TILE.goal] === 0) issues.push("Es wurde noch kein Ausgang gesetzt.");
    for (const [key, targetLevel] of Object.entries(level.goalTargets)) {
        if (targetLevel && knownLevelFiles.size > 0 && !knownLevelFiles.has(targetLevel)) {
            issues.push(`Ausgang bei ${key} verweist auf ein unbekanntes Folgelevel: ${targetLevel}`);
        }
    }
    const objects = getObjects().filter((object) => object.type !== "spawn");
    const ids = objects.map((object) => object.id);
    if (new Set(ids).size !== ids.length) issues.push("Objekt-IDs müssen innerhalb eines Levels eindeutig sein.");
    const doorIds = new Set(objects.filter((object) => object.type === "door").map((object) => object.id));
    for (const object of objects.filter((candidate) => candidate.type === "switch")) {
        if (object.targetDoor && !doorIds.has(object.targetDoor))
            issues.push(`Schalter ${object.id} verweist auf eine unbekannte Tür.`);
    }
    const spawnIssue = getSpawnIssue(definition);
    if (spawnIssue) issues.push(spawnIssue);
    return issues;
}

function updateValidation(definition) {
    const issues = validateLevel(definition);
    const messages = issues.length > 0 ? issues : ["Level ist bereit zum Export."];
    elements.validationList.replaceChildren(
        ...messages.map((message) => {
            const item = document.createElement("li");
            item.textContent = message;
            item.classList.toggle("valid", issues.length === 0);
            return item;
        }),
    );
}

function serializeLevel() {
    return serializeLevelModel(level);
}

function parseDefinition(definition, fileName = "level.json") {
    return parseDefinitionModel(definition, fileName, (normalized) =>
        checkAllocation(rasterBytes(normalized) + rasterBytes(level)),
    );
}
async function importFile(file) {
    try {
        const definition = JSON.parse(await file.text());
        const parsed = parseDefinition(definition, file.name);
        parsed.fileName = file.name;
        pushHistory();
        level = parsed;
        inspectedTile = null;
        syncForm();
        refreshEditor();
        fitView();
        showToast(`${file.name} importiert`);
    } catch (error) {
        showToast(`Import fehlgeschlagen: ${error.message}`, true);
    } finally {
        elements.fileInput.value = "";
    }
}

function validatedExport() {
    try {
        return serializeLevel();
    } catch (error) {
        showToast(error.message, true);
        return null;
    }
}
function exportLevel() {
    const definition = validatedExport();
    if (!definition) return;
    const issue = getSpawnIssue(definition);
    if (issue) return showToast(issue, true);
    const issues = validateLevel(definition);
    if (
        issues.length > 0 &&
        !window.confirm(`Das Level hat ${issues.length} Validierungsproblem(e). Trotzdem exportieren?`)
    )
        return;
    downloadJson(definition, normalizeLevelFileName(level.fileName || slugify(level.name)));
    showToast("Level exportiert");
}

async function copyLevel() {
    const definition = validatedExport();
    if (!definition) return;
    const issue = getSpawnIssue(definition);
    if (issue) return showToast(issue, true);
    const json = JSON.stringify(definition, null, 4);
    try {
        await navigator.clipboard.writeText(json);
        showToast("Level-JSON kopiert");
    } catch {
        showToast("Zwischenablage ist in diesem Browser nicht verfügbar", true);
    }
}
function scheduleSave() {
    if (protectDraft) {
        elements.saveStatus.textContent = "Entwurf geschützt · bitte exportieren";
        return;
    }
    elements.saveStatus.textContent = "Ungespeicherte Änderung";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        try {
            saveDraft(STORAGE_KEY, {
                fileName: level.fileName,
                definition: serializeLevel(),
            });
            elements.saveStatus.textContent = "Lokal gespeichert";
        } catch {
            elements.saveStatus.textContent = "Lokales Speichern fehlgeschlagen";
        }
    }, 250);
}

function loadAutosave() {
    try {
        const stored = loadDraft(STORAGE_KEY);
        if (!stored) return false;
        const saved = JSON.parse(stored);
        const definition = saved.definition ?? saved;
        level = parseDefinition(definition, saved.fileName);
        if (saved.definition && saved.fileName) level.fileName = normalizeLevelFileName(saved.fileName);
        showToast("Lokalen Entwurf wiederhergestellt");
        return true;
    } catch {
        protectDraft = true;
        showToast("Lokaler Entwurf nicht lesbar. Automatisches Speichern deaktiviert.", true);
        return false;
    }
}

async function loadLevelSuggestions(loadStartLevel) {
    try {
        const loaded = await loadProject("../levels");
        if (projectEdited) return;
        project = loaded.project;
        projectDefinitions.clear();
        loaded.definitions.forEach((definition, fileName) => {
            if (definition) projectDefinitions.set(fileName, definition);
        });
        if (loadStartLevel && !edited && !testDialog.open && projectDefinitions.has(project.startLevel)) {
            level = parseDefinition(projectDefinitions.get(project.startLevel), project.startLevel);
            level.fileName = project.startLevel;
            inspectedTile = null;
            syncForm();
            refreshEditor();
            fitView();
            return;
        }
        syncCurrentProjectDefinition();
        updateProjectUI();
    } catch {
        // Beim direkten Öffnen per file:// bleibt eine freie Texteingabe verfügbar.
    }
}

function showToast(message, isError = false) {
    clearTimeout(toastTimer);
    elements.toast.textContent = message;
    elements.toast.style.borderColor = isError ? "#a85155" : "";
    elements.toast.style.background = isError ? "#592e35" : "";
    elements.toast.classList.add("visible");
    toastTimer = setTimeout(() => elements.toast.classList.remove("visible"), 2600);
}

function createNewLevel(event) {
    const name = document.getElementById("new-name").value;
    const width = document.getElementById("new-width").valueAsNumber;
    const height = document.getElementById("new-height").valueAsNumber;
    if (!isValidLevelSize(width, height)) {
        event.preventDefault();
        return showToast("Ungültige Levelgröße", true);
    }
    try {
        checkAllocation(rasterBytes({ width, height }) + rasterBytes(level));
    } catch (error) {
        event.preventDefault();
        return showToast(error.message, true);
    }
    const floor = document.getElementById("new-floor").checked;
    pushHistory();
    level = createBlankLevel(name, width, height, floor);
    inspectedTile = null;
    level.fileName = normalizeLevelFileName(slugify(level.name) || "level");
    syncForm();
    refreshEditor();
    fitView();
    showToast("Neues Level erstellt");
}
function syncCurrentProjectDefinition(definition = serializeLevel()) {
    if (!level.fileName) return;
    projectDefinitions.set(level.fileName, definition);
}

function addCurrentLevelToProject() {
    projectEdited = true;
    const fileName = normalizeLevelFileName(elements.currentFile.value);
    level.fileName = fileName;
    if (!project.levels.includes(fileName)) project.levels.push(fileName);
    if (!project.startLevel) project.startLevel = fileName;
    syncForm();
    refreshEditor();
    showToast(`${fileName} zum Projekt hinzugefügt`);
}

function removeCurrentLevelFromProject() {
    const fileName = normalizeLevelFileName(elements.currentFile.value);
    if (!project.levels.includes(fileName)) return;
    if (project.levels.length === 1) {
        showToast("Das Projekt benötigt mindestens ein Level", true);
        return;
    }
    projectEdited = true;
    project.levels = project.levels.filter((candidate) => candidate !== fileName);
    projectDefinitions.delete(fileName);
    if (project.startLevel === fileName) project.startLevel = project.levels[0];
    updateProjectUI();
}

function loadProjectLevel(fileName) {
    const definition = projectDefinitions.get(fileName);
    if (!definition) {
        showToast(`${fileName} ist noch nicht geladen`, true);
        return;
    }
    let next;
    try {
        next = parseDefinition(definition, fileName);
    } catch (error) {
        showToast(error.message, true);
        return;
    }
    pushHistory();
    level = next;
    level.fileName = fileName;
    inspectedTile = null;
    syncForm();
    refreshEditor();
    fitView();
}

function exportManifest() {
    const manifest = LevelCore.normalizeManifest(project);
    downloadJson(manifest, "manifest.json");
    showToast("Manifest exportiert");
}

function updateProjectUI() {
    knownLevelFiles.clear();
    project.levels.forEach((fileName) => knownLevelFiles.add(fileName));
    elements.levelFiles.replaceChildren(
        ...project.levels.map((fileName) => {
            const option = document.createElement("option");
            option.value = fileName;
            return option;
        }),
    );
    elements.startLevel.replaceChildren(
        ...project.levels.map((fileName) => {
            const option = document.createElement("option");
            option.value = fileName;
            option.textContent = fileName;
            option.selected = fileName === project.startLevel;
            return option;
        }),
    );
    elements.projectLevelList.replaceChildren(
        ...project.levels.map((fileName) => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = `${fileName === project.startLevel ? "▶ " : ""}${fileName}`;
            button.classList.toggle("active", fileName === level.fileName);
            button.addEventListener("click", () => loadProjectLevel(fileName));
            return button;
        }),
    );
    const validation = LevelCore.validateProject(project, projectDefinitions);
    const messages = [
        ...validation.errors.map((message) => ({ message, status: "error" })),
        ...validation.warnings.map((message) => ({ message, status: "warning" })),
    ];
    if (messages.length === 0) messages.push({ message: "Projektverbindungen sind gültig.", status: "valid" });
    elements.projectValidation.replaceChildren(
        ...messages.map(({ message, status }) => {
            const item = document.createElement("li");
            item.textContent = message;
            item.classList.add(status);
            return item;
        }),
    );
    drawConnectionGraph(elements.connectionGraph, project, validation.edges);
}
function clearLevel() {
    if (!window.confirm("Alle Tiles und Objekte dieses Levels entfernen?")) return;
    pushHistory();
    level.tiles = createTileGrid(level.width, level.height);
    level.visuals = createVisualGrid(level.width, level.height);
    level.goalTargets = {};
    level.objectData = {};
    refreshEditor();
}

const testDialog = document.getElementById("playtest-dialog");
testDialog.addEventListener("cancel", (event) => event.preventDefault());
testDialog.addEventListener("close", () => testDialog.querySelector("iframe")?.remove());
function startPlaytest() {
    try {
        const snapshot = createPlaytest(level, project, projectDefinitions);
        let bytes = 0;
        for (const definition of snapshot.files.values()) bytes += rasterBytes(definition);
        checkAllocation(bytes);
        const frame = document.createElement("iframe");
        frame.title = "Spieltest";
        frame.playtest = snapshot;
        frame.src = "../?test=editor#play";
        frame.addEventListener("load", () => frame.contentWindow?.focus());
        document.getElementById("playtest-name").textContent = level.name;
        testDialog.append(frame);
        testDialog.showModal();
    } catch (error) {
        showToast("Spieltest: " + error.message, true);
    }
}

function onKeyDown(event) {
    if (testDialog.open) return;
    const editingField = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
    if (event.code === "Space" && !editingField) {
        spaceHeld = true;
        event.preventDefault();
    }
    if (editingField || elements.newDialog.open) return;
    if ((event.ctrlKey || event.metaKey) && event.code === "KeyZ") {
        event.preventDefault();
        event.shiftKey ? redo() : undo();
        return;
    }
    if ((event.ctrlKey || event.metaKey) && event.code === "KeyY") {
        event.preventDefault();
        redo();
        return;
    }
    if ((event.ctrlKey || event.metaKey) && event.code === "KeyS") {
        event.preventDefault();
        exportLevel();
        return;
    }
    if (event.code === "Escape" && ["copy", "paste"].includes(activeTool)) {
        gesture = null;
        setTool("brush");
        render();
        return;
    }
    const tools = {
        KeyC: "copy",
        KeyV: "paste",
        KeyB: "brush",
        KeyR: "rectangle",
        KeyE: "erase",
        KeyI: "picker",
        KeyP: "inspect",
        KeyH: "pan",
    };
    const tiles = {
        Digit1: "solid",
        Digit2: "metal",
        Digit3: "goal",
        Digit4: "spawn",
        Digit5: "door",
        Digit6: "switch",
        Digit7: "hazard",
        Digit8: "vial",
        Digit9: "training",
        Digit0: "guard",
    };
    if (tools[event.code] && !event.ctrlKey && !event.metaKey) setTool(tools[event.code]);
    if (tiles[event.code]) setTileType(tiles[event.code]);
    if (event.code === "KeyF") fitView();
}

function bindEvents() {
    elements.canvas.addEventListener("pointerdown", onPointerDown);
    elements.canvas.addEventListener("pointermove", onPointerMove);
    elements.canvas.addEventListener("pointerup", onPointerUp);
    elements.canvas.addEventListener("pointercancel", onPointerUp);
    elements.canvas.addEventListener("pointerleave", () => {
        if (!gesture) {
            pointerTile = null;
            elements.cursorStatus.textContent = "Tile: –";
            render();
        }
    });
    elements.canvas.addEventListener("wheel", onWheel, { passive: false });
    elements.canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    document
        .querySelectorAll("button[data-tool]")
        .forEach((button) => button.addEventListener("click", () => setTool(button.dataset.tool)));
    document
        .querySelectorAll("[data-tile]")
        .forEach((button) => button.addEventListener("click", () => setTileType(button.dataset.tile)));
    elements.undo.addEventListener("click", undo);
    elements.redo.addEventListener("click", redo);
    document.getElementById("fit-view").addEventListener("click", fitView);
    document.getElementById("resize-level").addEventListener("click", resizeLevel);
    document.getElementById("apply-spawn").addEventListener("click", applySpawnFromForm);
    document.getElementById("clear-level").addEventListener("click", clearLevel);
    document.getElementById("new-level").addEventListener("click", () => elements.newDialog.showModal());
    elements.newDialog.querySelector("form").addEventListener("submit", (event) => {
        if (event.submitter?.id === "confirm-new") createNewLevel(event);
    });
    document.getElementById("import-level").addEventListener("click", () => elements.fileInput.click());
    document.getElementById("playtest").addEventListener("click", startPlaytest);
    document.getElementById("export-level").addEventListener("click", exportLevel);
    document.getElementById("copy-level").addEventListener("click", copyLevel);
    document.getElementById("export-manifest").addEventListener("click", exportManifest);
    document.getElementById("add-project-level").addEventListener("click", addCurrentLevelToProject);
    document.getElementById("remove-project-level").addEventListener("click", removeCurrentLevelFromProject);
    elements.startLevel.addEventListener("change", () => {
        projectEdited = true;
        project.startLevel = elements.startLevel.value;
        updateProjectUI();
    });
    elements.fileInput.addEventListener(
        "change",
        () => elements.fileInput.files[0] && importFile(elements.fileInput.files[0]),
    );
    elements.name.addEventListener("change", () => {
        pushHistory();
        level.name = elements.name.value.trim() || "Unbenanntes Level";
        syncForm();
        refreshEditor();
    });
    elements.zoom.addEventListener("input", () => {
        setZoom(Number(elements.zoom.value) / 100);
        render();
    });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", (event) => {
        if (event.code === "Space") spaceHeld = false;
    });
    window.addEventListener("blur", () => {
        spaceHeld = false;
        gesture = null;
        elements.canvas.classList.remove("panning");
    });
    elements.viewport.addEventListener("dragover", (event) => {
        event.preventDefault();
        elements.viewport.classList.add("dragging");
    });
    elements.viewport.addEventListener("dragleave", () => elements.viewport.classList.remove("dragging"));
    elements.viewport.addEventListener("drop", (event) => {
        event.preventDefault();
        elements.viewport.classList.remove("dragging");
        const file = [...event.dataTransfer.files].find((candidate) => candidate.name.endsWith(".json"));
        if (file) importFile(file);
    });
    new ResizeObserver(resizeCanvas).observe(elements.viewport);
}

bindEvents();
const restoredAutosave = loadAutosave();
loadLevelSuggestions(!restoredAutosave);
syncForm();
initializeTilesetPalette();
tilesetImage.addEventListener("load", refreshTilesetPreviews);
setTool(activeTool);
setTileType(activeTile);
refreshEditor();
requestAnimationFrame(() => {
    resizeCanvas();
    fitView();
});
