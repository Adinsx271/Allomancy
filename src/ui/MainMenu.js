import { keyText } from "./SettingsMenu.js";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "../../shared/config/config.js";
export function renderTitleScreen(game) {
    const { context } = game;
    context.clearRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    context.drawImage(game.titleScreen, 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    context.fillStyle = "rgba(8, 10, 18, 0.58)";
    context.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    context.textAlign = "center";
    context.fillStyle = "#f3e7c3";
    context.font = "bold 68px Georgia, serif";
    context.fillText("ALLOMANCY", SCREEN_WIDTH / 2, 165);
    context.font = "20px system-ui, sans-serif";
    context.fillStyle = "white";
    context.fillText("Nutze Metall, um den leuchtenden Ausgang zu erreichen.", SCREEN_WIDTH / 2, 220);
    context.fillStyle = "#f7e36d";
    context.font = "bold 24px system-ui, sans-serif";
    context.fillText(
        game.progress?.record
            ? keyText(game, "ENTER · Tutorial ") +
                  (game.progress.record.kind === "complete"
                      ? "abgeschlossen"
                      : "fortsetzen · " + (game.progress.record.levelIndex + 1))
            : game.progress
              ? keyText(game, "ENTER · Tutorial starten")
              : keyText(game, "ENTER zum Starten"),
        SCREEN_WIDTH / 2,
        292,
    );
    context.fillStyle = "#d7dbe7";
    context.font = "16px system-ui, sans-serif";
    context.fillText(
        keyText(game, "F: Nahkampf · Leertaste: Münze · Links: Stoßen · Rechts: Ziehen"),
        SCREEN_WIDTH / 2,
        334,
    );
    context.font = "14px system-ui, sans-serif";
    context.fillText(keyText(game, "Q/E: Gewicht · C/Shift: Tempo · 1: Weißblech"), SCREEN_WIDTH / 2, 365);
    if (game.showTutorial) context.fillText("T · Separate Tutorialkampagne", 408, 407);
    if (game.progress)
        context.fillText(game.progress.warning || "Lokaler Autosave · Entf löscht den Tutorial-Spielstand", 408, 407);
    context.textAlign = "start";
}
