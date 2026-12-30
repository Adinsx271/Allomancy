import assert from "node:assert/strict";
import test from "node:test";
import { fireCoin, updateProjectiles } from "../../src/entities/Coin.js";

import { FIXED_TIME_STEP as dt } from "../../shared/config/config.js";
import { beginMetalAction, updateMetalTarget } from "../../src/input/GameActions.js";
import { updateMetalInteraction } from "../../src/abilities/MetalPushPull.js";

import { getMetalTargets } from "../../src/abilities/MetalTargeting.js";

import { drawHud } from "../../src/ui/HUD.js";

import { setupGame } from "../fixtures/gameFixture.js";

function label(game) {
    let result;
    drawHud(
        {
            save() {},
            restore() {},
            fillRect() {},
            fillText(text, x, y) {
                if (y === 106) result = text;
            },
        },
        game,
    );
    return result;
}
async function scene(t) {
    const { game } = await setupGame(t, { objects: [{ type: "metal", x: 9, y: 8 }] });
    function coin(x, y = 291) {
        fireCoin(game);
        return Object.assign(game.projectiles.at(-1), { x, y, velocityX: 0, velocityY: 0, age: 1 });
    }
    function aim(x, y = 291) {
        game.input.pointerDown = true;
        game.input.getCursorWorldPosition = () => [x, y];
        beginMetalAction(game, "push");
        updateMetalTarget(game);
    }
    return { game, coin, aim };
}
test("Eingesammeltes Ziel überträgt weder Markierung noch aktive Kraft auf den Nachfolger", async (t) => {
    const { game, coin, aim } = await scene(t);
    coin(154);
    const next = coin(210);
    aim(154);
    updateMetalInteraction(game, dt);
    assert.equal(game.metalActive, true);
    updateProjectiles(game, dt);
    assert.deepEqual(game.projectiles, [next]);
    assert.equal(game.selectedMetalIndex, null);
    assert.equal(game.metalActive, false);
    assert.match(label(game), /Kein Ziel/);
    updateMetalTarget(game);
    assert.equal(getMetalTargets(game)[game.selectedMetalIndex].coin, next);
    assert.equal(game.metalActive, false);
});
test("Zwei frühere Münzen verschwinden, die gewählte Münze bleibt aktiv hinter dem Block", async (t) => {
    const { game, coin, aim } = await scene(t);
    coin(145);
    coin(150);
    const target = coin(220);
    aim(220);
    updateMetalInteraction(game, dt);
    assert.equal(game.selectedMetalIndex, 3);
    updateProjectiles(game, dt);
    assert.equal(game.selectedMetalIndex, 1);
    assert.equal(getMetalTargets(game)[1].coin, target);
    assert.equal(label(game), "Kraft aktiv");
});
test("Block bleibt beim Einsammeln aktiv, Wechsel und Zielverlust löschen die Kraftanzeige", async (t) => {
    const { game, coin, aim } = await scene(t);
    coin(150);
    coin(220);
    aim(304, 272);
    updateMetalInteraction(game, dt);
    updateProjectiles(game, dt);
    assert.equal(game.selectedMetalIndex, 0);
    assert.equal(game.metalActive, true);
    game.input.getCursorWorldPosition = () => [220, 291];
    updateMetalTarget(game);
    assert.equal(game.selectedMetalIndex, 1);
    assert.equal(game.metalActive, false);
    updateMetalInteraction(game, dt);
    game.input.getCursorWorldPosition = () => [10, 291];
    updateMetalTarget(game);
    assert.equal(game.selectedMetalIndex, null);
    assert.equal(game.metalActive, false);
});
test("HUD unterscheidet erfasstes Nahziel von aktiver Kraft ohne Fixierung", async (t) => {
    const { game, coin, aim } = await scene(t);
    const target = coin(144, 314);
    target.contactFloor = true;
    aim(144, 314);
    updateMetalInteraction(game, dt);
    assert.equal(target.pinnedThisStep, false);
    assert.equal(game.metalActive, false);
    assert.equal(label(game), "Ziel erfasst · keine Kraft");
});

test("Richtungswechsel am selben Ziel übernimmt keine alte Kraftanzeige", async (t) => {
    const { game, aim } = await scene(t);
    aim(304, 272);
    updateMetalInteraction(game, dt);
    assert.equal(game.metalActive, true);
    beginMetalAction(game, "pull");
    updateMetalTarget(game);
    assert.equal(game.selectedMetalIndex, 0);
    assert.equal(game.metalActive, false);
    updateMetalInteraction(game, dt);
    assert.equal(game.metalActive, true);
});

test("Leeres Brennmetall lässt die Auswahl bestehen und wird im HUD erklärt", async (t) => {
    const { game, aim } = await scene(t);
    game.hero.burn.steel = 0;
    aim(304, 272);
    updateMetalInteraction(game, dt);
    assert.equal(game.selectedMetalIndex, 0);
    assert.equal(label(game), "Ziel erfasst · Brennvorrat leer");
});
