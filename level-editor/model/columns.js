// Arrays bleiben direkt adressierbar. JS liefert eigene Array-Indizes in aufsteigender
// Reihenfolge. Keine belegten Bereiche cachen: Werkzeuge schreiben direkt in die Zeilen.
const SECTION = 256;
const SHORT_ROW = 16384;
const denseLength = new WeakMap();
export function noteDense(row) {
    if (row.length > SHORT_ROW) denseLength.set(row, row.length);
    return row;
}
export function sparse(row) {
    return row.length > SHORT_ROW && row.length !== denseLength.get(row);
}
export function copyRow(row, width = row.length) {
    if (!sparse(row)) return noteDense(row.slice(0, width));
    // slice() kann selbst für ein einziges fernes Feld die ganze Zeile anlegen.
    const copy = [];
    for (const key of Object.keys(row)) {
        if (+key >= width) break;
        copy[key] = row[key];
    }
    return copy;
}
export function columnRanges(row) {
    if (!sparse(row)) return [[0, row.length]];
    const ranges = [];
    let end = 0;
    for (const key of Object.keys(row)) {
        const x = +key;
        if (x < end) continue;
        const start = Math.floor(x / SECTION) * SECTION;
        end = Math.min(start + SECTION, row.length);
        if (ranges.length && ranges.at(-1)[1] === start) ranges.at(-1)[1] = end;
        else ranges.push([start, end]);
    }
    return ranges;
}
