import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseDefinition, serializeLevel } from "../../level-editor/model/editor-model.js";
import { createPlaytest } from "../../level-editor/project/playtest.js";
import { LevelCore } from "../../shared/levels/levelModel.js";

import { TILE_SIZE } from "../../shared/config/config.js";

const root = fileURLToPath(new URL("../../levels/", import.meta.url));
const read = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
const projects = readdirSync(root, { recursive: true }).filter((path) => path.endsWith("manifest.json"));
for (const path of projects) {
    test("Projektprüfung mit Altformat, Editor und allen Ausgängen: " + path, () => {
        const project = LevelCore.normalizeManifest(read(path));
        const files = new Map(project.levels.map((name) => [name, read(join(dirname(path), name))]));
        const { errors, edges } = LevelCore.validateProject(project, files);
        assert.deepEqual(errors, []);
        const reachable = LevelCore.findReachableLevels(project.startLevel, edges);
        assert.deepEqual(reachable, new Set(project.levels));
        // Rückwärts von allen Abschlussausgängen zu allen Karten laufen, auch bei Zyklen.
        const reverse = edges.map(({ from, to }) => ({ from: to, to: from }));
        const ends = new Set();
        for (const [name, definition] of files) {
            const editor = parseDefinition(definition, name);
            const exported = serializeLevel(editor);
            assert.deepEqual(
                LevelCore.buildRuntimeLevel(exported, name, TILE_SIZE),
                LevelCore.buildRuntimeLevel(definition, name, TILE_SIZE),
            );
            const testProject = createPlaytest(editor, project, files);
            assert.deepEqual(new Set(testProject.manifest.levels), LevelCore.findReachableLevels(name, edges));
            if (exported.objects.some((o) => o.type === "goal" && !o.targetLevel)) {
                for (const from of LevelCore.findReachableLevels(name, reverse)) ends.add(from);
            }
        }
        assert.deepEqual(ends, reachable, "Im Levelgraph fehlt ein Pfad zum Abschluss");
    });
}
