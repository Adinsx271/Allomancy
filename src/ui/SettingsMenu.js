import { DEFAULT_KEYS, resolveKeys } from "../input/InputManager.js";
import { performAction } from "../input/GameActions.js";
const names = {
    start: "Start",
    pause: "Pause",
    restart: "Neustart",
    jump: "Springen",
    toggleMulti: "Mehrfachziel",
    melee: "Nahkampf",
    shoot: "Münze",
    tapWeight: "Gewicht abrufen",
    storeWeight: "Gewicht speichern",
    storeSpeed: "Tempo speichern",
    tapSpeed: "Tempo abrufen",
    tapSpeedAlt: "Tempo alternativ",
    burnPewter: "Weißblech",
    left: "Links",
    right: "Rechts",
    crouch: "Ducken",
};
const codes = [
    ...new Set([
        ...Object.values(DEFAULT_KEYS),
        ...Array.from("ABCDEFGHIJKLMNOPQRSUVWXYZ", (l) => "Key" + l),
        ...Array.from("0123456789", (n) => "Digit" + n),
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
    ]),
];
const slot = "allomancy.settings.v1";
const defaults = { music: 1, effects: 100, sparks: true, keys: DEFAULT_KEYS };
const label = (c) =>
    ({ Space: "Leertaste", Escape: "Esc", ShiftLeft: "Shift links", ShiftRight: "Shift rechts" })[c] ||
    c.replace(/^(Key|Digit)/, "");
function validate({ music, effects, sparks = true, keys }) {
    if (
        ![music, effects].every((n) => Number.isInteger(n) && n >= 0 && n <= 100) ||
        !keys ||
        !Object.values(keys).every((c) => codes.includes(c))
    )
        throw Error("Ungültige Einstellungen");
    return { music, effects, sparks: sparks === true, keys: resolveKeys(keys) };
}
const mappings = new WeakMap();
export function keyText(game, text) {
    const keys = game.input?.keys;
    if (!keys) return text;
    let map = mappings.get(keys);
    if (!map) {
        map = {};
        for (const [action, code] of Object.entries(DEFAULT_KEYS)) {
            const token = action === "start" ? "ENTER" : action === "tapSpeed" ? "Shift" : label(code);
            if (keys[action] !== code) map[token] = label(keys[action]);
        }
        mappings.set(keys, map);
    }
    return text.replace(/\b(ENTER|Esc|Shift|Leertaste|[A-Z1])\b/g, (t) => map[t] ?? t);
}
export function setupSettings(game, audio) {
    const dialog = document.querySelector("#settings"),
        button = document.querySelector("#options"),
        fields = dialog.querySelector("fieldset"),
        error = dialog.querySelector("output");
    const summary = document.querySelector("#summary");
    const states = {
        title: "Titel",
        paused: "Pause",
        playing: "Im Spiel",
        complete: "Abgeschlossen",
        gameOver: "Gefallen",
    };
    game.updateSummary = (hint = "") => {
        const text = [
            states[game.state],
            game.progress ? "Tutorial" : "Level",
            game.levelIndex + 1,
            "· Leben",
            Math.ceil(game.hero.health),
            "· Münzen",
            game.coinInventory,
            game.progress?.warning || hint,
        ].join(" ");
        if (summary.textContent !== text) summary.textContent = text;
    };
    game.updateSummary();
    const controls = {};
    for (const [action, name] of Object.entries(names)) {
        const row = document.createElement("label"),
            select = document.createElement("select");
        row.textContent = name;
        select.setAttribute("aria-label", name);
        for (const code of codes) {
            const option = document.createElement("option");
            option.value = code;
            option.textContent = label(code);
            select.append(option);
        }
        controls[action] = select;
        row.append(select);
        fields.append(row);
    }
    const sparks = dialog.querySelector("#sparks");
    const music = dialog.querySelector("#music"),
        effects = dialog.querySelector("#effects");
    let current = defaults;
    try {
        current = validate(JSON.parse(window.localStorage.getItem(slot)) ?? defaults);
    } catch {
        error.textContent = "Standardwerte aktiv · Einstellungen nicht lesbar";
    }
    function apply(value) {
        current = value;
        game.input.setKeys(value.keys);
        audio.volume = value.music / 100;
        game.effectVolume = value.effects / 100;
        game.sparks = value.sparks;
        game.feedback?.volume();
    }
    apply(current);
    function fill(value) {
        sparks.checked = value.sparks;
        music.value = value.music;
        effects.value = value.effects;
        for (const [action, select] of Object.entries(controls)) select.value = value.keys[action];
    }
    function show() {
        if (game.state === "playing") performAction(game, "pause");
        game.input.reset();
        fill(current);
        dialog.showModal();
    }
    button.onclick = show;
    dialog.querySelector("#defaults").onclick = () => fill(defaults);
    dialog.querySelector("#cancel").onclick = () => dialog.close();
    dialog.onclose = () => game.canvas.focus();
    dialog.querySelector("form").onsubmit = (e) => {
        e.preventDefault();
        try {
            const keys = Object.fromEntries(Object.entries(controls).map(([k, s]) => [k, s.value]));
            apply(validate({ sparks: sparks.checked, music: +music.value, effects: +effects.value, keys }));
        } catch (err) {
            error.textContent = err.message;
            return;
        }
        error.textContent = "";
        try {
            window.localStorage.setItem(slot, JSON.stringify(current));
        } catch {
            error.textContent = "Nur für diese Sitzung übernommen · Speicher gesperrt";
            return;
        }
        dialog.close();
    };
    window.addEventListener(
        "keydown",
        (e) => {
            if (dialog.open || (e.target === button && ["Enter", "Space"].includes(e.code))) {
                e.stopImmediatePropagation();
                return;
            }
            if (e.code === "F2") {
                e.preventDefault();
                if (!e.repeat) show();
            }
        },
        true,
    );
    const previous = game.onStateChange;
    game.onStateChange = (state) => {
        game.updateSummary();
        button.hidden = state === "playing";
        previous?.(state);
        game.feedback?.volume();
    };
    button.hidden = game.state === "playing";
}
