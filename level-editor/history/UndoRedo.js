import { copyRow } from "../model/columns.js";
import { snapshotRows } from "../model/grid-memory.js";
export function createUndoRedo(editor, actions) {
    function snapshot(rows) {
        const previous = editor.history.undo.at(-1);
        return {
            fileName: editor.level.fileName,
            name: editor.level.name,
            width: editor.level.width,
            height: editor.level.height,
            spawn: [...editor.level.spawn],
            rows,
            tiles: rows ? undefined : snapshotRows(editor.level.tiles, previous?.tiles),
            visuals: rows ? undefined : snapshotRows(editor.level.visuals, previous?.visuals),
            goalTargets: { ...editor.level.goalTargets },
            objectData: structuredClone(editor.level.objectData),
        };
    }
    function restore(state) {
        if (state.rows) {
            for (const [y, row] of state.rows) {
                editor.level.tiles[y] = row.tiles;
                editor.level.visuals[y] = row.visuals;
            }
        }
        editor.level = {
            fileName: state.fileName,
            name: state.name,
            width: state.width,
            height: state.height,
            spawn: [...state.spawn],
            tiles: state.rows ? editor.level.tiles : state.tiles.map((row) => copyRow(row)),
            visuals: state.rows ? editor.level.visuals : state.visuals.map((row) => copyRow(row)),
            goalTargets: { ...state.goalTargets },
            objectData: structuredClone(state.objectData),
        };
        actions.syncForm();
        actions.refreshEditor();
    }
    // Ein Strich darf dieselbe Zeile beliebig oft verändern. Nur den Anfangszustand sichern.
    function rememberRow(y) {
        const rows = editor.history.undo.at(-1)?.rows;
        if (rows && !rows.has(y))
            rows.set(y, { tiles: copyRow(editor.level.tiles[y]), visuals: copyRow(editor.level.visuals[y]) });
    }
    function pushHistory() {
        begin();
    }
    function beginRasterEdit() {
        begin(new Map());
    }
    function begin(rows) {
        editor.edited = true;
        editor.history.undo.push(snapshot(rows));
        if (editor.history.undo.length > editor.HISTORY_LIMIT) editor.history.undo.shift();
        editor.history.redo.length = 0;
        updateHistoryButtons();
    }
    function transfer(from, to) {
        const state = from.pop();
        if (!state) return;
        if (editor.gesture?.type === "paint" || editor.gesture?.type === "rectangle") editor.gesture = null;
        // Die gerade ersetzten Zeilen gehören danach ausschließlich dem Gegenstapel.
        const inverse = snapshot(state.rows ? new Map() : undefined);
        if (state.rows)
            for (const y of state.rows.keys()) {
                inverse.rows.set(y, { tiles: editor.level.tiles[y], visuals: editor.level.visuals[y] });
            }
        to.push(inverse);
        restore(state);
        updateHistoryButtons();
    }
    function undo() {
        transfer(editor.history.undo, editor.history.redo);
    }
    function redo() {
        transfer(editor.history.redo, editor.history.undo);
    }
    function updateHistoryButtons() {
        editor.elements.undo.disabled = editor.history.undo.length === 0;
        editor.elements.redo.disabled = editor.history.redo.length === 0;
    }
    return { beginRasterEdit, rememberRow, pushHistory, undo, redo };
}
