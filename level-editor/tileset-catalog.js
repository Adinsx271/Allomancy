import { TILESET_COLUMNS, TILESET_ROWS } from "./editor-model.js";

const GROUP_NAMES = Object.freeze([
    [
        "Projektile und Lichtzeichen",
        "Magiebögen, Altäre und Tränke",
        "Fallen, Symbole und Masken",
        "Türen, Statuen und Pflanzen",
    ],
    [
        "Grüne Sockel, Statuen und Feuer",
        "Altäre, Figuren und Schädel",
        "Gras, Fels und dunkler Stein",
        "Mauerwerk und Naturboden",
    ],
    ["Gras- und Erdkanten", "Sand, Ziegel und Moos", "Erz, Kristall und Lava", "Dunkle Mauern und Gitter"],
    ["Fels- und Plattformkanten", "Ziegel, Lava und Goldstein", "Goldornamente und Basalt", "Blutstein und Graskanten"],
    ["Gras- und Sandübergänge", "Verliestüren und Fallen", "Portale, Treppen und Händler", "Gitter, Eis und Waben"],
    ["Schuppen, Gras und Ziegel", "Verliesmauern und Pflaster", "Eisblöcke und Metallplatten", "Fels, Eis und Reliefs"],
    ["Eis, Lavastein und Sand", "Fels, Rahmen und Kisten", "Steinrahmen und Runen", "Ziegel- und Mauerblöcke"],
    [
        "Metall, Stein und Pflanzen",
        "Ornamente, Lava und Reliefs",
        "Ziegel, Kristall und Fels",
        "Magische Flächen und Fackeln",
    ],
    ["Wasserkanten und Becken", "Wasserfälle und Höhlenwasser", "Leuchtende Flüssigkeiten", "Schatteneffekte und Eis"],
    ["Zauberzeichen und Schilde", "Waffen und Werkzeuge", "Schmuck und Anhänger", "Kleidung, Stiefel und Behälter"],
]);

export const TILESET_GROUPS = Object.freeze(
    GROUP_NAMES.flatMap((names, row) =>
        names.map((name, segment) => ({
            name,
            row,
            startColumn: segment * 16,
            count: 16,
        })),
    ),
);

export function groupContainsTile(group, tileIndex) {
    const row = Math.floor(tileIndex / TILESET_COLUMNS);
    const column = tileIndex % TILESET_COLUMNS;
    return row === group.row && column >= group.startColumn && column < group.startColumn + group.count;
}

export function getVisualTileName(tileIndex) {
    const group = TILESET_GROUPS.find((candidate) => groupContainsTile(candidate, tileIndex));
    if (!group) return `Unbekanntes Tile ${tileIndex}`;
    const column = tileIndex % TILESET_COLUMNS;
    const variant = column - group.startColumn + 1;
    return `${group.name} · Variante ${String(variant).padStart(2, "0")}`;
}

export function validateTilesetGroups() {
    const expectedCount = TILESET_COLUMNS * TILESET_ROWS;
    const assignedTiles = new Set();
    for (const group of TILESET_GROUPS) {
        for (let variant = 0; variant < group.count; variant++) {
            const tileIndex = group.row * TILESET_COLUMNS + group.startColumn + variant;
            if (tileIndex < 0 || tileIndex >= expectedCount) {
                throw new Error(`Tile ${tileIndex} liegt außerhalb des Tilesets.`);
            }
            if (assignedTiles.has(tileIndex)) {
                throw new Error(`Tile ${tileIndex} ist mehreren Untermenüs zugeordnet.`);
            }
            assignedTiles.add(tileIndex);
        }
    }
    if (assignedTiles.size !== expectedCount) {
        throw new Error(`Tileset-Zuordnung unvollständig: ${assignedTiles.size} von ${expectedCount} Tiles.`);
    }
}
