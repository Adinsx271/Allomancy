import { keyText } from "./SettingsMenu.js";
import { GAMEPLAY } from "../../shared/config/config.js";
import { getMetalMode } from "../abilities/MetalMode.js";

export const hints = [
    "D laufen · S im Tunnel halten · danach mit W über die Stufe",
    "Auf den Träger über dir zielen · rechts ziehen, links abstoßen",
    "Leertaste wirft eine Münze · links gegen die Münze stoßen · am Boden als Anker nutzen",
    "E speichert Gewicht · leichter mit W hochspringen · bei vollem Speicher zuerst Q nutzen",
    "C lädt Tempo · Shift schaltet Schub ein · mit Anlauf kurz vor der Kante W drücken",
    "Mit W über beide Gefahren springen · die Fahne sichert deinen Zustand",
    "F trifft im Nahkampf · mit 1 Weißblech einschalten oder der Wache ausweichen",
    "Mit E und W oder Eisen zum Schalter über der Stufe · durch das offene Tor",
    "Gefahr überspringen · mit Shift und W über den Abgrund · Wache passieren",
    "Q schafft Platz für E · oben zum ersten Schalter · mit S zum zweiten · zum Ausgang",
];
export function targetLabel(game) {
    const mode = getMetalMode(game.hero);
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
    return targetLabel;
}
export function setupHud(game) {
    const meters = document.querySelector("#meters");
    const level = document.querySelector("#level"),
        hint = document.querySelector("#hint");
    const write = (el, t) => {
        if (el.textContent !== t) el.textContent = t;
    };
    function meter(label, color) {
        const el = document.createElement("div"),
            caption = document.createElement("span"),
            amount = document.createElement("b"),
            bar = document.createElement("i");
        el.className = "meter";
        el.style.setProperty("--metal", color);
        caption.textContent = label;
        el.append(caption, amount, bar);
        meters.append(el);
        let previous;
        return (value, max, mode = "") => {
            const n = Math.ceil(value);
            write(amount, (mode ? mode + " · " : "") + n);
            const ratio = Math.round((value / max) * 100);
            if (previous !== ratio) {
                bar.style.setProperty("--fill", ratio + "%");
                previous = ratio;
            }
        };
    }
    const health = meter("Leben", "#f67f89"),
        coins = document.createElement("div");
    coins.className = "coins";
    coins.title = "Münzen";
    meters.append(coins);
    const iron = meter("Eisen · Zug", "#6ecafa"),
        steel = meter("Stahl · Stoß", "#ff987b"),
        weight = meter("Gewicht", "#86dbcd"),
        speed = meter("Tempo", "#ffd38a"),
        pewter = meter("Weißblech", "#d5a3ff");
    game.updateHud = () => {
        const h = game.hero,
            a = h.metalArts;
        health(h.health, h.maxHealth);
        write(coins, "◉ " + game.coinInventory);
        iron(h.burn.iron, GAMEPLAY.burnCapacity);
        steel(h.burn.steel, GAMEPLAY.burnCapacity);
        weight(
            a.ironReserve,
            a.ironMax,
            a.ironMode === "storing" ? "Leicht" : a.ironMode === "tapping" ? "Schwer" : "",
        );
        speed(
            a.steelReserve,
            a.steelMax,
            a.steelMode === "storing" ? "Laden" : a.steelMode === "tapping" ? "Schub" : "",
        );
        pewter(a.pewterReserve, a.pewterMax, a.pewterActive ? "Aktiv" : "");
        const tutorial = game.campaign === "tutorial";
        const mode = getMetalMode(h);
        const target = targetLabel(game);
        const message =
            game.progress?.warning ||
            (game.input.pointerDown
                ? (mode === "pull" ? "Ziehen" : "Stoßen") + " · " + target
                : tutorial
                  ? keyText(game, hints[game.levelIndex])
                  : target);
        write(
            level,
            (game.practice ? "Übung" : tutorial ? "Tutorial" : "Level") +
                " " +
                (game.levelIndex + 1) +
                "/" +
                game.levels.length +
                (game.checkpoint ? " ⚑" : "") +
                " · " +
                keyText(game, game.input.abilityModes.multi ? "X Mehrfach" : "X Einzelziel") +
                (game.points ? " · " + game.points + " P" : ""),
        );
        write(hint, message);
        game.updateSummary?.(message);
    };
}
