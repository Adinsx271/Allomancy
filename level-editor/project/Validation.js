import { getSpawnIssue } from "../../shared/levels/levelValidation.js";

import { TILE } from "../model/editor-model.js";
export function createValidation(editor, actions) {
    function validateLevel(definition, analysis = actions.analyzeLevel()) {
        const issues = [];
        const { counts } = analysis;
        if (!editor.level.name.trim()) issues.push("Der Levelname fehlt.");
        if (counts[TILE.goal] === 0) issues.push("Es wurde noch kein Ausgang gesetzt.");
        for (const [key, targetLevel] of Object.entries(editor.level.goalTargets)) {
            if (targetLevel && editor.knownLevelFiles.size > 0 && !editor.knownLevelFiles.has(targetLevel)) {
                issues.push(`Ausgang bei ${key} verweist auf ein unbekanntes Folgelevel: ${targetLevel}`);
            }
        }
        const objects = analysis.objects.filter((object) => object.type !== "spawn");
        const ids = objects.map((object) => object.id);
        if (new Set(ids).size !== ids.length) issues.push("Objekt-IDs müssen innerhalb eines Levels eindeutig sein.");
        const doorIds = new Set(objects.filter((object) => object.type === "door").map((object) => object.id));
        for (const object of objects.filter((candidate) => candidate.type === "switch")) {
            if (object.targetDoor && !doorIds.has(object.targetDoor))
                issues.push(`Schalter ${object.id} verweist auf eine unbekannte Tür.`);
        }
        const spawnIssue = getSpawnIssue(definition);
        if (spawnIssue) issues.push(spawnIssue);
        return issues;
    }
    function updateValidation(definition, analysis) {
        const issues = validateLevel(definition, analysis);
        const messages = issues.length > 0 ? issues : ["Level ist bereit zum Export."];
        editor.elements.validationList.replaceChildren(
            ...messages.map((message) => {
                const item = document.createElement("li");
                item.textContent = message;
                item.classList.toggle("valid", issues.length === 0);
                return item;
            }),
        );
    }
    return { validateLevel, updateValidation };
}
