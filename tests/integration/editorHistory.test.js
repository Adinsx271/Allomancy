import test from "node:test";
import assert from "node:assert/strict";
import { historyFixture } from "../fixtures/historyFixture.js";
import { createViewport } from "../../level-editor/tools/Viewport.js";
import { createLevelForm } from "../../level-editor/model/LevelForm.js";
import { TILE_SIZE } from "../../level-editor/model/editor-model.js";

function setup() {
    const { editor, actions } = historyFixture(24, 16);
    const { commitRectangle } = createViewport(editor, actions);
    Object.assign(actions, {
        commitRectangle,
        fitView() {},
        setTool(tool) {
            editor.activeTool = tool;
        },
        showToast(message, error) {
            if (error) assert.fail(message);
        },
    });
    function stroke(tool, ...points) {
        editor.activeTool = tool;
        const events = points.map(([x, y]) => ({ clientX: x * TILE_SIZE, clientY: y * TILE_SIZE, button: 0 }));
        actions.onPointerDown(events[0]);
        for (const event of events.slice(1)) actions.onPointerMove(event);
        actions.onPointerUp(events.at(-1));
    }
    return { editor, actions, stroke };
}

test("Pinsel und Radierer sichern jede berührte Zeile einmal und lassen andere Zeilen unangetastet", () => {
    const { editor, actions, stroke } = setup();
    const before = structuredClone(editor.level);
    const row = editor.level.tiles[0];
    stroke("brush", [1, 1], [2, 1], [2, 3], [3, 1]);
    assert.equal(editor.history.undo[0].rows.size, 2);
    const painted = structuredClone(editor.level);
    stroke("erase", [1, 1], [2, 3]);
    const erased = structuredClone(editor.level);
    for (let i = 0; i < 2; i++) {
        actions.undo();
        assert.deepEqual(editor.level, painted);
        actions.undo();
        assert.deepEqual(editor.level, before);
        actions.redo();
        assert.deepEqual(editor.level, painted);
        actions.redo();
        assert.deepEqual(editor.level, erased);
    }
    assert.equal(editor.level.tiles[0], row);
    actions.undo();
    stroke("brush", [4, 4]);
    assert.equal(editor.history.redo.length, 0);
});
test("Auswahl bleibt ohne Eintrag, Kopie und Löschen der Quelle erhalten IDs beim Rücklauf", () => {
    const { editor, actions, stroke } = setup();
    editor.activeTile = "door";
    stroke("brush", [1, 1]);
    const source = structuredClone(editor.level);
    stroke("copy", [1, 1], [2, 2]);
    assert.equal(editor.history.undo.length, 1);
    stroke("paste", [10, 10]);
    const pasted = structuredClone(editor.level);
    assert.notEqual(pasted.objectData["1,1"].id, pasted.objectData["10,10"].id);
    stroke("erase", [1, 1]);
    const moved = structuredClone(editor.level);
    actions.undo();
    assert.deepEqual(editor.level, pasted);
    actions.undo();
    assert.deepEqual(editor.level, source);
    actions.redo();
    actions.redo();
    assert.deepEqual(editor.level, moved);
});
test("Rechteck, Größenänderung und neuer Strich überqueren die vollständige Sicherung in beide Richtungen", () => {
    const { editor, actions, stroke } = setup();
    const before = structuredClone(editor.level);
    stroke("rectangle", [20, 10], [23, 14]);
    const rect = structuredClone(editor.level);
    assert.equal(rect.tiles[14][23], 1);
    for (const key of ["name", "width", "height", "spawnX", "spawnY", "currentFile"])
        editor.elements[key] = { valueAsNumber: 12 };
    createLevelForm(editor, actions).resizeLevel();
    const small = structuredClone(editor.level);
    assert.equal(small.width, 12);
    stroke("brush", [1, 1]);
    const after = structuredClone(editor.level);
    for (const value of [small, rect, before]) {
        actions.undo();
        assert.deepEqual(editor.level, value);
    }
    for (const value of [rect, small, after]) {
        actions.redo();
        assert.deepEqual(editor.level, value);
    }
});
