import { DEFAULT_KEYS, resolveKeys } from "../input/bindings.js";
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
function validate({ music, effects, sparks = true, keys }) {
    if (
        ![music, effects].every((n) => Number.isInteger(n) && n >= 0 && n <= 100) ||
        !keys ||
        !Object.values(keys).every((c) => codes.includes(c))
    )
        throw Error("Ungültige Einstellungen");
    return { music, effects, sparks: sparks === true, keys: resolveKeys(keys) };
}
export { codes, defaults, validate };
export function loadSettings() {
    return validate(JSON.parse(window.localStorage.getItem(slot)) ?? defaults);
}
export function storeSettings(current) {
    window.localStorage.setItem(slot, JSON.stringify(current));
}
