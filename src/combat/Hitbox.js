import { COMBAT } from "./Attacks.js";
export function meleeArc(hero, position = hero.globalPos) {
    const progress = 1 - hero.attackTime / hero.attackDuration;
    const direction = hero.looksRight ? 1 : -1;
    const start = hero.looksRight ? -1.2 + progress * 0.8 : Math.PI + 0.4 - progress * 0.8;
    return {
        x: position[0] + direction * 18,
        y: position[1] - hero.size[1] / 2,
        radius: 34 * hero.getPewterMultiplier(),
        start,
        end: start + direction * 1.25,
        direction,
    };
}

export function touchesArc(arc, target) {
    const dx = target.x - arc.x,
        dy = target.y - arc.y;
    // Nächster Punkt des gezeichneten Kreisbogens, einschließlich beider Enden.
    const angle = Math.atan2(dy, dx);
    const delta = Math.atan2(Math.sin(angle - arc.start), Math.cos(angle - arc.start));
    const nearest =
        arc.start + arc.direction * Math.max(0, Math.min(Math.abs(arc.end - arc.start), arc.direction * delta));
    return (
        Math.hypot(dx - arc.radius * Math.cos(nearest), dy - arc.radius * Math.sin(nearest)) <=
        COMBAT.radius + COMBAT.arcWidth / 2
    );
}
