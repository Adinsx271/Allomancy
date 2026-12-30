import { beginMetalAction, performAction } from "./GameActions.js";

export function connectPad(game) {
    const input = game.input;
    let previous = [],
        id,
        blocked = true,
        mode;
    function release() {
        input.padDirection = 0;
        input.padCrouch = false;
        if (mode) input.releaseMetalTarget();
        mode = null;
        input.padAim = null;
    }
    function reset() {
        release();
        blocked = true;
        previous = [];
    }
    window.addEventListener("blur", reset);
    window.addEventListener("gamepaddisconnected", reset);
    for (const type of ["pointerdown", "pointermove"]) game.canvas.addEventListener(type, reset, { capture: true });
    return () => {
        let pad;
        try {
            pad = Array.from(window.navigator.getGamepads?.() ?? []).find(
                (p) => p?.connected && p.mapping === "standard",
            );
        } catch {
            reset();
            return;
        }
        if (!pad || !document.hasFocus() || document.hidden || document.querySelector("#settings").open) {
            reset();
            return;
        }
        if (id !== pad.index) {
            reset();
            id = pad.index;
        }
        const buttons = pad.buttons.map((b) => b.pressed);
        const [x, , rx, ry] = pad.axes;
        const aim = Math.hypot(rx, ry) > 0.23;
        if (blocked) {
            blocked = buttons.some(Boolean) || aim || Math.abs(x) > 0.23;
            return;
        }
        const pressed = (i) => buttons[i] && !previous[i];
        if (buttons.some((_, i) => pressed(i))) game.feedback?.unlock();
        if (pressed(9)) performAction(game, game.state === "title" ? "start" : "pause");
        else if (pressed(8)) performAction(game, "restart");
        else if (game.state === "playing") {
            input.padDirection = Math.abs(x) > 0.23 ? Math.sign(x) : 0;
            input.padCrouch = buttons[1];
            if (aim) {
                if (input.pointerDown && !mode) input.releaseMetalTarget();
                input.padAim = [rx, ry];
            }
            const next = buttons[4] === buttons[5] ? null : buttons[4] ? "pull" : "push";
            if (mode !== next || (next && !input.pointerDown)) {
                if (mode) input.releaseMetalTarget();
                mode = next;
                if (mode) {
                    if (!input.padAim) input.padAim = [game.hero.looksRight ? 1 : -1, 0];
                    input.pointerDown = beginMetalAction(game, mode);
                }
            }
            for (const [i, action] of [
                [0, "jump"],
                [2, "melee"],
                [3, "shoot"],
                [6, "tapWeight"],
                [7, "storeWeight"],
                [12, "burnPewter"],
                [13, "toggleMulti"],
                [14, "storeSpeed"],
                [15, "tapSpeed"],
            ]) {
                if (pressed(i)) performAction(game, action);
            }
            if (previous[0] && !buttons[0]) performAction(game, "releaseJump");
        }
        if (game.state !== "playing") release();
        previous = buttons;
    };
}
