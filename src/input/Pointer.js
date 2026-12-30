export function bindPointer(input, events) {
    events.addEventListener("pointerup", (event) => input.onPointerUp(event));
    events.addEventListener("pointercancel", () => input.releaseMetalTarget());
    input.game.canvas.addEventListener("pointerdown", (event) => input.onPointerDown(event));
    input.game.canvas.addEventListener("pointermove", (event) => input.onPointerMove(event));
    input.game.canvas.addEventListener("contextmenu", (event) => event.preventDefault());
}
