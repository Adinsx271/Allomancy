import test from "node:test";
import assert from "node:assert/strict";
import { GAMEPLAY } from "../../shared/config/config.js";
import { calculateFallDamage, calculateRegenerationRate } from "../../src/components/Health.js";

test("langsame Landungen verursachen keinen Fallschaden", () => {
    assert.equal(calculateFallDamage(GAMEPLAY.safeFallSpeed), 0);
    assert.equal(calculateFallDamage(GAMEPLAY.safeFallSpeed - 100), 0);
});

test("Gewicht und Weißblech verändern den Fallschaden", () => {
    const speed = GAMEPLAY.safeFallSpeed + 200;
    const normal = calculateFallDamage(speed, 1, false);
    const light = calculateFallDamage(speed, 0.55, false);
    const heavy = calculateFallDamage(speed, 1.9, false);
    const protectedByPewter = calculateFallDamage(speed, 1, true);

    assert.equal(light < normal, true);
    assert.equal(heavy > normal, true);
    assert.equal(protectedByPewter < normal, true);
});

test("Weißblech verdoppelt die Lebensregeneration", () => {
    assert.equal(calculateRegenerationRate(false), 2);
    assert.equal(calculateRegenerationRate(true), 4);
});
