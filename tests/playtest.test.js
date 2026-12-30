import test from "node:test";
import assert from "node:assert/strict";
import { parseDefinition } from "../level-editor/editor-model.js";
import { createPlaytest } from "../level-editor/playtest.js";
const level = (targetLevel) => ({
    width: 10,
    height: 8,
    spawn: [2, 5],
    objects: [{ type: "goal", x: 7, y: 4, targetLevel }],
});
test("Spieltest startet im Entwurf, löst Zyklen auf und isoliert unbeteiligte Dateien", () => {
    const draft = parseDefinition(level("b.json"), "a.json");
    const b = level("a.json");
    const definitions = new Map([
        ["a.json", level()],
        ["b.json", b],
    ]);
    const project = { levels: ["missing.json", "a.json", "b.json"], startLevel: "missing.json" };
    const preview = createPlaytest(draft, project, definitions);
    assert.deepEqual(preview.manifest, { startLevel: "a.json", levels: ["a.json", "b.json"] });
    assert.equal(preview.files.get("a.json").objects[0].targetLevel, "b.json");
    b.objects.length = 0;
    assert.equal(preview.files.get("b.json").objects.length, 1);
    assert.equal(project.startLevel, "missing.json");
});
test("Spieltest meldet unbekannte und fehlende Folgelevel sowie ungültige Schalter", () => {
    const draft = parseDefinition(level("b.json"), "a.json");
    const project = { levels: [] };
    const files = new Map();
    assert.throws(() => createPlaytest(draft, project, files), /unbekanntes Level/);
    project.levels.push("b.json");
    assert.throws(() => createPlaytest(draft, project, files), /Leveldatei fehlt/);
    files.set("b.json", { ...level(), objects: [{ type: "switch", x: 3, y: 4, targetDoor: "missing" }] });
    assert.throws(() => createPlaytest(draft, project, files), /unbekannte Tür/);
});
