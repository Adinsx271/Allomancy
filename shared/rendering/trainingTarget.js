import { COMBAT } from "../../src/combat/CombatSystem.js";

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

export function drawTrainingTarget(ctx, target, cameraX, cameraY) {
    if (!target.health && !target.flash) return;
    const x = target.x - cameraX,
        y = target.y - cameraY;
    const baseX = target.position[0] - cameraX,
        baseY = target.position[1] - cameraY;
    ctx.save();
    if (!target.health) ctx.globalAlpha = target.flash / COMBAT.flashTime;
    ctx.strokeStyle = "#996539";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY + 16);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = "#533b30";
    ctx.fillRect(baseX - 12, baseY + 12, 24, 4);
    drawBullseye(ctx, x, y, COMBAT.radius, target.flash > COMBAT.flashTime * 0.65);
    ctx.fillStyle = "#231f29";
    ctx.fillRect(baseX - 20, baseY - 28, 40, 6);
    ctx.fillStyle = "#72efbb";
    ctx.fillRect(baseX - 19, baseY - 27, (38 * target.health) / COMBAT.health, 4);
    if (target.flash > 0) {
        ctx.font = "bold 14px system-ui";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fff";
        ctx.fillText("−" + target.lastDamage, baseX, baseY - 34 - 12 * (1 - target.flash / COMBAT.flashTime));
    }
    ctx.restore();
}
