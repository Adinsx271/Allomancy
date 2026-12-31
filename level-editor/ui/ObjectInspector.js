import { GUARD, guardFields, EQUIPMENT } from "../../shared/config/config.js";
import {
    TILE_SIZE,
    TILE,
    TILESET_COLUMNS,
    TILESET_ROWS,
    DEFAULT_VISUAL,
    coordinateKey,
    getTypeForTile,
    renameObject,
} from "../model/editor-model.js";
import { getVisualTileName } from "../model/tileset-catalog.js";
export function createObjectInspector(editor, actions) {
    function updatePropertyInspector() {
        if (!editor.inspectedTile || !actions.isInside(editor.inspectedTile.x, editor.inspectedTile.y)) {
            editor.inspectedTile = null;
            const message = document.createElement("p");
            message.className = "inspector-empty";
            message.textContent = "Eigenschaften-Werkzeug wählen und ein Feld anklicken.";
            editor.elements.propertyInspector.replaceChildren(message);
            return;
        }

        const { x, y } = editor.inspectedTile;
        const value = editor.level.tiles[y][x] ?? TILE.empty;
        const type = getTypeForTile(value);
        const typeLabels = getInspectorTypeLabels();
        const fragment = document.createDocumentFragment();
        const summary = document.createElement("p");
        summary.className = "inspector-summary";
        const title = document.createElement("strong");
        title.textContent = typeLabels[type];
        summary.append(title, document.createTextNode(" bei " + x + ", " + y));
        fragment.append(summary, createInspectorTypeField(type, x, y));

        if (value !== TILE.empty) {
            const visualTile = editor.level.visuals[y][x] ?? DEFAULT_VISUAL[value];
            fragment.append(createInspectorPreview(visualTile));
            fragment.append(
                actions.createObjectField(
                    "Tileset-Index",
                    visualTile,
                    (inputValue) => {
                        const tileIndex = Number(inputValue);
                        if (
                            !Number.isInteger(tileIndex) ||
                            tileIndex < 0 ||
                            tileIndex >= TILESET_COLUMNS * TILESET_ROWS
                        ) {
                            actions.showToast("Der Tileset-Index muss zwischen 0 und 639 liegen", true);
                            return;
                        }
                        editor.level.visuals[y][x] = tileIndex;
                    },
                    { type: "number", min: 0, max: TILESET_COLUMNS * TILESET_ROWS - 1, step: 1 },
                ),
            );

            const collision = document.createElement("p");
            collision.className = "inspector-summary";
            const objectData = value >= TILE.metal ? actions.ensureObjectData(x, y, type) : null;
            const isSolid = type === "solid" || type === "metal" || (type === "door" && !objectData.open);
            collision.textContent = "Kollision: " + (isSolid ? "solide" : "passierbar");
            fragment.append(collision);

            if (objectData) appendObjectProperties(fragment, objectData, type, x, y);
        }

        const buttons = document.createElement("div");
        buttons.className = "inspector-actions";
        const clearSelection = document.createElement("button");
        clearSelection.type = "button";
        clearSelection.textContent = "Auswahl aufheben";
        clearSelection.addEventListener("click", () => {
            editor.inspectedTile = null;
            updatePropertyInspector();
            actions.render();
        });
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "danger";
        remove.textContent = "Feld leeren";
        remove.disabled = value === TILE.empty;
        remove.addEventListener("click", () => {
            actions.pushHistory();
            actions.setTile(x, y, TILE.empty);
            actions.refreshEditor();
        });
        buttons.append(clearSelection, remove);
        fragment.append(buttons);
        editor.elements.propertyInspector.replaceChildren(fragment);
    }
    function getInspectorTypeLabels() {
        return {
            empty: "Leer",
            solid: "Fester Block",
            metal: "Metallblock",
            goal: "Ausgang",
            door: "Tür",
            switch: "Schalter",
            hazard: "Gefahr",
            vial: "Metallphiole",
            checkpoint: "Checkpoint",
            training: "Trainingsziel",
            guard: "Wache",
        };
    }
    function createInspectorTypeField(type, x, y) {
        const label = document.createElement("label");
        label.textContent = "Typ";
        const select = document.createElement("select");
        for (const [value, name] of Object.entries(getInspectorTypeLabels())) {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = name;
            option.selected = value === type;
            select.append(option);
        }
        select.addEventListener("change", () => {
            actions.pushHistory();
            actions.setTile(x, y, TILE[select.value]);
            actions.refreshEditor();
        });
        label.append(select);
        return label;
    }
    function createInspectorPreview(tileIndex) {
        const preview = document.createElement("div");
        preview.className = "inspector-preview";
        const canvas = document.createElement("canvas");
        canvas.width = TILE_SIZE;
        canvas.height = TILE_SIZE;
        actions.drawTilesetPreview(canvas, tileIndex);
        const description = document.createElement("span");
        description.textContent = getVisualTileName(tileIndex);
        preview.append(canvas, description);
        return preview;
    }
    function guardSettings(data) {
        const labels = {
            bodyMass: "Körpermasse",
            armorMetal: "Metall der Rüstung",
            armorMass: "Rüstungsmasse",
            weaponMetal: "Metall der Waffe",
            weaponMass: "Waffenmasse",
            grip: "Haltekraft",
            pickupRange: "Aufnahme (px)",
            unarmedDamage: "Faustschaden",
            health: "Lebenspunkte",
            sight: "Sicht (px)",
            pursuit: "Verfolgung (px)",
            reach: "Reichweite (px)",
            windup: "Vorbereitung (s)",
            damage: "Schaden",
            recovery: "Pause (s)",
            patrolTiles: "Radius (Felder)",
        };
        const details = document.createElement("details");
        const heading = document.createElement("summary");
        heading.textContent = "Wachenwerte";
        details.append(heading);
        for (const [key, label] of [
            ["armorMetal", "Metallrüstung"],
            ["weaponMetal", "Metallwaffe"],
        ]) {
            details.append(
                actions.createObjectCheckbox(label, data[key] !== undefined, (enabled) => {
                    if (enabled) {
                        if (key === "weaponMetal" && (data.damage ?? GUARD.damage) <= 1)
                            return actions.showToast("Waffenschaden muss mindestens 2 betragen.", true);
                        data[key] = EQUIPMENT[key];
                        if (key === "weaponMetal")
                            data.unarmedDamage = Math.min(
                                data.unarmedDamage ?? EQUIPMENT.unarmedDamage,
                                (data.damage ?? GUARD.damage) - 1,
                            );
                    } else delete data[key];
                }),
            );
        }
        for (const key of guardFields(data)) {
            const integer = ["health", "damage", "unarmedDamage", "patrolTiles"].includes(key);
            const min = key === "patrolTiles" ? 0 : integer ? 1 : 0.01;
            details.append(
                actions.createObjectField(
                    labels[key],
                    data[key] ?? EQUIPMENT[key] ?? GUARD[key],
                    (value) => {
                        const next = Number(value);
                        if (
                            !value ||
                            !Number.isFinite(next) ||
                            next < min ||
                            (integer && !Number.isSafeInteger(next))
                        ) {
                            actions.showToast("Ungültiger Wert für " + labels[key], true);
                            return;
                        }
                        const settings = { ...GUARD, ...data, [key]: next };
                        if (
                            settings.weaponMetal !== undefined &&
                            (settings.unarmedDamage ?? EQUIPMENT.unarmedDamage) >= settings.damage
                        )
                            return actions.showToast("Faustschaden muss geringer sein.", true);
                        if (settings.reach > settings.sight || settings.sight > settings.pursuit) {
                            actions.showToast(
                                "Reichweite ≤ Sicht ≤ Verfolgung. Bitte die Werte in passender Reihenfolge ändern.",
                                true,
                            );
                            return;
                        }
                        data[key] = next;
                    },
                    { type: "number", min, step: integer ? 1 : 0.01 },
                ),
            );
        }
        return details;
    }
    function changeId(key, value, type) {
        try {
            renameObject(editor.level, key, value || actions.createObjectId(type));
        } catch (error) {
            actions.showToast(error.message, true);
        }
    }
    function metalField(data) {
        return actions.createObjectField(
            "Metallmenge",
            data.metalAmount ?? 1,
            (value) => {
                const amount = Number(value);
                if (!Number.isFinite(amount) || amount <= 0)
                    return actions.showToast("Die Metallmenge muss positiv sein.", true);
                data.metalAmount = amount;
            },
            { type: "number", step: "any", min: 0 },
        );
    }
    function appendObjectProperties(fragment, objectData, type, x, y) {
        if (type === "metal") fragment.append(metalField(objectData));
        if (type === "guard") fragment.append(guardSettings(objectData));
        const key = coordinateKey(x, y);
        fragment.append(
            actions.createObjectField("Objekt-ID", objectData.id, (value) => {
                changeId(key, value, type);
            }),
        );
        if (type === "goal") {
            fragment.append(
                actions.createObjectField(
                    "Folgelevel",
                    editor.level.goalTargets[key] ?? "",
                    (value) => {
                        editor.level.goalTargets[key] = value;
                    },
                    { list: "level-files", placeholder: "leer = Spielende" },
                ),
            );
        } else if (type === "switch") {
            fragment.append(
                actions.createObjectField(
                    "Zieltür-ID",
                    objectData.targetDoor ?? "",
                    (value) => {
                        editor.level.objectData[key].targetDoor = value;
                    },
                    { placeholder: "door-1" },
                ),
            );
        } else if (type === "door") {
            fragment.append(
                actions.createObjectCheckbox("Anfangs geöffnet", objectData.open, (checked) => {
                    editor.level.objectData[key].open = checked;
                }),
            );
        } else if (type === "hazard") {
            fragment.append(
                actions.createObjectField(
                    "Schaden",
                    objectData.damage ?? 1,
                    (value) => {
                        editor.level.objectData[key].damage = Math.max(0, Number(value) || 1);
                    },
                    { type: "number", min: 0, step: 1 },
                ),
            );
        }
    }
    return { updatePropertyInspector, guardSettings, changeId, metalField };
}
