// Kurze gefilterte Rauschimpulse, keine externen Audiodateien.
export function createSoundEffects(game) {
    let audio, bus;
    const last = new Map();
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
    function play(type) {
        const [hz, duration] = { coin: [5500, 0.06], metal: [1800, 0.1], hit: [350, 0.095], flag: [3000, 0.16] }[type];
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
    return {
        unlock,
        play,
        volume() {
            if (bus) bus.gain.value = game.state === "playing" ? game.effectVolume : 0;
        },
    };
}
