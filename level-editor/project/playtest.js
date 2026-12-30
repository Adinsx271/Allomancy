import { LevelCore } from "../../shared/levels/levelModel.js";

import { serializeLevel } from "../model/editor-model.js";

// Nur erreichbare Dateien übernehmen. Unfertige, unabhängige Entwürfe dürfen den Test nicht blockieren.
export function createPlaytest(level, project, definitions) {
    const startLevel = level.fileName.trim();
    const files = new Map([[startLevel, serializeLevel(level)]]);
    const known = new Set(project.levels);
    for (const definition of files.values()) {
        for (const object of definition.objects) {
            const target = LevelCore.getTargetLevel(object);
            if (!target || files.has(target) || !known.has(target)) continue;
            if (!definitions.get(target)) throw new Error("Leveldatei fehlt: " + target);
            files.set(target, LevelCore.normalizeLevelDefinition(definitions.get(target), target));
        }
    }
    if (files.has("manifest.json")) throw new Error("manifest.json ist für die Projektdatei reserviert.");
    const manifest = { startLevel, levels: [...files.keys()] };
    const { errors } = LevelCore.validateProject(manifest, files);
    if (errors.length) throw new Error(errors.join(" "));
    return structuredClone({ manifest, files });
}
