import { normalizeLevelFileName } from "../model/editor-model.js";
import { loadDraft, saveDraft } from "./editor-storage.js";
export function createAutosave(editor, actions) {
    function scheduleSave(definition) {
        if (editor.protectDraft) {
            editor.elements.saveStatus.textContent = "Entwurf geschützt · bitte exportieren";
            return;
        }
        editor.elements.saveStatus.textContent = "Ungespeicherte Änderung";
        clearTimeout(editor.saveTimer);
        editor.saveTimer = setTimeout(() => {
            try {
                saveDraft(editor.STORAGE_KEY, {
                    fileName: editor.level.fileName,
                    definition,
                });
                editor.elements.saveStatus.textContent = "Lokal gespeichert";
            } catch {
                editor.elements.saveStatus.textContent = "Lokales Speichern fehlgeschlagen";
            }
        }, 250);
    }
    function loadAutosave() {
        try {
            const stored = loadDraft(editor.STORAGE_KEY);
            if (!stored) return false;
            const saved = JSON.parse(stored);
            const definition = saved.definition ?? saved;
            editor.level = actions.parseDefinition(definition, saved.fileName);
            if (saved.definition && saved.fileName) editor.level.fileName = normalizeLevelFileName(saved.fileName);
            actions.showToast("Lokalen Entwurf wiederhergestellt");
            return true;
        } catch {
            editor.protectDraft = true;
            actions.showToast("Lokaler Entwurf nicht lesbar. Automatisches Speichern deaktiviert.", true);
            return false;
        }
    }
    return { scheduleSave, loadAutosave };
}
