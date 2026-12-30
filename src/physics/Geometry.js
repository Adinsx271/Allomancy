// Reine Geometrie in Rastereinheiten. Weder Fahrplan noch Kollisionseffekt.
export function pathEnvelope(start, end, width, height) {
    if (
        !Array.isArray(start) ||
        !Array.isArray(end) ||
        start.length !== 2 ||
        end.length !== 2 ||
        ![...start, ...end, width, height].every(Number.isFinite) ||
        width <= 0 ||
        height <= 0
    )
        throw new Error("Ungültige Bahngeometrie.");
    const [x, y] = start,
        [tx, ty] = end;
    const result = {
        left: Math.min(x, tx),
        top: Math.min(y, ty),
        right: Math.max(x, tx) + width,
        bottom: Math.max(y, ty) + height,
    };
    if (!Object.values(result).every(Number.isFinite)) throw new Error("Bahn nicht darstellbar.");
    return result;
}
export function overlapsPathBounds(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}
