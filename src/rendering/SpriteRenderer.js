import { meleeArc } from "../combat/Hitbox.js";

import { COMBAT, attackPhase } from "../combat/Attacks.js";

export function drawPlayer(hero, context, sprites) {
    const direction = hero.looksRight ? "right" : "left";
    const spriteState = hero.animation.state === "climb" ? "jump" : hero.animation.state;
    const image = sprites[`${spriteState}-${direction}`];
    drawStandardFrame(hero, context, image);
    if (hero.ledgeClimb) drawLedgeClimbEffect(hero, context);
    drawMetalArtEffects(hero, context);
    if (hero.attackType === "melee") drawMeleeArc(hero, context);
}

function drawStandardFrame(hero, context, image) {
    const frameWidth = 100;
    const climbProgress = hero.ledgeClimb ? hero.ledgeClimb.elapsed / hero.ledgeClimb.duration : 0;
    const climbBob = hero.ledgeClimb ? Math.sin(climbProgress * Math.PI) * 4 : 0;
    context.drawImage(
        image,
        hero.animation.frame * frameWidth,
        0,
        frameWidth,
        image.height,
        Math.round(hero.renderPos[0] - frameWidth / 2),
        Math.round(hero.renderPos[1] - image.height - climbBob),
        frameWidth,
        image.height,
    );
}

function drawLedgeClimbEffect(hero, context) {
    const climb = hero.ledgeClimb;
    const edgeX = climb.edgeX - (hero.globalPos[0] - hero.renderPos[0]);
    const edgeY = climb.edgeY - (hero.globalPos[1] - hero.renderPos[1]);
    context.save();
    context.strokeStyle = "rgba(245, 235, 205, 0.9)";
    context.fillStyle = "rgba(245, 235, 205, 0.95)";
    context.lineWidth = 3;
    for (const offset of [3, 10]) {
        const handX = edgeX + climb.direction * offset;
        const handY = edgeY - 1;
        context.beginPath();
        context.moveTo(hero.renderPos[0] + climb.direction * 9, hero.renderPos[1] - 42 + offset * 0.35);
        context.lineTo(handX, handY);
        context.stroke();
        context.beginPath();
        context.arc(handX, handY, 3, 0, Math.PI * 2);
        context.fill();
    }
    context.restore();
}

function drawMetalArtEffects(hero, context) {
    if (!hero.metalArts.pewterActive && hero.metalArts.ironMode === "normal" && hero.metalArts.steelMode === "normal")
        return;
    context.save();
    if (hero.metalArts.pewterActive) {
        context.strokeStyle = "rgba(190, 125, 255, 0.75)";
        context.lineWidth = 3;
        context.beginPath();
        context.ellipse(hero.renderPos[0], hero.renderPos[1] - hero.size[1] / 2, 24, 34, 0, 0, Math.PI * 2);
        context.stroke();
    }
    if (hero.metalArts.ironMode !== "normal") {
        context.fillStyle = hero.metalArts.ironMode === "storing" ? "#9dd8ff" : "#48758e";
        context.beginPath();
        context.arc(
            hero.renderPos[0] - 20,
            hero.renderPos[1] - 4,
            5 * Math.sqrt(hero.getWeightMultiplier()),
            0,
            Math.PI * 2,
        );
        context.fill();
    }
    if (hero.metalArts.steelMode !== "normal" && Math.abs(hero.vel[0]) > 10) {
        context.strokeStyle =
            hero.metalArts.steelMode === "tapping" ? "rgba(225, 245, 255, 0.8)" : "rgba(120, 155, 175, 0.5)";
        context.lineWidth = 2;
        for (let offset = -1; offset <= 1; offset++) {
            context.beginPath();
            context.moveTo(hero.renderPos[0] - Math.sign(hero.vel[0]) * 18, hero.renderPos[1] - 24 + offset * 9);
            context.lineTo(hero.renderPos[0] - Math.sign(hero.vel[0]) * 42, hero.renderPos[1] - 24 + offset * 9);
            context.stroke();
        }
    }
    context.restore();
}

function drawMeleeArc(hero, context) {
    const arc = meleeArc(hero, hero.renderPos);
    context.save();
    context.strokeStyle = attackPhase(hero) === "active" ? "#fff1c2" : "rgba(245, 235, 205, 0.45)";
    context.lineWidth = COMBAT.arcWidth;
    context.beginPath();
    context.arc(arc.x, arc.y, arc.radius, arc.start, arc.end, arc.direction < 0);
    context.stroke();
    context.restore();
}
