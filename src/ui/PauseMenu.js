import { performAction } from "../input/GameActions.js";
export function pauseActions(game, button, notify, home) {
    const p = game.progress;
    button("Fortsetzen", "resume", () => performAction(game, "pause"), "Esc");
    function save(exit) {
        if (!p?.save("manual")) return notify(p?.warning || "Speichern nicht möglich.");
        if (exit) home();
        else notify("Spielstand gespeichert. Der letzte Checkpoint bleibt aktiv.");
    }
    if (p && !p.foreign) {
        const blocked = !!(p.warning || p.readOnly);
        button("Speichern", "save", () => save(false), "", blocked);
        button("Speichern & Hauptmenü", "save-exit", () => save(true), "", blocked);
    }
    button("Hauptmenü ohne Speichern", "leave", () => {
        if (window.confirm("Zum Hauptmenü? Ungespeicherte Änderungen gehen verloren.")) home();
    });
    notify(p?.warning || (!p || p.foreign ? "Übung ohne Speicherung · Dein Spielstand bleibt erhalten." : ""));
}
