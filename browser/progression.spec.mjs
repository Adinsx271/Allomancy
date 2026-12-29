import { test, expect } from "@playwright/test";

import { GAMEPLAY, TILE_SIZE } from "../gameConfig.js";

async function openTitle(page) {
    await page.goto("/");
    await expect.poll(() => page.evaluate(async () => (await import("/gameRuntime.js")).game?.state)).toBe("title");
}

async function snapshot(page) {
    return page.evaluate(async () => {
        const { game } = await import("/gameRuntime.js");
        return {
            level: game.levelIndex,
            state: game.state,
            x: game.hero.globalPos[0],
            y: game.hero.globalPos[1],
            ground: game.hero.isGrounded,
            points: game.points,
            coins: game.coinInventory,
            steel: game.hero.metalArts.steelReserve,
            shots: game.projectiles.length,
        };
    });
}

test("Die Demo ist über beide Ausgänge spielbar und startet nach dem Abschluss neu", async ({ page }) => {
    await page.clock.install();
    await openTitle(page);
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    expect((await snapshot(page)).state).toBe("paused");
    await page.keyboard.press("Escape");
    await page.keyboard.down("d");
    async function runUntil(condition) {
        for (let i = 0; i < 70; i++) {
            const current = await snapshot(page);
            if (condition(current)) return;
            await page.clock.fastForward(100);
        }
        throw new Error("Etappenziel verfehlt: " + JSON.stringify(await snapshot(page)));
    }
    // Vor beiden Gruben Stahl abrufen und mit Anlauf springen. Nur die Uhr wird beschleunigt.
    for (const edge of [13, 30]) {
        await runUntil((s) => s.x >= (edge - 4) * TILE_SIZE && s.ground);
        await page.keyboard.press("ShiftLeft");
        await page.clock.fastForward(200);

        await page.keyboard.press("w");
        await page.clock.fastForward(200);
        await page.keyboard.press("ShiftLeft");
    }
    await page.clock.fastForward(100);
    const remainingSteel = (await snapshot(page)).steel;
    await runUntil((s) => s.level === 1 && s.state === "playing");
    expect((await snapshot(page)).steel).toBe(remainingSteel);
    await runUntil((s) => s.state === "complete");
    await page.keyboard.up("d");
    expect((await snapshot(page)).points).toBeGreaterThan(0);
    await page.keyboard.press("r");
    expect(await snapshot(page)).toMatchObject({ level: 0, state: "playing", points: 0 });
    expect(await page.pageErrors()).toEqual([]);
});

test("Nach einem Sturz aus der Spielwelt setzt R den Versuch zurück", async ({ page }) => {
    // Die Gruben der Demo haben einen Boden. Nur für diesen Test eine offene Kante laden.
    await page.route("**/levels/level-01.json", (route) =>
        route.fulfill({
            json: {
                name: "Abgrund",
                width: 20,
                height: 12,
                spawn: [3, 8],
                areas: [{ type: "solid", x: 0, y: 8, width: 5, height: 4 }],
                objects: [{ type: "goal", x: 18, y: 7, targetLevel: "level-02.json" }],
            },
        }),
    );
    await openTitle(page);
    await page.keyboard.press("Enter");
    const start = await snapshot(page);
    await page.keyboard.press("Space");
    await expect.poll(async () => (await snapshot(page)).coins).toBeLessThan(GAMEPLAY.startingCoins);
    await page.keyboard.down("d");
    await expect.poll(async () => (await snapshot(page)).state).toBe("gameOver");
    await page.keyboard.up("d");
    await page.keyboard.press("r");
    expect(await snapshot(page)).toEqual(start);
    expect(start).toMatchObject({ state: "playing", shots: 0, coins: GAMEPLAY.startingCoins, ground: true });
    expect(await page.pageErrors()).toEqual([]);
});

test("Laufen, Schlittern, Ducken und Aufstehen über die Tastatur", async ({ page }) => {
    await page.clock.install();
    await openTitle(page);
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    const movement = () =>
        page.evaluate(async () => {
            const { hero } = (await import("/gameRuntime.js")).game;
            return { speed: hero.vel[0], height: hero.size[1], ground: hero.isGrounded, pose: hero.animation.state };
        });
    await page.keyboard.down("d");
    await page.clock.fastForward(200);
    await page.clock.fastForward(100);
    const running = await movement();
    expect(running.speed).toBeGreaterThan(0);
    await page.keyboard.down("s");
    await page.clock.fastForward(50);
    const sliding = await movement();
    expect(sliding.speed).toBeLessThan(running.speed);
    expect(sliding.speed).toBeGreaterThan(running.speed / 2);
    expect(sliding.height).toBe(Math.round(running.height * 0.6));
    expect(sliding.pose).toBe("crouch");
    await page.keyboard.press("w");
    await page.clock.fastForward(200);
    await page.clock.fastForward(200);
    expect(await movement()).toMatchObject({ ground: true, speed: running.speed / 2 });
    await page.keyboard.up("s");
    await page.clock.fastForward(50);
    expect((await movement()).height).toBe(running.height);
    await page.keyboard.press("w");
    await page.clock.fastForward(50);
    expect((await movement()).ground).toBe(false);
    expect(await page.pageErrors()).toEqual([]);
});
