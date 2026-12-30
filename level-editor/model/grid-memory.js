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
export function snapshotRows(rows, previous) {
    return rows.map((row, i) => {
        const old = previous?.[i];
        if (old?.length === row.length && row.every((cell, x) => cell === old[x])) return old;
        return row.slice();
    });
}
