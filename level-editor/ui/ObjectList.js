import { TILE_SIZE, TILE, coordinateKey } from "../model/editor-model.js";
export function createObjectList(editor, actions) {
    function updateObjectList(objects) {
        const names = {
            spawn: "Spawn",
            metal: "Metall",
            goal: "Ausgang",
            door: "Tür",
            switch: "Schalter",
            hazard: "Gefahr",
            vial: "Metallphiole",
            checkpoint: "Checkpoint",
            training: "Trainingsziel",
            guard: "Wache",
        };

        editor.elements.objectList.replaceChildren(
            ...objects.map((object) => {
                const entry = document.createElement("div");
                entry.className = "object-entry";
                const text = document.createElement("span");
                text.textContent = `${names[object.type]} · ${object.x}, ${object.y}`;
                const content = document.createElement("span");
                content.className = "object-content";
                content.append(text);
                if (object.type !== "spawn") {
                    content.append(
                        createObjectField("ID", object.id, (value) => {
                            actions.changeId(coordinateKey(object.x, object.y), value, object.type);
                        }),
                    );
                }
                if (object.type === "metal")
                    content.append(actions.metalField(editor.level.objectData[coordinateKey(object.x, object.y)]));
                if (object.type === "guard")
                    content.append(actions.guardSettings(editor.level.objectData[coordinateKey(object.x, object.y)]));
                if (object.type === "goal") {
                    content.append(
                        createObjectField(
                            "Folgelevel",
                            object.targetLevel,
                            (value) => {
                                editor.level.goalTargets[coordinateKey(object.x, object.y)] = value;
                            },
                            { list: "level-files", placeholder: "leer = Spielende" },
                        ),
                    );
                } else if (object.type === "switch") {
                    content.append(
                        createObjectField(
                            "Zieltür-ID",
                            object.targetDoor ?? "",
                            (value) => {
                                editor.level.objectData[coordinateKey(object.x, object.y)].targetDoor = value;
                            },
                            { placeholder: "door-1" },
                        ),
                    );
                } else if (object.type === "door") {
                    content.append(
                        createObjectCheckbox("Anfangs geöffnet", object.open, (checked) => {
                            editor.level.objectData[coordinateKey(object.x, object.y)].open = checked;
                        }),
                    );
                } else if (object.type === "hazard") {
                    content.append(
                        createObjectField(
                            "Schaden",
                            object.damage ?? 1,
                            (value) => {
                                editor.level.objectData[coordinateKey(object.x, object.y)].damage = Math.max(
                                    0,
                                    Number(value) || 1,
                                );
                            },
                            { type: "number" },
                        ),
                    );
                }
                const actions = document.createElement("span");
                actions.className = "object-actions";
                const locate = document.createElement("button");
                locate.type = "button";
                locate.textContent = "Zeigen";
                locate.addEventListener("click", () => centerOn(object.x, object.y));
                actions.append(locate);
                if (object.type !== "spawn") {
                    const remove = document.createElement("button");
                    remove.type = "button";
                    remove.textContent = "×";
                    remove.title = "Objekt entfernen";
                    remove.addEventListener("click", () => {
                        actions.pushHistory();
                        editor.level.tiles[object.y][object.x] = TILE.empty;
                        editor.level.visuals[object.y][object.x] = null;
                        delete editor.level.goalTargets[coordinateKey(object.x, object.y)];
                        delete editor.level.objectData[coordinateKey(object.x, object.y)];
                        actions.refreshEditor();
                    });
                    actions.append(remove);
                }
                entry.append(content, actions);
                return entry;
            }),
        );
    }
    function createObjectField(labelText, value, applyValue, options = {}) {
        const label = document.createElement("label");
        label.textContent = labelText;
        const input = document.createElement("input");
        input.type = options.type ?? "text";
        input.value = value;
        if (options.list) input.setAttribute("list", options.list);
        if (options.placeholder) input.placeholder = options.placeholder;
        if (options.min !== undefined) input.min = options.min;
        if (options.max !== undefined) input.max = options.max;
        if (options.step !== undefined) input.step = options.step;
        input.addEventListener("change", () => {
            actions.pushHistory();
            applyValue(input.value.trim());
            actions.refreshEditor();
        });
        label.append(input);
        return label;
    }
    function createObjectCheckbox(labelText, checked, applyValue) {
        const label = document.createElement("label");
        label.className = "checkbox";
        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = Boolean(checked);
        input.addEventListener("change", () => {
            actions.pushHistory();
            applyValue(input.checked);
            actions.refreshEditor();
        });
        label.append(input, labelText);
        return label;
    }
    function centerOn(tileX, tileY) {
        editor.view.x = editor.elements.canvas.clientWidth / 2 - (tileX + 0.5) * TILE_SIZE * editor.view.zoom;
        editor.view.y = editor.elements.canvas.clientHeight / 2 - (tileY + 0.5) * TILE_SIZE * editor.view.zoom;
        actions.render();
    }
    return { updateObjectList, createObjectField, createObjectCheckbox };
}
