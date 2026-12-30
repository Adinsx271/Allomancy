export function createEvents(editor, actions) {
    function onKeyDown(event) {
        if (editor.testDialog.open) return;
        const editingField = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
        if (event.code === "Space" && !editingField) {
            editor.spaceHeld = true;
            event.preventDefault();
        }
        if (editingField || editor.elements.newDialog.open) return;
        if ((event.ctrlKey || event.metaKey) && event.code === "KeyZ") {
            event.preventDefault();
            event.shiftKey ? actions.redo() : actions.undo();
            return;
        }
        if ((event.ctrlKey || event.metaKey) && event.code === "KeyY") {
            event.preventDefault();
            actions.redo();
            return;
        }
        if ((event.ctrlKey || event.metaKey) && event.code === "KeyS") {
            event.preventDefault();
            actions.exportLevel();
            return;
        }
        if (event.code === "Escape" && ["copy", "paste"].includes(editor.activeTool)) {
            editor.gesture = null;
            actions.setTool("brush");
            actions.render();
            return;
        }
        const tools = {
            KeyC: "copy",
            KeyV: "paste",
            KeyB: "brush",
            KeyR: "rectangle",
            KeyE: "erase",
            KeyI: "picker",
            KeyP: "inspect",
            KeyH: "pan",
        };
        const tiles = {
            Digit1: "solid",
            Digit2: "metal",
            Digit3: "goal",
            Digit4: "spawn",
            Digit5: "door",
            Digit6: "switch",
            Digit7: "hazard",
            Digit8: "vial",
            Digit9: "training",
            Digit0: "guard",
        };
        if (tools[event.code] && !event.ctrlKey && !event.metaKey) actions.setTool(tools[event.code]);
        if (tiles[event.code]) actions.setTileType(tiles[event.code]);
        if (event.code === "KeyF") actions.fitView();
    }
    function bindEvents() {
        editor.elements.canvas.addEventListener("pointerdown", actions.onPointerDown);
        editor.elements.canvas.addEventListener("pointermove", actions.onPointerMove);
        editor.elements.canvas.addEventListener("pointerup", actions.onPointerUp);
        editor.elements.canvas.addEventListener("pointercancel", actions.onPointerUp);
        editor.elements.canvas.addEventListener("pointerleave", () => {
            if (!editor.gesture) {
                editor.pointerTile = null;
                editor.elements.cursorStatus.textContent = "Tile: –";
                actions.render();
            }
        });
        editor.elements.canvas.addEventListener("wheel", actions.onWheel, { passive: false });
        editor.elements.canvas.addEventListener("contextmenu", (event) => event.preventDefault());
        document
            .querySelectorAll("button[data-tool]")
            .forEach((button) => button.addEventListener("click", () => actions.setTool(button.dataset.tool)));
        document
            .querySelectorAll("[data-tile]")
            .forEach((button) => button.addEventListener("click", () => actions.setTileType(button.dataset.tile)));
        editor.elements.undo.addEventListener("click", actions.undo);
        editor.elements.redo.addEventListener("click", actions.redo);
        document.getElementById("fit-view").addEventListener("click", actions.fitView);
        document.getElementById("resize-level").addEventListener("click", actions.resizeLevel);
        document.getElementById("apply-spawn").addEventListener("click", actions.applySpawnFromForm);
        document.getElementById("clear-level").addEventListener("click", actions.clearLevel);
        document.getElementById("new-level").addEventListener("click", () => editor.elements.newDialog.showModal());
        editor.elements.newDialog.querySelector("form").addEventListener("submit", (event) => {
            if (event.submitter?.id === "confirm-new") actions.createNewLevel(event);
        });
        document.getElementById("import-level").addEventListener("click", () => editor.elements.fileInput.click());
        document.getElementById("playtest").addEventListener("click", actions.startPlaytest);
        document.getElementById("export-level").addEventListener("click", actions.exportLevel);
        document.getElementById("copy-level").addEventListener("click", actions.copyLevel);
        document.getElementById("export-manifest").addEventListener("click", actions.exportManifest);
        document.getElementById("add-project-level").addEventListener("click", actions.addCurrentLevelToProject);
        document
            .getElementById("remove-project-level")
            .addEventListener("click", actions.removeCurrentLevelFromProject);
        editor.elements.startLevel.addEventListener("change", () => {
            editor.projectEdited = true;
            editor.project.startLevel = editor.elements.startLevel.value;
            actions.updateProjectUI();
        });
        editor.elements.fileInput.addEventListener(
            "change",
            () => editor.elements.fileInput.files[0] && actions.importFile(editor.elements.fileInput.files[0]),
        );
        editor.elements.name.addEventListener("change", () => {
            actions.pushHistory();
            editor.level.name = editor.elements.name.value.trim() || "Unbenanntes Level";
            actions.syncForm();
            actions.refreshEditor();
        });
        editor.elements.zoom.addEventListener("input", () => {
            actions.setZoom(Number(editor.elements.zoom.value) / 100);
            actions.render();
        });
        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("keyup", (event) => {
            if (event.code === "Space") editor.spaceHeld = false;
        });
        window.addEventListener("blur", () => {
            editor.spaceHeld = false;
            editor.gesture = null;
            editor.elements.canvas.classList.remove("panning");
        });
        editor.elements.viewport.addEventListener("dragover", (event) => {
            event.preventDefault();
            editor.elements.viewport.classList.add("dragging");
        });
        editor.elements.viewport.addEventListener("dragleave", () =>
            editor.elements.viewport.classList.remove("dragging"),
        );
        editor.elements.viewport.addEventListener("drop", (event) => {
            event.preventDefault();
            editor.elements.viewport.classList.remove("dragging");
            const file = [...event.dataTransfer.files].find((candidate) => candidate.name.endsWith(".json"));
            if (file) actions.importFile(file);
        });
        new ResizeObserver(actions.resizeCanvas).observe(editor.elements.viewport);
    }
    return { bindEvents };
}
