import { snapshotRows } from "../model/grid-memory.js";
export function createUndoRedo(editor, actions) {
    function snapshot() {
        const previous = editor.history.undo.at(-1);
        return {
            fileName: editor.level.fileName,
            name: editor.level.name,
            width: editor.level.width,
            height: editor.level.height,
            spawn: [...editor.level.spawn],
            tiles: snapshotRows(editor.level.tiles, previous?.tiles),
            visuals: snapshotRows(editor.level.visuals, previous?.visuals),
            goalTargets: { ...editor.level.goalTargets },
            objectData: structuredClone(editor.level.objectData),
        };
    }
    function restore(state) {
        editor.level = {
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
        actions.syncForm();
        actions.refreshEditor();
    }
    function pushHistory() {
        editor.edited = true;
        editor.history.undo.push(snapshot());
        if (editor.history.undo.length > editor.HISTORY_LIMIT) editor.history.undo.shift();
        editor.history.redo.length = 0;
        updateHistoryButtons();
    }
    function undo() {
        const previous = editor.history.undo.pop();
        if (!previous) return;
        editor.history.redo.push(snapshot());
        restore(previous);
        updateHistoryButtons();
    }
    function redo() {
        const next = editor.history.redo.pop();
        if (!next) return;
        editor.history.undo.push(snapshot());
        restore(next);
        updateHistoryButtons();
    }
    function updateHistoryButtons() {
        editor.elements.undo.disabled = editor.history.undo.length === 0;
        editor.elements.redo.disabled = editor.history.redo.length === 0;
    }
    return { pushHistory, undo, redo };
}
