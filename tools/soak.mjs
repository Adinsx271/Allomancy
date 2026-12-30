import { strict as assert } from "node:assert";
import process from "node:process";
import { performance } from "node:perf_hooks";
import { setupGame } from "../tests/fixtures/gameFixture.js";
const { game, press, step } = await setupGame(null, {
    objects: [
        { type: "checkpoint", id: "start", x: 4, y: 9 },
        { type: "guard", x: 12, y: 9, armorMetal: 1, weaponMetal: 0.5 },
        { type: "training", x: 8, y: 9 },
    ],
});
const samples = [];
for (let round = 0; round < 61; round++) {
    const start = performance.now();
    for (let second = 0; second < 60; second++) {
        if (second % 15 === 0) press("KeyR");
        if (second % 3 === 0) press("Space");
        if (second % 4 === 0) press("KeyX");
        press("KeyF");
        if (second % 2 === 0) press("KeyW");
        step(60);
        assert.equal(game.state, "playing");
        assert.ok([...game.hero.globalPos, ...game.hero.vel, game.hero.health].every(Number.isFinite));
        assert.ok(game.projectiles.length + game.coinInventory <= 5);
    }
    if (round) samples.push(performance.now() - start);
    if (round % 10 === 0) {
        globalThis.gc?.();
        const { heapUsed, rss } = process.memoryUsage();
        process.stdout.write(JSON.stringify({ round, heapUsed, rss }) + "\n");
    }
}
samples.sort((a, b) => a - b);
process.stdout.write(
    JSON.stringify({ steps: 216000, medianMsPerMinute: samples[30], p95MsPerMinute: samples[56] }) + "\n",
);
