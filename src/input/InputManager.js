import { applyHeldActions, beginMetalAction, endMetalAction, performAction, updateMetalTarget } from "./GameActions.js";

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

export class InputController {
    constructor(game, events = window, overrides = {}) {
        this.setKeys(overrides);
        this.game = game;
        const { canvas } = game;
        this.pressedKeys = new Set();
        this.pointerDown = false;
        this.metalButton = null;
        this.pointerCanvasPosition = null;
        this.abilityModes = {
            iron: "normal",
            steel: "normal",
            pewter: false,
            multi: false,
        };
        events.addEventListener("keydown", (event) => this.onKeyDown(event));
        events.addEventListener("keyup", (event) => this.onKeyUp(event));
        events.addEventListener("blur", () => this.reset());
        events.addEventListener("pointerup", (event) => this.onPointerUp(event));
        events.addEventListener("pointercancel", () => this.releaseMetalTarget());
        canvas.addEventListener("pointerdown", (event) => this.onPointerDown(event));
        canvas.addEventListener("pointermove", (event) => this.onPointerMove(event));
        canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    }

    setKeys(overrides) {
        this.keys = resolveKeys(overrides);
        this.keyActions = new Map(
            Object.entries(this.keys).map(([action, code]) => [code, action === "tapSpeedAlt" ? "tapSpeed" : action]),
        );
    }
    onKeyDown(event) {
        const action = this.keyActions.get(event.code);
        if (!action) return;
        event.preventDefault();
        this.pressedKeys.add(event.code);
        if (!event.repeat && !["left", "right", "crouch"].includes(action)) performAction(this.game, action);
    }

    onKeyUp(event) {
        this.pressedKeys.delete(event.code);
        if (event.code === this.keys.jump) performAction(this.game, "releaseJump");
    }

    update(deltaTime) {
        const direction = Number(this.pressedKeys.has(this.keys.right)) - Number(this.pressedKeys.has(this.keys.left));
        applyHeldActions(
            this.game,
            direction || this.padDirection || 0,
            this.pressedKeys.has(this.keys.crouch) || !!this.padCrouch,
            deltaTime,
        );
    }

    onPointerDown(event) {
        const { game } = this;
        if (![0, 2].includes(event.button)) return;
        if (!beginMetalAction(game, event.button === 2 ? "pull" : "push")) return;
        event.preventDefault();
        this.pointerDown = true;
        this.metalButton = event.button;
        game.canvas.setPointerCapture?.(event.pointerId);
        this.storePointerPosition(event);
        updateMetalTarget(game);
    }

    onPointerMove(event) {
        this.storePointerPosition(event);
    }

    onPointerUp(event) {
        if (event.button !== this.metalButton) return;
        event.preventDefault();
        this.releaseMetalTarget();
    }

    storePointerPosition(event) {
        const { game } = this;
        const rect = game.canvas.getBoundingClientRect();
        const scaleX = game.canvas.width / rect.width;
        const scaleY = game.canvas.height / rect.height;
        this.pointerCanvasPosition = [(event.clientX - rect.left) * scaleX, (event.clientY - rect.top) * scaleY];
    }

    releaseMetalTarget() {
        this.pointerDown = false;
        this.metalButton = null;
        endMetalAction(this.game);
    }

    reset() {
        this.pressedKeys.clear();
        this.releaseMetalTarget();
    }

    resetAbilityToggles() {
        this.abilityModes.iron = "normal";
        this.abilityModes.steel = "normal";
        this.abilityModes.pewter = false;
        this.abilityModes.multi = false;
    }

    getCursorWorldPosition() {
        const { game } = this;
        if (this.padAim) {
            const hero = this.game.hero;
            return [
                hero.globalPos[0] + this.padAim[0] * 400,
                hero.globalPos[1] - hero.size[1] / 2 + this.padAim[1] * 400,
            ];
        }
        if (!this.pointerCanvasPosition) return null;
        return [this.pointerCanvasPosition[0] + game.camera.x, this.pointerCanvasPosition[1] + game.camera.y];
    }
}
