import { COMBAT } from "../combat/CombatSystem.js";

export function drawGuard(ctx, g, camera) {
    const weapon = g.weapon;
    if (weapon && !weapon.held && !weapon.lost) {
        const [wx, wy] = weapon.globalPos;
        ctx.save();
        ctx.translate(wx - camera.x, wy - camera.y);
        ctx.fillStyle = "#cfecfa";
        ctx.fillRect(-8, -7, 16, 4);
        ctx.fillStyle = "#cd904e";
        ctx.fillRect(-6, -10, 3, 10);
        ctx.restore();
    }
    if (!g.health && !g.flash) return;
    const x = Math.round(g.x - camera.x),
        y = Math.round(g.globalPos[1] - camera.y);
    const warn = g.state === "windup";
    const swing = g.state === "recovery" && g.timer > g.stats.recovery - 0.14;
    const stride = Math.abs(g.vx) > 1 ? Math.round(Math.sin(g.x / 6) * 4) : 0;
    ctx.save();
    ctx.translate(x, y);
    if (!g.health) {
        ctx.globalAlpha = g.flash / COMBAT.flashTime;
        ctx.rotate((((1 - ctx.globalAlpha) * Math.PI) / 2) * g.direction);
    }
    ctx.scale(g.direction, 1);
    const block = (color, ...args) => {
        ctx.fillStyle = color;
        ctx.fillRect(...args);
    };
    const coat = g.flash > 0.1 ? "#fff7df" : "#ad4438";
    block("#1e1925", -10 - stride, -16, 7, 16);
    block("#352332", 3 + stride, -16, 7, 16);
    block("#6e4939", 2 + stride, -5, 11, 5);
    block("#6e4939", -10 - stride, -5, 10, 5);
    block("#261d2a", -13, -36, 24, 24);
    block(coat, -11, -34, 20, 20);
    block("#742e34", -11, -34, 6, 19);
    block("#492534", -12, -22, 22, 4);
    block("#edbd79", 2, -22, 5, 4);
    block("#2b1f2a", -10, -49, 20, 16);
    block("#2b1f2a", -6, -52, 12, 4);
    block("#a63b36", -6, -50, 13, 4);
    block("#ca865e", 1, -45, 10, 8);
    block("#241e2a", 0, -44, 11, 4);
    block("#fff1b2", 7, -44, 3, 2);
    block("#f1ac55", -12, -36, 24, 4);
    block("#732e30", -11, -33, 6, 15);
    if (g.armor) {
        block("#56758d", -12, -35, 22, 14);
        block("#cedeef", -12, -35, 22, 3);
        block("#98b7c9", -8, -31, 5, 9);
    }
    block("#4e2d28", 8, -31, 10, 6);
    ctx.save();
    ctx.translate(15, -28);
    ctx.rotate(swing ? Math.PI / 2 : warn ? -0.8 : 0.35);
    if (weapon) {
        if (weapon.held && !(g.unarmedSwing && (warn || swing))) {
            block("#e2f4ff", -2, -30, 5, 26);
            block("#d59252", -7, -6, 14, 3);
        } else block("#ffbe7c", -4, swing ? -14 : -6, 9, 10);
    } else {
        block("#39222c", -3, -31, 6, 38);
        block("#aa703c", -1, -30, 3, 36);
        block("#73422b", -5, -32, 10, 15);
        block("#dc9954", -3, -31, 4, 13);
    }
    ctx.restore();
    block("#f2b27a", 12, -31, 6, 6);
    ctx.restore();
    if (!g.health) return;
    ctx.save();
    ctx.fillStyle = "#281c2a";
    ctx.fillRect(x - 18, y - 62, 36, 6);
    ctx.fillStyle = "#e96551";
    ctx.fillRect(x - 17, y - 61, (34 * g.health) / g.stats.health, 4);
    ctx.textAlign = "center";
    ctx.font = "bold 16px system-ui";
    if (warn) {
        ctx.fillStyle = "#ffcf5d";
        ctx.fillText("!", x, y - 68);
        ctx.fillRect(x - 18, y - 55, 36 * (1 - g.timer / g.stats.windup), 2);
    }
    if (g.flash > 0) {
        ctx.fillStyle = "white";
        ctx.fillText("−" + g.lastDamage, x + 23, y - 63);
    }
    ctx.restore();
}
