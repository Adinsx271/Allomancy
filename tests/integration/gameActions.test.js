import test from "node:test";
import assert from "node:assert/strict";
import { setupGame } from "../fixtures/gameFixture.js";
import { performAction } from "../../src/input/GameActions.js";

function send(target, type, data = {}) {
    const event = Object.assign(new Event(type, { cancelable: true }), data);
    target.dispatchEvent(event);
    return event.defaultPrevented;
}

test("Aktionen sind ohne Tastatur aufrufbar und beachten Pause und Angriffssperre", async (t) => {
    const { game } = await setupGame(t);
    const coins = game.coinInventory;
    performAction(game, "pause");
    performAction(game, "shoot");
    performAction(game, "tapWeight");
    assert.equal(game.coinInventory, coins);
    assert.equal(game.input.abilityModes.iron, "normal");
    performAction(game, "pause");
    performAction(game, "shoot");
    performAction(game, "shoot");
    assert.equal(game.coinInventory, coins - 1);
    assert.equal(game.projectiles.length, 1);
});

test("Gegenläufige Eingaben heben sich bis zum Loslassen auf, Fokusverlust löst gehaltene Tasten", async (t) => {
    const { hero, events, step } = await setupGame(t);
    assert.equal(send(events, "keydown", { code: "KeyD" }), true);
    send(events, "keydown", { code: "KeyA" });
    step();
    assert.equal(hero.vel[0], 0);
    send(events, "keyup", { code: "KeyA" });
    assert.equal(hero.vel[0], 0);
    step();
    assert.ok(hero.vel[0] > 0);
    send(events, "blur");
    step();
    assert.equal(hero.vel[0], 0);
});

test("Schalter reagieren einmal pro Tastendruck, beide Umschalttasten schalten Stahl", async (t) => {
    const { game, events } = await setupGame(t);
    send(events, "keydown", { code: "ShiftRight" });
    send(events, "keydown", { code: "ShiftRight", repeat: true });
    assert.equal(game.input.abilityModes.steel, "tapping");
    send(events, "keyup", { code: "ShiftRight" });
    send(events, "keydown", { code: "ShiftLeft" });
    assert.equal(game.input.abilityModes.steel, "normal");
    assert.equal(send(events, "keydown", { code: "KeyZ" }), false);
});

test("Skalierter Zeiger wählt sofort, falsche Maustaste hält das Ziel, Abbruch und Fokusverlust lösen es", async (t) => {
    const { game, events, hero } = await setupGame(t, { objects: [{ type: "metal", x: 9, y: 8 }] });
    Object.assign(game.canvas, {
        width: 800,
        height: 480,
        getBoundingClientRect: () => ({ left: 10, top: 20, width: 400, height: 240 }),
    });
    for (const type of ["pointercancel", "blur"]) {
        assert.equal(send(game.canvas, "pointerdown", { button: 2, clientX: 162, clientY: 156 }), true);
        assert.deepEqual(game.input.getCursorWorldPosition(), [304, 272]);
        assert.equal(game.selectedMetalIndex, 0);
        send(events, "pointerup", { button: 0 });
        assert.ok(hero.inputFlags.pullMetal);
        send(events, type);
        assert.equal(game.selectedMetalIndex, null);
        assert.equal(hero.inputFlags.pullMetal, false);
        assert.equal(game.input.pointerDown, false);
    }
});

test("Getrennte Tastenprofile prüfen Konflikte, Sprungende und gehaltene Bewegung ohne Standardänderung", async (t) => {
    const { resolveKeys } = await import("../../src/input/bindings.js");
    const { InputController } = await import("../../src/input/InputManager.js");
    assert.throws(() => resolveKeys({ left: "KeyD" }), /Doppelte/);
    assert.throws(() => resolveKeys({ other: "KeyZ" }), /Ungültige/);
    const { game, hero, step } = await setupGame(t);
    const keys = new EventTarget();
    game.input = new InputController(game, keys, { right: "ArrowRight", jump: "ArrowUp", toggleMulti: "KeyZ" });
    assert.equal(send(keys, "keydown", { code: "KeyD" }), false);
    send(keys, "keydown", { code: "ArrowRight" });
    step();
    assert.ok(hero.vel[0] > 0);
    send(keys, "keydown", { code: "KeyZ" });
    assert.equal(game.input.abilityModes.multi, true);
    send(keys, "keydown", { code: "ArrowUp" });
    step();
    const vy = hero.vel[1];
    assert.ok(vy < 0);
    send(keys, "keyup", { code: "ArrowUp" });
    assert.equal(hero.vel[1], vy); // Wie bei W bleibt der Luftimpuls erhalten.
    assert.ok(!game.input.pressedKeys.has("ArrowUp"));
    assert.equal(resolveKeys().right, "KeyD");
});
