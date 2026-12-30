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
        if (!pad || !document.hasFocus() || document.hidden) {
            reset();
            return;
        }
        if (id !== pad.index) {
            reset();
            id = pad.index;
        }
        const buttons = pad.buttons.map((b) => b.pressed);
        const [x, y, rx, ry] = pad.axes;
        const aim = Math.hypot(rx, ry) > 0.23;
        if (blocked) {
            blocked = buttons.some(Boolean) || aim || Math.abs(x) > 0.23;
            return;
        }
        const settings = document.querySelector("#settings").open;
        buttons[16] = y > 0.6;
        buttons[17] = y < -0.6;
        const pressed = (i) => buttons[i] && !previous[i];
        if (buttons.some((_, i) => pressed(i))) game.feedback?.unlock();
        if (settings || (game.state !== "playing" && (game.state === "title" || (!pressed(9) && !pressed(8))))) {
            release();
            const command =
                pressed(12) || pressed(17)
                    ? "prev"
                    : pressed(13) || pressed(16)
                      ? "next"
                      : pressed(0) || pressed(9)
                        ? "select"
                        : pressed(1)
                          ? "back"
                          : pressed(14)
                            ? "left"
                            : pressed(15)
                              ? "right"
                              : null;
            if (command) game.menuInput(command);
        } else if (pressed(9)) performAction(game, "pause");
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
