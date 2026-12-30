import { checkAllocation, rasterBytes } from "../model/grid-memory.js";
import { LevelCore } from "../../shared/levels/levelModel.js";

import { isValidLevelSize } from "../../shared/levels/levelValidation.js";

import { createBlankLevel, slugify, normalizeLevelFileName } from "../model/editor-model.js";
import { drawConnectionGraph } from "../rendering/project-graph.js";
import { downloadJson } from "../storage/editor-storage.js";
import { loadProject } from "./editor-project.js";
export function createProjectManager(editor, actions) {
    async function loadLevelSuggestions(loadStartLevel) {
        try {
            const loaded = await loadProject("../levels");
            if (editor.projectEdited) return;
            editor.project = loaded.project;
            editor.projectDefinitions.clear();
            loaded.definitions.forEach((definition, fileName) => {
                if (definition) editor.projectDefinitions.set(fileName, definition);
            });
            if (
                loadStartLevel &&
                !editor.edited &&
                !editor.testDialog.open &&
                editor.projectDefinitions.has(editor.project.startLevel)
            ) {
                editor.level = actions.parseDefinition(
                    editor.projectDefinitions.get(editor.project.startLevel),
                    editor.project.startLevel,
                );
                editor.level.fileName = editor.project.startLevel;
                editor.inspectedTile = null;
                actions.syncForm();
                actions.refreshEditor();
                actions.fitView();
                return;
            }
            syncCurrentProjectDefinition();
            updateProjectUI();
        } catch {
            // Beim direkten Öffnen per file:// bleibt eine freie Texteingabe verfügbar.
        }
    }
    function showToast(message, isError = false) {
        clearTimeout(editor.toastTimer);
        editor.elements.toast.textContent = message;
        editor.elements.toast.style.borderColor = isError ? "#a85155" : "";
        editor.elements.toast.style.background = isError ? "#592e35" : "";
        editor.elements.toast.classList.add("visible");
        editor.toastTimer = setTimeout(() => editor.elements.toast.classList.remove("visible"), 2600);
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
            checkAllocation(rasterBytes({ width, height }) + rasterBytes(editor.level));
        } catch (error) {
            event.preventDefault();
            return showToast(error.message, true);
        }
        const floor = document.getElementById("new-floor").checked;
        actions.pushHistory();
        editor.level = createBlankLevel(name, width, height, floor);
        editor.inspectedTile = null;
        editor.level.fileName = normalizeLevelFileName(slugify(editor.level.name) || "level");
        actions.syncForm();
        actions.refreshEditor();
        actions.fitView();
        showToast("Neues Level erstellt");
    }
    function syncCurrentProjectDefinition(definition = actions.serializeLevel()) {
        if (!editor.level.fileName) return;
        editor.projectDefinitions.set(editor.level.fileName, definition);
    }
    function addCurrentLevelToProject() {
        editor.projectEdited = true;
        const fileName = normalizeLevelFileName(editor.elements.currentFile.value);
        editor.level.fileName = fileName;
        if (!editor.project.levels.includes(fileName)) editor.project.levels.push(fileName);
        if (!editor.project.startLevel) editor.project.startLevel = fileName;
        actions.syncForm();
        actions.refreshEditor();
        showToast(`${fileName} zum Projekt hinzugefügt`);
    }
    function removeCurrentLevelFromProject() {
        const fileName = normalizeLevelFileName(editor.elements.currentFile.value);
        if (!editor.project.levels.includes(fileName)) return;
        if (editor.project.levels.length === 1) {
            showToast("Das Projekt benötigt mindestens ein Level", true);
            return;
        }
        editor.projectEdited = true;
        editor.project.levels = editor.project.levels.filter((candidate) => candidate !== fileName);
        editor.projectDefinitions.delete(fileName);
        if (editor.project.startLevel === fileName) editor.project.startLevel = editor.project.levels[0];
        updateProjectUI();
    }
    function loadProjectLevel(fileName) {
        const definition = editor.projectDefinitions.get(fileName);
        if (!definition) {
            showToast(`${fileName} ist noch nicht geladen`, true);
            return;
        }
        let next;
        try {
            next = actions.parseDefinition(definition, fileName);
        } catch (error) {
            showToast(error.message, true);
            return;
        }
        actions.pushHistory();
        editor.level = next;
        editor.level.fileName = fileName;
        editor.inspectedTile = null;
        actions.syncForm();
        actions.refreshEditor();
        actions.fitView();
    }
    function exportManifest() {
        const manifest = LevelCore.normalizeManifest(editor.project);
        downloadJson(manifest, "manifest.json");
        showToast("Manifest exportiert");
    }
    function updateProjectUI() {
        editor.knownLevelFiles.clear();
        editor.project.levels.forEach((fileName) => editor.knownLevelFiles.add(fileName));
        editor.elements.levelFiles.replaceChildren(
            ...editor.project.levels.map((fileName) => {
                const option = document.createElement("option");
                option.value = fileName;
                return option;
            }),
        );
        editor.elements.startLevel.replaceChildren(
            ...editor.project.levels.map((fileName) => {
                const option = document.createElement("option");
                option.value = fileName;
                option.textContent = fileName;
                option.selected = fileName === editor.project.startLevel;
                return option;
            }),
        );
        editor.elements.projectLevelList.replaceChildren(
            ...editor.project.levels.map((fileName) => {
                const button = document.createElement("button");
                button.type = "button";
                button.textContent = `${fileName === editor.project.startLevel ? "▶ " : ""}${fileName}`;
                button.classList.toggle("active", fileName === editor.level.fileName);
                button.addEventListener("click", () => loadProjectLevel(fileName));
                return button;
            }),
        );
        const validation = LevelCore.validateProject(editor.project, editor.projectDefinitions);
        const messages = [
            ...validation.errors.map((message) => ({ message, status: "error" })),
            ...validation.warnings.map((message) => ({ message, status: "warning" })),
        ];
        if (messages.length === 0) messages.push({ message: "Projektverbindungen sind gültig.", status: "valid" });
        editor.elements.projectValidation.replaceChildren(
            ...messages.map(({ message, status }) => {
                const item = document.createElement("li");
                item.textContent = message;
                item.classList.add(status);
                return item;
            }),
        );
        drawConnectionGraph(editor.elements.connectionGraph, editor.project, validation.edges);
    }
    return {
        loadLevelSuggestions,
        showToast,
        createNewLevel,
        syncCurrentProjectDefinition,
        addCurrentLevelToProject,
        removeCurrentLevelFromProject,
        exportManifest,
        updateProjectUI,
    };
}
