import { checkAllocation, rasterBytes } from "../model/grid-memory.js";
import { createPlaytest } from "../project/playtest.js";
import { createTileGrid, createVisualGrid } from "../model/editor-model.js";
export function createLevelActions(editor, actions) {
    function clearLevel() {
        if (!window.confirm("Alle Tiles und Objekte dieses Levels entfernen?")) return;
        actions.pushHistory();
        editor.level.tiles = createTileGrid(editor.level.width, editor.level.height);
        editor.level.visuals = createVisualGrid(editor.level.width, editor.level.height);
        editor.level.goalTargets = {};
        editor.level.objectData = {};
        actions.refreshEditor();
    }
    function startPlaytest() {
        try {
            const snapshot = createPlaytest(editor.level, editor.project, editor.projectDefinitions);
            let bytes = 0;
            for (const definition of snapshot.files.values()) bytes += rasterBytes(definition);
            checkAllocation(bytes);
            const frame = document.createElement("iframe");
            frame.title = "Spieltest";
            frame.playtest = snapshot;
            frame.src = "../?test=editor#play";
            frame.addEventListener("load", () => frame.contentWindow?.focus());
            document.getElementById("playtest-name").textContent = editor.level.name;
            editor.testDialog.append(frame);
            editor.testDialog.showModal();
        } catch (error) {
            actions.showToast("Spieltest: " + error.message, true);
        }
    }
    return { clearLevel, startPlaytest };
}
