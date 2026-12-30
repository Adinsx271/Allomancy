import { combatTargets } from "../world/LevelAccess.js";

// Kurze gefilterte Rauschimpulse, keine externen Audiodateien.
export function createFeedback(game) {
    let audio, bus;
    const last = new Map(),
        particles = [];
    const unlock = () => {
        try {
            if (!game.effectVolume || !window.AudioContext) return;
            if (!audio) {
                audio = new window.AudioContext();
                bus = audio.createGain();
                bus.gain.value = game.state === "playing" ? game.effectVolume : 0;
                bus.connect(audio.destination);
            }
            if (audio.state === "suspended") audio.resume().catch(() => {});
        } catch {
            audio = null;
        }
    };
    for (const event of ["keydown", "pointerdown"]) window.addEventListener(event, unlock);
    function emit(type, x, y) {
        const [hz, duration] = { coin: [5500, 0.06], metal: [1800, 0.1], hit: [350, 0.095], flag: [3000, 0.16] }[type];
        if (game.sparks && particles.length < 36) {
            for (let i = 0; i < 4; i++)
                particles.push({ x, y, vx: (i - 1.5) * 42, vy: -45 - (i % 2) * 48, age: 0, type });
        }
        if (!game.effectVolume || audio?.state !== "running") return;
        const now = audio.currentTime;
        if (now - (last.get(type) ?? -1) < 0.08) return;
        last.set(type, now);
        const buffer = audio.createBuffer(1, Math.ceil(duration * audio.sampleRate), audio.sampleRate);
        const samples = buffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++)
            samples[i] = (Math.random() * 2 - 1) * 0.22 * (1 - i / samples.length) ** 3;
        const source = audio.createBufferSource(),
            filter = audio.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = hz;
        source.buffer = buffer;
        source.connect(filter).connect(bus);
        source.start();
    }
    let level, health, active;
    const targets = new Map();
    return {
        unlock,
        emit,
        particles,
        reset() {
            level = null;
            particles.length = 0;
            active = false;
            targets.clear();
        },
        volume() {
            if (bus) bus.gain.value = game.state === "playing" ? game.effectVolume : 0;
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
