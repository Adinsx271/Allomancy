import { GAMEPLAY, SCREEN_HEIGHT, SCREEN_WIDTH } from "./gameConfig.js";
import { getMetalMode } from "./metal.js";

export function drawHud(context, game) {
    const mode = getMetalMode(game.hero);
    const modeLabel = mode === "pull" ? "ZIEHEN" : mode === "push" ? "STOSSEN" : "AUS";
    const modeColor = mode === "pull" ? "#52b7ff" : mode === "push" ? "#ff6f61" : "#d6d6d6";
    context.save();
    context.fillStyle = "rgba(12, 15, 24, 0.78)";
    context.fillRect(12, 12, 270, 257);
    context.fillStyle = "white";
    context.font = "bold 18px system-ui, sans-serif";
    context.fillText(`LEVEL ${game.levelIndex + 1}/${game.levels.length} · ${game.points} PTS`, 24, 38);
    context.fillStyle = modeColor;
    context.fillText(`ALLOMANTIE: ${modeLabel}`, 24, 64);
    context.fillStyle = "#d7dbe7";
    context.font = "13px system-ui, sans-serif";
    context.fillText(`MÜNZEN: ${game.coinInventory}`, 24, 84);
    context.fillText(game.input.abilityModes.multi ? "X · Mehrfach" : "X · Einzelziel", 133, 84);
    const { iron, steel } = game.hero.burn;
    const empty = mode === "pull" ? iron <= 0 : steel <= 0;
    const targetLabel = !game.input.pointerDown
        ? "Links: Stoßen · Rechts: Ziehen"
        : game.selectedMetalIndex === null
          ? "Kein Ziel in Reichweite und Zielkegel"
          : game.metalActive
            ? game.input.abilityModes.multi
                ? `Aktive Ziele: ${game.activeMetalIndices.size} / ${game.selectedMetalIndices.size}`
                : "Kraft aktiv"
            : empty
              ? "Ziel erfasst · Brennvorrat leer"
              : "Ziel erfasst · keine Kraft";
    context.fillText(targetLabel, 24, 106);
    const arts = game.hero.metalArts;
    const ironMode = arts.ironMode === "storing" ? "LEICHT" : arts.ironMode === "tapping" ? "SCHWER" : "NORMAL";
    const steelMode = arts.steelMode === "storing" ? "SPEICHERN" : arts.steelMode === "tapping" ? "ABRUFEN" : "NORMAL";
    drawResourceBar(
        context,
        24,
        124,
        242,
        game.hero.health,
        game.hero.maxHealth,
        "#e45b62",
        `LEBEN – ${Math.ceil(game.hero.health)}/${game.hero.maxHealth}`,
    );
    drawResourceBar(
        context,
        24,
        153,
        242,
        arts.ironReserve,
        arts.ironMax,
        "#70b9d8",
        `FERUCHEMIE · EISEN – ${ironMode}`,
    );
    drawResourceBar(
        context,
        24,
        182,
        242,
        arts.steelReserve,
        arts.steelMax,
        "#b9d9e8",
        `FERUCHEMIE · STAHL – ${steelMode}`,
    );
    drawResourceBar(
        context,
        24,
        211,
        242,
        arts.pewterReserve,
        arts.pewterMax,
        "#b778e6",
        `WEISSBLECH${arts.pewterActive ? " – AKTIV" : ""}`,
    );
    drawResourceBar(context, 24, 240, 116, iron, GAMEPLAY.burnCapacity, "#52b7ff", `ZIEHEN · Eisen ${Math.ceil(iron)}`);
    drawResourceBar(
        context,
        150,
        240,
        116,
        steel,
        GAMEPLAY.burnCapacity,
        "#ff6f61",
        `STOSSEN · Stahl ${Math.ceil(steel)}`,
    );
    context.fillStyle = "rgba(12, 15, 24, 0.72)";
    context.fillRect(SCREEN_WIDTH - 394, 12, 382, 92);
    context.fillStyle = "#f2f2f2";
    context.fillText("A/D Laufen · W Springen · F Nahkampf · Leertaste Münze", SCREEN_WIDTH - 384, 32);
    context.fillText("Links Stoßen · Rechts Ziehen · Q/E Gewicht umschalten", SCREEN_WIDTH - 384, 52);
    context.fillText("C/Shift Tempo umschalten · 1 Weißblech umschalten", SCREEN_WIDTH - 384, 72);
    context.fillText("Esc Pause · R Neustart", SCREEN_WIDTH - 384, 92);
    context.restore();
}

function drawResourceBar(context, x, y, width, value, maximum, color, label) {
    context.fillStyle = "#d7dbe7";
    context.font = "11px system-ui, sans-serif";
    context.fillText(label, x, y);
    context.fillStyle = "rgba(255, 255, 255, 0.14)";
    context.fillRect(x, y + 5, width, 8);
    context.fillStyle = color;
    context.fillRect(x, y + 5, width * (value / maximum), 8);
}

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
    context.fillText("ENTER zum Starten", SCREEN_WIDTH / 2, 292);
    context.fillStyle = "#d7dbe7";
    context.font = "16px system-ui, sans-serif";
    context.fillText("F: Nahkampf · Leertaste: Münze · Links: Stoßen · Rechts: Ziehen", SCREEN_WIDTH / 2, 334);
    context.font = "14px system-ui, sans-serif";
    context.fillText("Q/E: Gewicht · C/Shift: Tempo · 1: Weißblech", SCREEN_WIDTH / 2, 365);
    context.textAlign = "start";
}

export function renderMessageOverlay(context, title, subtitle) {
    context.fillStyle = "rgba(5, 7, 13, 0.72)";
    context.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    context.textAlign = "center";
    context.fillStyle = "white";
    context.font = "bold 46px Georgia, serif";
    context.fillText(title, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 - 12);
    context.fillStyle = "#f7e36d";
    context.font = "20px system-ui, sans-serif";
    context.fillText(subtitle, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 38);
    context.textAlign = "start";
}
