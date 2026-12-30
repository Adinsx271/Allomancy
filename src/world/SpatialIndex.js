import { TILE_SIZE } from "../../shared/config/config.js";

// Nur ortsfeste Objekte. Indizes beziehen sich immer auf die ursprüngliche Reihenfolge.
const cell = (value) => Math.floor(value / (16 * TILE_SIZE));
export function createSpatialIndex(objects, position) {
    const cells = new Map();
    if (objects.length > 64)
        objects.forEach((object, index) => {
            const [x, y] = position(object);
            const key = cell(x) + "," + cell(y);
            if (!cells.has(key)) cells.set(key, []);
            cells.get(key).push(index);
        });
    return (left, top, right, bottom) => {
        if (!cells.size) return null;
        const x0 = cell(left),
            x1 = cell(right),
            y0 = cell(top),
            y1 = cell(bottom);
        // Für sehr große oder unbegrenzte Suchfenster ist der direkte Durchlauf günstiger.
        if (![x0, x1, y0, y1].every(Number.isSafeInteger) || (x1 - x0 + 1) * (y1 - y0 + 1) > objects.length)
            return null;
        const result = [];
        for (let y = y0; y <= y1; y++)
            for (let x = x0; x <= x1; x++) {
                const bucket = cells.get(x + "," + y);
                if (bucket) for (const i of bucket) result.push(i);
            }
        return result.sort((a, b) => a - b);
    };
}
