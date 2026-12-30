import { createSoundEffects } from "../audio/SoundEffects.js";
import { combatTargets } from "../world/LevelAccess.js";

export function createFeedback(game) {
    const sound = createSoundEffects(game);
    const particles = [];
    function emit(type, x, y) {
        sound.play(type);
        if (game.sparks && particles.length < 36) {
            for (let i = 0; i < 4; i++)
                particles.push({ x, y, vx: (i - 1.5) * 42, vy: -45 - (i % 2) * 48, age: 0, type });
        }
    }
    let level, health, active;
    const targets = new Map();
    return {
        unlock: sound.unlock,
        emit,
        particles,
        reset() {
            level = null;
            particles.length = 0;
            active = false;
            targets.clear();
        },
        volume() {
            sound.volume();
            if (!game.sparks) particles.length = 0;
        },
        step(dt) {
            const { hero, currentLevel } = game;
            if (level !== currentLevel) {
                if (level) this.reset();
                level = currentLevel;
                health = hero.health;
            }
            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i];
                p.age += dt;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.vy += 320 * dt;
                if (p.age > 0.18) particles.splice(i, 1);
            }
            const [x, y] = hero.globalPos;
            if (hero.health < health) emit("hit", x, y - 28);
            health = hero.health;
            for (const body of combatTargets(level)) {
                if (body.health < targets.get(body)) emit("hit", body.x, body.y);
                targets.set(body, body.health);
            }
            if (game.metalActive && !active) emit("metal", x, y - 28);
            active = game.metalActive;
        },
        draw(ctx) {
            if (!particles.length) return;
            ctx.save();
            for (const p of particles) {
                ctx.globalAlpha = 1 - p.age / 0.18;
                ctx.fillStyle = p.type === "metal" ? "#92dfff" : "#ffd578";
                ctx.fillRect(Math.round(p.x - game.camera.x), Math.round(p.y - game.camera.y), 3, 2);
            }
            ctx.restore();
        },
    };
}
