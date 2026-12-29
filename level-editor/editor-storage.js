export function downloadJson(value, fileName) {
    const json = JSON.stringify(value, null, 4) + "\n";
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 0);
}

export function saveDraft(storageKey, draft) {
    localStorage.setItem(storageKey, JSON.stringify(draft));
}

export function loadDraft(storageKey) {
    const stored = localStorage.getItem(storageKey);
    return stored;
}

export function removeDraft(storageKey) {
    localStorage.removeItem(storageKey);
}
