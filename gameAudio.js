export function bindGameAudio(game, audio, events = window) {
    audio.volume = 0.01;
    let started = false;

    async function startFromGesture() {
        if (started || game.state !== "playing") return;
        try {
            await audio.play();
            started = true;
        } catch {
            // Bei blockierter Wiedergabe bleibt die nächste Nutzereingabe ein neuer Versuch.
        }
    }

    events.addEventListener("keydown", startFromGesture);
    game.canvas.addEventListener("pointerdown", startFromGesture);
    game.onStateChange = (state) => {
        if (["paused", "gameOver", "complete", "title"].includes(state)) audio.pause();
        if (state === "playing" && started) audio.play().catch(() => {});
    };
}
