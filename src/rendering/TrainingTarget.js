import { COMBAT } from "../combat/Attacks.js";
import { drawBullseye } from "../../shared/rendering/trainingTarget.js";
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
