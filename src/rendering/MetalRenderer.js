import { getMetalTargets } from "../abilities/MetalTargeting.js";
import { getMetalMode } from "../abilities/MetalMode.js";
export function drawMetalLinks(context, game) {
    const mode = getMetalMode(game.hero);
    if (!mode) return;
    const metals = getMetalTargets(game).map((target) => target.position);
    const centerX = game.hero.globalPos[0];
    const centerY = game.hero.globalPos[1] - game.hero.size[1] / 2;
    for (let index = 0; index < metals.length; index++) {
        const metal = metals[index];
        const distance = Math.hypot(metal[0] - centerX, metal[1] - centerY);
        const selected = game.selectedMetalIndices.has(index);
        const inRange = distance <= game.metalRange;
        context.save();
        context.globalAlpha = inRange ? (selected ? 1 : 0.38) : 0.1;
        context.strokeStyle = mode === "pull" ? "#52b7ff" : "#ff6f61";
        context.fillStyle = context.strokeStyle;
        context.lineWidth = game.activeMetalIndices.has(index) ? 4 : selected ? 2.5 : 1.5;
        context.beginPath();
        context.moveTo(centerX - game.camera.x, centerY - game.camera.y);
        context.lineTo(metal[0] - game.camera.x, metal[1] - game.camera.y);
        context.stroke();
        context.beginPath();
        context.arc(metal[0] - game.camera.x, metal[1] - game.camera.y, selected ? 9 : 5, 0, Math.PI * 2);
        context.fill();
        context.restore();
    }
}
