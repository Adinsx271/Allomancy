export function drawCheckpoint(ctx, x, y, size, active) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 32, size / 32);
    ctx.fillStyle = "#182333";
    ctx.fillRect(3, 28, 23, 4);
    ctx.fillRect(6, 1, 5, 28);
    ctx.fillStyle = "#f6e1ac";
    ctx.fillRect(7, 1, 2, 28);
    ctx.fillRect(4, 28, 20, 2);
    ctx.fillStyle = active ? "#51ffd1" : "#ffb440";
    ctx.beginPath();
    ctx.moveTo(9, 2);
    ctx.lineTo(29, 8);
    ctx.lineTo(9, 16);
    ctx.fill();
    if (active) {
        ctx.strokeStyle = "#153637";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(12, 8);
        ctx.lineTo(15, 11);
        ctx.lineTo(20, 6);
        ctx.stroke();
    }
    ctx.restore();
}
