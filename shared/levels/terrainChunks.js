// Der Speicher für dekodierte Kacheln ist unabhängig von Breite und Höhe.
// Rechtecke bleiben ganz, auch wenn sie Millionen von Abschnitten überdecken.
export const CHUNK_SIZE = 32;
export const CACHE_SIZE = 64;

function buildIndex(entries) {
    if (!entries.length) return null;
    const node = { left: Infinity, top: Infinity, right: 0, bottom: 0 };
    for (const { area } of entries) {
        node.left = Math.min(node.left, area.x);
        node.top = Math.min(node.top, area.y);
        node.right = Math.max(node.right, area.x + area.width);
        node.bottom = Math.max(node.bottom, area.y + area.height);
    }
    if (entries.length <= 16) return { ...node, entries };
    const axis = node.right - node.left >= node.bottom - node.top ? "x" : "y";
    entries.sort((a, b) => a.area[axis] - b.area[axis]);
    const middle = Math.floor(entries.length / 2);
    return { ...node, first: buildIndex(entries.slice(0, middle)), second: buildIndex(entries.slice(middle)) };
}

function collect(node, x, y, hits) {
    if (!node || node.right <= x || node.bottom <= y || node.left >= x + CHUNK_SIZE || node.top >= y + CHUNK_SIZE)
        return;
    if (node.entries) {
        for (const entry of node.entries) {
            const a = entry.area;
            if (a.x < x + CHUNK_SIZE && a.y < y + CHUNK_SIZE && a.x + a.width > x && a.y + a.height > y)
                hits.push(entry);
        }
        return;
    }
    collect(node.first, x, y, hits);
    collect(node.second, x, y, hits);
}

function decode(root, x, y) {
    const hits = [];
    collect(root, x, y, hits);
    if (!hits.length) return null;
    // Wie beim Vollraster überschreibt die letzte Fläche die Grafik. Null codiert leeren Raum.
    const cells = new Uint16Array(CHUNK_SIZE * CHUNK_SIZE);
    hits.sort((a, b) => a.order - b.order);
    for (const { area } of hits) {
        const left = Math.max(0, area.x - x);
        const right = Math.min(CHUNK_SIZE, area.x + area.width - x);
        const end = Math.min(CHUNK_SIZE, area.y + area.height - y);
        for (let row = Math.max(0, area.y - y); row < end; row++) {
            const offset = row * CHUNK_SIZE;
            cells.fill(area.tile + 1, offset + left, offset + right);
        }
    }
    return cells;
}

export function createTerrainChunks({ width, height, areas }) {
    const root = buildIndex(areas.map((area, order) => ({ area, order })));
    const stride = Math.ceil(width / CHUNK_SIZE);
    const cache = new Map();
    let previous = -1,
        cells = null;
    function tileAt(x, y) {
        const cx = Math.floor(x / CHUNK_SIZE),
            cy = Math.floor(y / CHUNK_SIZE);
        const key = cy * stride + cx;
        if (key !== previous) {
            cells = cache.get(key);
            if (cells === undefined) {
                cells = decode(root, cx * CHUNK_SIZE, cy * CHUNK_SIZE);
                if (cache.size === CACHE_SIZE) cache.delete(cache.keys().next().value);
                cache.set(key, cells);
            }
            previous = key;
        }
        return cells ? cells[(y % CHUNK_SIZE) * CHUNK_SIZE + (x % CHUNK_SIZE)] - 1 : -1;
    }
    return {
        width,
        height,
        tileAt,
        get cachedChunks() {
            return cache.size;
        },
    };
}
