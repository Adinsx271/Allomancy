export function findReachableLevels(startLevel, edges) {
    const reachable = new Set();
    const pending = [startLevel];
    while (pending.length > 0) {
        const fileName = pending.pop();
        if (reachable.has(fileName)) continue;
        reachable.add(fileName);
        for (const edge of edges) {
            if (edge.from === fileName && !reachable.has(edge.to)) pending.push(edge.to);
        }
    }
    return reachable;
}

export function findCycles(levelFiles, edges) {
    const adjacency = new Map(levelFiles.map((file) => [file, []]));
    for (const edge of edges) adjacency.get(edge.from)?.push(edge.to);
    const cycles = [];
    const seenCycles = new Set();
    function visit(node, path) {
        const cycleStart = path.indexOf(node);
        if (cycleStart >= 0) {
            const cycle = [...path.slice(cycleStart), node];
            const key = [...new Set(cycle.slice(0, -1))].sort().join("|");
            if (!seenCycles.has(key)) {
                seenCycles.add(key);
                cycles.push(cycle);
            }
            return;
        }
        if (path.length >= levelFiles.length) return;
        for (const next of adjacency.get(node) ?? []) visit(next, [...path, node]);
    }
    for (const file of levelFiles) visit(file, []);
    return cycles;
}
