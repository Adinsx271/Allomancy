import { columnRanges } from "../model/columns.js";
import { TILE, coordinateKey, getTypeForTile } from "../model/editor-model.js";
export function createRefresh(editor, actions) {
    function refreshEditor() {
        const analysis = analyzeLevel();
        updateStats(analysis.counts);
        actions.updateObjectList(analysis.objects);
        actions.updatePropertyInspector();
        let definition;
        try {
            definition = actions.serializeLevel();
        } catch (error) {
            clearTimeout(editor.saveTimer);
            editor.elements.saveStatus.textContent = "Ungültiger Entwurf";
            editor.elements.validationList.textContent = error.message;
            editor.projectDefinitions.delete(editor.level.fileName);
            actions.updateProjectUI();
            actions.render();
            return;
        }
        actions.updateValidation(definition, analysis);
        actions.syncCurrentProjectDefinition(definition);
        actions.updateProjectUI();
        actions.scheduleSave(definition);
        actions.render();
    }
    function updateStats(counts) {
        editor.elements.solidCount.textContent = counts[TILE.solid];
        editor.elements.metalCount.textContent = counts[TILE.metal];
        editor.elements.goalCount.textContent = counts[TILE.goal];
    }
    function analyzeLevel() {
        const counts = Array(Object.keys(TILE).length).fill(0);
        const objects = [{ type: "spawn", x: editor.level.spawn[0], y: editor.level.spawn[1] }];
        for (let y = 0; y < editor.level.height; y++) {
            const row = editor.level.tiles[y];
            counts[TILE.empty] += editor.level.width;
            if (!row.length) continue;
            for (const [start, end] of columnRanges(row))
                for (let x = start; x < end; x++) {
                    const value = row[x] ?? TILE.empty;
                    if (value === TILE.empty) continue;
                    counts[TILE.empty]--;
                    counts[value]++;
                    if (value < TILE.metal) continue;
                    const type = getTypeForTile(value);
                    const data = actions.ensureObjectData(x, y, type);
                    objects.push({
                        ...data,
                        type,
                        x,
                        y,
                        targetLevel:
                            type === "goal" ? (editor.level.goalTargets[coordinateKey(x, y)] ?? "") : undefined,
                    });
                }
        }
        return { counts, objects };
    }
    return { refreshEditor, analyzeLevel };
}
