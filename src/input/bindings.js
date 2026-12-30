export const DEFAULT_KEYS = Object.freeze({
    start: "Enter",
    pause: "Escape",
    restart: "KeyR",
    jump: "KeyW",
    toggleMulti: "KeyX",
    melee: "KeyF",
    shoot: "Space",
    tapWeight: "KeyQ",
    storeWeight: "KeyE",
    storeSpeed: "KeyC",
    tapSpeed: "ShiftLeft",
    tapSpeedAlt: "ShiftRight",
    burnPewter: "Digit1",
    left: "KeyA",
    right: "KeyD",
    crouch: "KeyS",
});
export function resolveKeys(overrides = {}) {
    const keys = { ...DEFAULT_KEYS, ...overrides };
    const used = new Set();
    for (const [action, code] of Object.entries(keys)) {
        if (!Object.hasOwn(DEFAULT_KEYS, action) || typeof code !== "string" || !code.trim() || code !== code.trim())
            throw new Error("Ungültige Tastenbelegung: " + action);
        if (used.has(code)) throw new Error("Doppelte Taste: " + code);
        used.add(code);
    }
    return Object.freeze(keys);
}
