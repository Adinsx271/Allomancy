import { applyHeldActions, beginMetalAction, endMetalAction, performAction, updateMetalTarget } from "./gameActions.js";

const keyActions = new Map([
    ["Enter", "start"],
    ["Escape", "pause"],
    ["KeyR", "restart"],
    ["KeyW", "jump"],
    ["KeyX", "toggleMulti"],
    ["KeyF", "melee"],
    ["Space", "shoot"],
    ["KeyQ", "tapWeight"],
    ["KeyE", "storeWeight"],
    ["KeyC", "storeSpeed"],
    ["ShiftLeft", "tapSpeed"],
    ["ShiftRight", "tapSpeed"],
    ["Digit1", "burnPewter"],
]);

export class InputController {
    constructor(game, events = window) {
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

    onKeyDown(event) {
        const action = keyActions.get(event.code);
        if (action || ["KeyA", "KeyD", "KeyS"].includes(event.code)) event.preventDefault();
        this.pressedKeys.add(event.code);
        if (!event.repeat && action) performAction(this.game, action);
    }

    onKeyUp(event) {
        this.pressedKeys.delete(event.code);
        if (event.code === "KeyW") performAction(this.game, "releaseJump");
    }

    update(deltaTime) {
        const direction = Number(this.pressedKeys.has("KeyD")) - Number(this.pressedKeys.has("KeyA"));
        applyHeldActions(this.game, direction, this.pressedKeys.has("KeyS"), deltaTime);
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
        if (!this.pointerCanvasPosition) return null;
        return [this.pointerCanvasPosition[0] + game.camera.x, this.pointerCanvasPosition[1] + game.camera.y];
    }
}
