import { setGameState } from "../core/GameState.js";
import { performAction } from "../input/GameActions.js";
import { resetGame } from "../world/LevelManager.js";
import { getLevelMetadata } from "../world/LevelAccess.js";
import { keyText } from "./SettingsMenu.js";
import { pauseActions } from "./PauseMenu.js";

const lessons = [
    "Bewegung",
    "Metallkräfte",
    "Münzen & Anker",
    "Gewicht",
    "Tempo",
    "Gefahren",
    "Gegner",
    "Kombinationsrätsel",
    "Herausforderung",
    "Abschluss",
];

export function setupMenus(game, test) {
    const el = (id) => document.getElementById(id);
    const menu = el("menu"),
        nav = el("actions"),
        dialog = el("settings");
    const tutorial = game.campaign === "tutorial";
    const slot = game.progress;
    const initial = game.startLevelIndex;
    const unlocked = () => slot?.record?.unlocked.length ?? 1;
    let screen;
    const notify = (text) => {
        el("notice").textContent = text;
    };
    function button(text, name, click, key = "", disabled = false) {
        const b = document.createElement("button");
        b.textContent = text;
        b.dataset.action = name;
        b.disabled = disabled;
        if (key) {
            const tag = document.createElement("kbd");
            tag.dataset.key = key;
            tag.textContent = keyText(game, key);
            b.append(tag);
        }
        b.onclick = () => {
            game.feedback?.unlock();
            click();
        };
        nav.append(b);
    }
    function page(name, title, subtitle) {
        screen = name;
        menu.dataset.page = name;
        el("menu-title").textContent = title;
        el("subtitle").textContent = subtitle;
        nav.replaceChildren();
        notify("");
        menu.scrollTop = 0;
    }
    function go(query = "") {
        window.location.assign(window.location.pathname + query);
    }
    function home() {
        if (game.practice || test !== null || tutorial || !slot) return go();
        game.input.reset();
        setGameState(game, "title");
    }
    function start() {
        if (slot?.foreign) return go(tutorial ? "?continue=1" : "?campaign=tutorial&continue=1");
        performAction(game, "start");
    }
    function practice(index) {
        if (!Number.isInteger(index) || index < 0 || index >= game.levels.length || (!tutorial && index >= unlocked()))
            return;
        game.practice = true;
        game.progress = null;
        game.startLevelIndex = index;
        resetGame(game);
    }
    function choose(isTutorial) {
        if (!isTutorial && tutorial) return go("?selection=levels");
        page(
            "selection",
            isTutorial ? "Tutorials" : "Kampagne",
            isTutorial
                ? "Alle Lektionen sind als freie Übung verfügbar."
                : "Freigeschaltete Level · Wiederholungen ohne Speichern",
        );
        if (isTutorial && !slot?.foreign && !slot?.record && !tutorial)
            button("Tutorial mit Autosave starten", "course", () => go("?campaign=tutorial&continue=1"));
        const titles = isTutorial ? lessons : game.levels.map((level) => getLevelMetadata(level).name);
        titles.forEach((label, index) => {
            const locked = !isTutorial && index >= unlocked();
            const fresh = !isTutorial && !slot?.record && !slot?.foreign && index === initial;
            button(
                String(index + 1).padStart(2, "0") + "   " + label,
                "level-" + (index + 1),
                () => {
                    if (isTutorial && !tutorial) return go("?campaign=tutorial&lesson=" + (index + 1));
                    if (fresh) return start();
                    practice(index);
                },
                locked ? "Gesperrt" : fresh ? "Start" : "Übung",
                locked,
            );
        });
        button("Zurück", "back", show, "Esc");
    }
    function remove() {
        if (!slot || slot.readOnly) return;
        if (window.confirm("Lokalen Spielstand endgültig löschen?")) {
            slot.clear();
            game.updateSummary();
            show();
        }
    }
    function show() {
        const state = game.state;
        document.body.dataset.state = state;
        const playing = state === "playing";
        menu.hidden = playing;
        el("info").hidden = el("meters").hidden = !playing;
        game.canvas.tabIndex = playing ? 0 : -1;
        if (playing) {
            game.canvas.focus({ preventScroll: true });
            game.updateHud();
            return;
        }
        const label =
            (tutorial ? "Tutorial" : "Level") +
            " " +
            (game.levelIndex + 1) +
            " · " +
            getLevelMetadata(game.currentLevel).name;
        if (state === "paused") {
            page("pause", "Pause", label);
            pauseActions(game, button, notify, home);
        } else if (state === "title") {
            const saved = slot?.record;
            const resume = !!(saved || slot?.foreign);
            page(
                "home",
                "Allomancy",
                test !== null ? getLevelMetadata(game.currentLevel).name : tutorial ? "Tutorial · Zehn Lektionen" : "",
            );
            button(
                resume
                    ? "Fortsetzen"
                    : test !== null
                      ? "Test starten"
                      : tutorial
                        ? "Tutorial starten"
                        : "Kampagne starten",
                "start",
                start,
                "ENTER",
            );
            if (test === null) {
                button("Levelauswahl", "levels", () => choose(false));
                button("Tutorials", "lessons", () => choose(true));
                if (slot && !slot.readOnly && (saved || slot.foreign || slot.warning))
                    button("Spielstand löschen", "delete", remove, "Entf");
            }
            notify(
                slot?.warning ||
                    (slot?.foreign
                        ? "Fortsetzen öffnet " + (tutorial ? "die Kampagne." : "das Tutorial.")
                        : saved
                          ? (tutorial ? "Tutorial" : "Kampagne") +
                            " · " +
                            (saved.levelIndex + 1) +
                            " · " +
                            getLevelMetadata(game.levels[saved.levelIndex]).name
                          : ""),
            );
        } else {
            page(
                "end",
                state === "gameOver"
                    ? "Gefallen"
                    : game.practice
                      ? "Übung beendet"
                      : tutorial
                        ? "Tutorial abgeschlossen"
                        : "Kampagne abgeschlossen",
                label + " · " + game.points + " Punkte",
            );
            button("Erneut spielen", "restart", () => performAction(game, "restart"), "R");
            button("Hauptmenü", "home", home);
            notify(game.progress?.warning || "");
        }
    }
    dialog.addEventListener("close", () => {
        for (const tag of nav.querySelectorAll("kbd")) tag.textContent = keyText(game, tag.dataset.key);
    });
    const old = game.onStateChange;
    game.onStateChange = (state) => {
        old?.(state);
        show();
    };
    el("pause").onclick = () => performAction(game, "pause");
    const back = () => {
        if (screen === "selection") show();
        else if (game.state === "paused") performAction(game, "pause");
        else if (game.state !== "title" || tutorial || test !== null) home();
    };
    function navigate(direction) {
        const buttons = [...(dialog.open ? dialog : menu).querySelectorAll("button:enabled,select,input")].filter(
            (b) => !b.hidden,
        );
        const i = buttons.indexOf(document.activeElement);
        buttons[
            i === -1 ? (direction > 0 ? 0 : buttons.length - 1) : (i + direction + buttons.length) % buttons.length
        ]?.focus();
    }
    game.menuInput = (command) => {
        const focus = document.activeElement;
        if (command === "next" || command === "prev") navigate(command === "next" ? 1 : -1);
        else if (command === "back") {
            if (dialog.open) dialog.close();
            else back();
        } else if (command === "select") {
            if ((dialog.open ? dialog : menu).contains(focus)) focus.click();
            else nav.querySelector("button:enabled")?.click();
        } else if (dialog.open && ["left", "right"].includes(command)) {
            const delta = command === "left" ? -1 : 1;
            if (focus.tagName === "SELECT")
                focus.selectedIndex = Math.max(0, Math.min(focus.options.length - 1, focus.selectedIndex + delta));
            if (focus.type === "range") focus.valueAsNumber += delta * 5;
        }
    };
    window.addEventListener(
        "keydown",
        (event) => {
            if (dialog.open || game.state === "playing") return;
            const code = event.code;
            const focused = menu.contains(document.activeElement);
            let action;
            if (["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(code))
                action = () => navigate(["ArrowDown", "ArrowRight"].includes(code) ? 1 : -1);
            else if (focused && ["Enter", "Space"].includes(code)) action = () => game.menuInput("select");
            else if (screen === "selection" && code === "Escape") action = back;
            else if (screen === "selection" && code === game.input.keys.start) action = () => game.menuInput("select");
            else if (game.state === "title" && code === "KeyT" && !tutorial && test === null)
                action = () => go("?campaign=tutorial");
            else if (screen === "home" && code === "Delete") action = remove;
            else if (screen === "home" && code === game.input.keys.start)
                action = () => nav.querySelector("button:enabled")?.click();
            if (action) {
                event.preventDefault();
                event.stopImmediatePropagation();
                if (!event.repeat) action();
            }
        },
        true,
    );
    show();
    const params = new URLSearchParams(window.location.search);
    if (game.state === "title" && test === null) {
        if (tutorial && params.has("lesson")) practice(Number(params.get("lesson")) - 1);
        else if (params.has("continue") && !slot?.foreign) start();
        else if (!tutorial && params.get("selection") === "levels") choose(false);
    }
}
