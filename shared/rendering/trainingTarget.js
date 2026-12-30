export function drawBullseye(ctx, x, y, radius, flash = false) {
    for (const [scale, color] of [
        [1, "#422b28"],
        [0.89, "#ffe6ab"],
        [0.68, "#ba443b"],
        [0.45, "#ffe6ab"],
        [0.24, "#ba443b"],
    ]) {
        ctx.fillStyle = flash ? "#fff" : color;
        ctx.beginPath();
        ctx.arc(x, y, radius * scale, 0, 2 * Math.PI);
        ctx.fill();
    }
}
