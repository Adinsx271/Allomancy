import test from "node:test";
import assert from "node:assert/strict";
import { setupGame } from "../fixtures/gameFixture.js";
import { FIXED_TIME_STEP as dt } from "../../shared/config/config.js";
import { fireCoin, updateProjectiles } from "../../src/entities/Coin.js";

import { beginMetalAction, updateMetalTarget } from "../../src/input/GameActions.js";
import { updateMetalInteraction } from "../../src/abilities/MetalPushPull.js";

import { drawHud } from "../../src/ui/HUD.js";

import { targetIndicesInCone } from "../../shared/math/angles.js";

const anchors = [8, 9].map((y) => ({ type: "metal", x: 9, y }));
async function setup(t, objects = anchors, mode = "pull") {
    const fixture = await setupGame(t, { objects });
    const { game, hero, press } = fixture;
    hero.globalPos[1] = 317; // Körpermitte exakt zwischen beiden Ankern
    game.input.pointerDown = true;
    game.input.getCursorWorldPosition = () => [304, 288];
    beginMetalAction(game, mode);
    press("KeyX");
    return fixture;
}
function coin(game, x, y = 288) {
    const previous = [...game.hero.vel];
    fireCoin(game);
    assert.deepEqual(game.hero.vel, previous);
    return Object.assign(game.projectiles.at(-1), { x, y, velocityX: 0, velocityY: 0 });
}
function tick(game) {
    updateMetalTarget(game);
    updateMetalInteraction(game, dt);
}
function labels(game) {
    const text = [];
    drawHud(
        {
            save() {},
            restore() {},
            fillRect() {},
            fillText(label) {
                text.push(label);
            },
        },
        game,
    );
    return text;
}

test("Kegel umfasst beide Seiten von 0°, aber weder Ursprung noch Ziele jenseits ±30°", () => {
    assert.deepEqual(
        targetIndicesInCone(
            [0, 0],
            [1, 0],
            [
                [100, -57],
                [100, 57],
                [100, -58],
                [100, 58],
                [0, 0],
                [-1, 0],
            ],
        ),
        [0, 1],
    );
    assert.deepEqual(targetIndicesInCone([0, 0], [0, 0], [[1, 0]]), []);
});

test("Symmetrische Anker addieren horizontal, vertikale Kräfte heben sich auf", async (t) => {
    const { game, hero, press } = await setup(t);
    tick(game);
    const distance = Math.hypot(160, 16);
    const expected = ((2 * 160) / distance) * (1300 - (546 * distance) / 520) * dt;
    assert.ok(Math.abs(hero.vel[0] - expected) < 1e-10);
    assert.equal(hero.vel[1], 0);
    assert.equal(hero.burn.iron, 100 - 0.125 * 1.5);
    assert.equal(hero.burn.steel, 100);
    assert.ok(labels(game).includes("Aktive Ziele: 2 / 2"));
    press("KeyR");
    assert.equal(game.input.abilityModes.multi, false);
    assert.equal(game.selectedMetalIndices.size, 0);
    assert.equal(game.activeMetalIndices.size, 0);
});

test("Tempolimit greift einmal nach der Summe unabhängig von der Reihenfolge", async (t) => {
    for (const objects of [anchors, [...anchors].reverse()]) {
        const { game, hero } = await setup(t, objects);
        hero.vel = [559, 0];
        tick(game);
        assert.deepEqual(hero.vel, [560, 0]);
    }
});

test("Anker und freie Münze teilen den letzten Brennrest proportional", async (t) => {
    async function run(amount) {
        const { game, hero } = await setup(t, anchors, "push");
        const free = coin(game, 244);
        coin(game, 700);
        coin(game, 140, 200);
        hero.burn.steel = amount;
        tick(game);
        assert.equal(game.activeMetalIndices.size, 3);
        assert.equal(hero.burn.steel, Math.max(0, amount - 0.25));
        const vx = hero.vel[0];
        const speed = free.velocityX;
        if (!hero.burn.steel) {
            tick(game);
            assert.equal(game.metalActive, false);
            assert.equal(hero.vel[0], vx);
            assert.equal(free.velocityX, speed);
        }
        return [vx, speed];
    }
    const full = await run(100);
    assert.ok(full[0] < 0 && full[1] > 0);
    assert.deepEqual(
        await run(0.125),
        full.map((v) => v / 2),
    );
});

test("Unwirksame Bodenmünze kostet nichts zusätzlich, Einsammeln erhält die zweite Auswahl", async (t) => {
    const { game, hero } = await setup(t, [], "push");
    hero.globalPos[1] = 320;
    game.input.getCursorWorldPosition = () => [144, 314];
    const first = coin(game, 144, 314);
    first.age = 1;
    const other = coin(game, 144, 310);
    tick(game);
    assert.equal(first.pinnedThisStep, false);
    assert.equal(other.allomancyActiveThisStep, true);
    assert.equal(hero.burn.steel, 99.875);
    assert.ok(labels(game).includes("Aktive Ziele: 1 / 2"));
    updateProjectiles(game, dt);
    assert.deepEqual(game.projectiles, [other]);
    assert.deepEqual([...game.activeMetalIndices], [0]);
    assert.deepEqual([...game.selectedMetalIndices], [0]);
});

test("Mehrfachauswahl ohne wirksame Kraft verbraucht nichts und bleibt sitzungsgebunden", async (t) => {
    const { game, hero } = await setup(t, [], "push");
    const second = await setupGame(t);
    assert.equal(second.game.input.abilityModes.multi, false);
    tick(game);
    assert.equal(hero.burn.steel, 100);
    assert.equal(game.metalActive, false);
    game.input.reset();
    assert.equal(game.selectedMetalIndices.size, 0);
});
