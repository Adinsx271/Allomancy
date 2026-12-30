import { registerLevel } from "./LevelAccess.js";
import { TILE_SIZE } from "../../shared/config/config.js";
import { LevelCore } from "../../shared/levels/levelModel.js";

export async function loadLevelProject(directory = "levels", readJson = loadJson) {
    const rawManifest = await readJson(`${directory}/manifest.json`);
    const manifest = LevelCore.normalizeManifest(rawManifest);
    const definitions = new Map(
        await Promise.all(
            manifest.levels.map(async (fileName) => [fileName, await readJson(`${directory}/${fileName}`)]),
        ),
    );
    const projectValidation = LevelCore.validateProject(manifest, definitions);
    if (projectValidation.errors.length > 0) throw new Error(projectValidation.errors.join(" "));
    const levels = manifest.levels.map((fileName) => {
        return registerLevel(LevelCore.buildRuntimeLevel(definitions.get(fileName), fileName, TILE_SIZE));
    });
    return { manifest, levels };
}

async function loadJson(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path} konnte nicht geladen werden (${response.status}).`);
    return response.json();
}
