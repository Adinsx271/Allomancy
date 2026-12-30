import { checkAllocation, rasterBytes } from "../model/grid-memory.js";
import { getSpawnIssue } from "../../shared/levels/levelValidation.js";

import {
    slugify,
    normalizeLevelFileName,
    serializeLevel as serializeLevelModel,
    parseDefinition as parseDefinitionModel,
} from "../model/editor-model.js";
import { downloadJson } from "./editor-storage.js";
export function createImportExport(editor, actions) {
    function serializeLevel() {
        return serializeLevelModel(editor.level);
    }
    function parseDefinition(definition, fileName = "level.json") {
        return parseDefinitionModel(definition, fileName, (normalized) =>
            checkAllocation(rasterBytes(normalized) + rasterBytes(editor.level)),
        );
    }
    async function importFile(file) {
        try {
            const definition = JSON.parse(await file.text());
            const parsed = parseDefinition(definition, file.name);
            parsed.fileName = file.name;
            actions.pushHistory();
            editor.level = parsed;
            editor.inspectedTile = null;
            actions.syncForm();
            actions.refreshEditor();
            actions.fitView();
            actions.showToast(`${file.name} importiert`);
        } catch (error) {
            actions.showToast(`Import fehlgeschlagen: ${error.message}`, true);
        } finally {
            editor.elements.fileInput.value = "";
        }
    }
    function validatedExport() {
        try {
            return serializeLevel();
        } catch (error) {
            actions.showToast(error.message, true);
            return null;
        }
    }
    function exportLevel() {
        const definition = validatedExport();
        if (!definition) return;
        const issue = getSpawnIssue(definition);
        if (issue) return actions.showToast(issue, true);
        const issues = actions.validateLevel(definition);
        if (
            issues.length > 0 &&
            !window.confirm(`Das Level hat ${issues.length} Validierungsproblem(e). Trotzdem exportieren?`)
        )
            return;
        downloadJson(definition, normalizeLevelFileName(editor.level.fileName || slugify(editor.level.name)));
        actions.showToast("Level exportiert");
    }
    async function copyLevel() {
        const definition = validatedExport();
        if (!definition) return;
        const issue = getSpawnIssue(definition);
        if (issue) return actions.showToast(issue, true);
        const json = JSON.stringify(definition, null, 4);
        try {
            await navigator.clipboard.writeText(json);
            actions.showToast("Level-JSON kopiert");
        } catch {
            actions.showToast("Zwischenablage ist in diesem Browser nicht verfügbar", true);
        }
    }
    return { serializeLevel, parseDefinition, importFile, exportLevel, copyLevel };
}
