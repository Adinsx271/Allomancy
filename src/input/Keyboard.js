export function bindKeyboard(input, events) {
    events.addEventListener("keydown", (event) => input.onKeyDown(event));
    events.addEventListener("keyup", (event) => input.onKeyUp(event));
}
