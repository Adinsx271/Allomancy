export function normalizeManifest(manifest) {
    if (!manifest || !Array.isArray(manifest.levels) || manifest.levels.length === 0) {
        throw new Error("Das Level-Manifest benötigt mindestens ein Level.");
    }
    const levels = manifest.levels.map((fileName) => {
        if (typeof fileName !== "string" || !fileName.trim())
            throw new Error("Jeder Manifest-Eintrag muss ein Dateiname sein.");
        return fileName.trim();
    });
    if (new Set(levels).size !== levels.length) throw new Error("Das Level-Manifest enthält doppelte Dateinamen.");
    const startLevel = typeof manifest.startLevel === "string" ? manifest.startLevel.trim() : "";
    if (!startLevel) throw new Error("Das Level-Manifest benötigt startLevel.");
    if (!levels.includes(startLevel)) throw new Error(`Das Startlevel fehlt in levels: ${startLevel}`);
    return { startLevel, levels };
}

export function getTargetLevel(goal) {
    return goal?.type === "goal" && typeof goal.targetLevel === "string" ? goal.targetLevel : null;
}

export function isBlockingObject(object) {
    return object?.type === "metal" || (object?.type === "door" && !object.open);
}

export function resolveGoalTransition(goal, manifestInput) {
    const manifest = normalizeManifest(manifestInput);
    const targetLevel = getTargetLevel(goal);
    if (!targetLevel) return { kind: "complete", targetLevel: null, levelIndex: null };
    const levelIndex = manifest.levels.indexOf(targetLevel);
    if (levelIndex < 0) throw new Error(`Unbekanntes Folgelevel: ${targetLevel}`);
    return { kind: "level", targetLevel, levelIndex };
}
