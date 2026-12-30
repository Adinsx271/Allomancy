import { LevelCore } from "../../shared/levels/levelModel.js";

export async function loadProject(basePath) {
    const manifestResponse = await fetch(`${basePath}/manifest.json`);
    if (!manifestResponse.ok) throw new Error("Manifest konnte nicht geladen werden.");
    const project = LevelCore.normalizeManifest(await manifestResponse.json());
    const definitions = new Map(
        await Promise.all(
            project.levels.map(async (fileName) => {
                const response = await fetch(`${basePath}/${fileName}`);
                return [fileName, response.ok ? await response.json() : null];
            }),
        ),
    );
    return { project, definitions };
}
