import { createEvents } from "./ui/Events.js";
import { createLevelActions } from "./tools/LevelActions.js";
import { createProjectManager } from "./project/ProjectManager.js";
import { createAutosave } from "./storage/Autosave.js";
import { createImportExport } from "./storage/ImportExport.js";
import { createValidation } from "./project/Validation.js";
import { createObjectList } from "./ui/ObjectList.js";
import { createRefresh } from "./ui/Refresh.js";
import { createLevelForm } from "./model/LevelForm.js";
import { createToolbar } from "./ui/Toolbar.js";
import { createViewport } from "./tools/Viewport.js";
import { createObjectInspector } from "./ui/ObjectInspector.js";
import { createCanvasTools } from "./tools/CanvasTools.js";
import { createEditorRenderer } from "./rendering/EditorRenderer.js";
import { createUndoRedo } from "./history/UndoRedo.js";
import { TILE, DEFAULT_VISUAL, createBlankLevel } from "./model/editor-model.js";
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
const level = createBlankLevel("Neues Level", 48, 24, true);
const activeTool = "brush";
const activeTile = "solid";
const selectedVisualTile = DEFAULT_VISUAL[TILE.solid];
const region = null;
const pointerTile = null;
const inspectedTile = null;
const gesture = null;
const spaceHeld = false;
const toastTimer = null;
const saveTimer = null;
const protectDraft = false;
const edited = false;
const projectEdited = false;
const history = { undo: [], redo: [] };
const view = { x: 42, y: 42, zoom: 1 };
const knownLevelFiles = new Set();
const project = { startLevel: "level-01.json", levels: ["level-01.json"] };
const projectDefinitions = new Map();
const testDialog = document.getElementById("playtest-dialog");
const editor = {
    STORAGE_KEY,
    HISTORY_LIMIT,
    elements,
    context,
    tilesetImage,
    level,
    activeTool,
    activeTile,
    selectedVisualTile,
    region,
    pointerTile,
    inspectedTile,
    gesture,
    spaceHeld,
    toastTimer,
    saveTimer,
    protectDraft,
    edited,
    projectEdited,
    history,
    view,
    knownLevelFiles,
    project,
    projectDefinitions,
    testDialog,
};
const actions = {};
Object.assign(actions, createUndoRedo(editor, actions));
Object.assign(actions, createEditorRenderer(editor, actions));
Object.assign(actions, createCanvasTools(editor, actions));
Object.assign(actions, createObjectInspector(editor, actions));
Object.assign(actions, createViewport(editor, actions));
Object.assign(actions, createToolbar(editor, actions));
Object.assign(actions, createLevelForm(editor, actions));
Object.assign(actions, createRefresh(editor, actions));
Object.assign(actions, createObjectList(editor, actions));
Object.assign(actions, createValidation(editor, actions));
Object.assign(actions, createImportExport(editor, actions));
Object.assign(actions, createAutosave(editor, actions));
Object.assign(actions, createProjectManager(editor, actions));
Object.assign(actions, createLevelActions(editor, actions));
Object.assign(actions, createEvents(editor, actions));
editor.testDialog.addEventListener("cancel", (event) => event.preventDefault());
editor.testDialog.addEventListener("close", () => editor.testDialog.querySelector("iframe")?.remove());
actions.bindEvents();
const restoredAutosave = actions.loadAutosave();
actions.loadLevelSuggestions(!restoredAutosave);
actions.syncForm();
actions.initializeTilesetPalette();
editor.tilesetImage.addEventListener("load", actions.refreshTilesetPreviews);
actions.setTool(editor.activeTool);
actions.setTileType(editor.activeTile);
actions.refreshEditor();
requestAnimationFrame(() => {
    actions.resizeCanvas();
    actions.fitView();
});
