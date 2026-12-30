import { createUndoRedo } from "../../level-editor/history/UndoRedo.js";
import { createBlankLevel } from "../../level-editor/model/editor-model.js";
import { createCanvasTools } from "../../level-editor/tools/CanvasTools.js";
export function historyFixture(width, height) {
    const noop = () => {};
    const editor = {
        level: createBlankLevel("Test", width, height),
        HISTORY_LIMIT: 50,
        history: { undo: [], redo: [] },
        elements: {
            cursorStatus: {},
            undo: {},
            redo: {},
            canvas: {
                focus: noop,
                setPointerCapture: noop,
                getBoundingClientRect: () => ({ left: 0, top: 0 }),
                classList: { remove: noop },
            },
        },
        view: { zoom: 1, x: 0, y: 0 },
        activeTool: "brush",
        activeTile: "solid",
        selectedVisualTile: 42,
    };
    const actions = { syncForm: noop, refreshEditor: noop, render: noop };
    Object.assign(actions, createUndoRedo(editor, actions), createCanvasTools(editor, actions));
    return { editor, actions };
}
