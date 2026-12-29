export function drawConnectionGraph(graph, project, edges) {
    const context = graph.getContext("2d");
    context.clearRect(0, 0, graph.width, graph.height);
    const positions = new Map();
    const count = project.levels.length;
    project.levels.forEach((fileName, index) => {
        const angle = -Math.PI / 2 + index / Math.max(1, count) * Math.PI * 2;
        positions.set(fileName, [
            graph.width / 2 + Math.cos(angle) * 76,
            graph.height / 2 + Math.sin(angle) * 48,
        ]);
    });
    context.strokeStyle = "#6e86a9";
    context.lineWidth = 1.5;
    for (const edge of edges) {
        const from = positions.get(edge.from);
        const to = positions.get(edge.to);
        if (from && to) drawGraphEdge(context, from, to);
    }
    context.font = "10px system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    for (const [fileName, position] of positions) {
        context.fillStyle = fileName === project.startLevel ? "#65d88a" : "#269bcf";
        context.beginPath();
        context.arc(position[0], position[1], 9, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#dfe8f5";
        context.fillText(fileName.replace(/\.json$/i, ""), position[0], position[1] + 17);
    }
}

function drawGraphEdge(context, from, to) {
    const deltaX = to[0] - from[0];
    const deltaY = to[1] - from[1];
    const distance = Math.hypot(deltaX, deltaY);
    if (distance < 1) {
        context.beginPath();
        context.arc(from[0] + 12, from[1] - 12, 11, 0.35, Math.PI * 2);
        context.stroke();
        return;
    }
    const directionX = deltaX / distance;
    const directionY = deltaY / distance;
    const endX = to[0] - directionX * 12;
    const endY = to[1] - directionY * 12;
    context.beginPath();
    context.moveTo(from[0] + directionX * 10, from[1] + directionY * 10);
    context.lineTo(endX, endY);
    context.stroke();
    const angle = Math.atan2(deltaY, deltaX);
    context.fillStyle = context.strokeStyle;
    context.beginPath();
    context.moveTo(endX, endY);
    context.lineTo(endX - Math.cos(angle - 0.5) * 7, endY - Math.sin(angle - 0.5) * 7);
    context.lineTo(endX - Math.cos(angle + 0.5) * 7, endY - Math.sin(angle + 0.5) * 7);
    context.closePath();
    context.fill();
}
