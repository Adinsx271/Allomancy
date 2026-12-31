import { copyRow, sparse } from "./columns.js";
// Schätzung für zwei dichte JS-Raster inklusive Zeilen. Keine Grenze für das Dateiformat.
export function rasterBytes({ width, height }) {
    return height * (16 * width + 96);
}

export function checkAllocation(bytes, environment = globalThis) {
    const memory = environment.performance?.memory;
    const free = memory?.jsHeapSizeLimit - memory?.usedJSHeapSize;
    const device = environment.navigator?.deviceMemory * 1024 ** 3;
    // Manche Browser melden kein Speicherbudget. Dann nur eine Warnschwelle verwenden.
    const budget = Math.min(free > 0 ? free : Infinity, device > 0 ? device : Infinity);
    const warning = Number.isFinite(budget) ? budget / 4 : 256 * 1024 ** 2;
    if (bytes < warning) return;
    const mib = Math.ceil(bytes / 1024 ** 2);
    if (
        !environment.confirm(
            "Geschätzter zusätzlicher Speicherbedarf: " +
                mib +
                " MiB. Der Tab kann hängen oder abstürzen. Trotzdem fortfahren?",
        )
    )
        throw new Error("Vorgang vor der Speicherreservierung abgebrochen.");
}

// Verlaufseinträge werden nur gelesen. Beim Wiederherstellen erhält der Editor eigene Zeilen.
function sameRow(row, old) {
    if (old?.length !== row.length) return false;
    if (sparse(row) || sparse(old)) {
        const keys = Object.keys(row),
            previous = Object.keys(old);
        return keys.length === previous.length && keys.every((key, i) => key === previous[i] && row[key] === old[key]);
    }
    // every() würde Lücken überspringen und gelöschte Zellen zurückholen.
    for (let i = 0; i < row.length; i++) if (row[i] !== old[i]) return false;
    return true;
}
export function snapshotRows(rows, previous) {
    return rows.map((row, i) => {
        const old = previous?.[i];
        if (sameRow(row, old)) return old;
        return copyRow(row);
    });
}
