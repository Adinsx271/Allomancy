export function drawProjectiles(context, game) {
    for (const coin of game.projectiles) {
        const x = coin.x - game.camera.x;
        const y = coin.y - game.camera.y;
        context.save();
        const trailX = x - coin.directionX * 30;
        const trailY = y - coin.directionY * 30;
        const trail = context.createLinearGradient(x, y, trailX, trailY);
        trail.addColorStop(0, "rgba(92, 195, 255, 0.9)");
        trail.addColorStop(1, "rgba(92, 195, 255, 0)");
        context.strokeStyle = trail;
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(trailX, trailY);
        context.stroke();
        context.translate(x, y);
        context.scale(Math.max(0.18, Math.abs(Math.cos(coin.rotation))), 1);
        context.fillStyle = "#d9a928";
        context.strokeStyle = "#fff1a6";
        context.lineWidth = 1.5;
        context.beginPath();
        context.arc(0, 0, 6, 0, Math.PI * 2);
        context.fill();
        context.stroke();
        context.restore();
    }
}
