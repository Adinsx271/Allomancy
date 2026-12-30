import { test, expect } from "@playwright/test";
test("Standard-Pad, Flanken, Zielen und Trennung", async ({ page }) => {
    await page.addInitScript(() => {
        globalThis.pad = {
            index: 0,
            mapping: "standard",
            connected: true,
            buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
            axes: [0, 0, 0, 0],
        };
        Object.defineProperty(globalThis.navigator, "getGamepads", { value: () => [globalThis.pad] });
    });
    await page.goto("/");
    await expect(page.locator("#options")).toBeVisible();
    const frame = () =>
        page.evaluate(
            () =>
                new Promise((done) =>
                    globalThis.requestAnimationFrame(() => globalThis.requestAnimationFrame(() => done(true))),
                ),
        );
    const change = async (keys, axes = [0, 0, 0, 0]) => {
        await page.evaluate(
            ({ keys, axes }) => {
                globalThis.pad.buttons.forEach((b, i) => (b.pressed = keys.includes(i)));
                globalThis.pad.axes = axes;
            },
            { keys, axes },
        );
        await frame();
    };
    const read = () =>
        page.evaluate(async () => {
            const { game: g } = await import("/src/core/GameState.js");
            return [
                g.state,
                g.input.abilityModes.multi,
                g.input.padDirection,
                g.hero.inputFlags.pushMetal,
                g.coinInventory,
            ];
        });
    await frame();
    for (const key of [13, 13, 0]) {
        await change([key]);
        await change([]);
    }
    await expect(page.locator('[data-action="level-2"]')).toBeDisabled();
    await change([1]);
    await change([]);
    await change([9]);
    await change([]);
    await change([13, 5, 3], [1, 0, 1, 0]);
    await frame();
    expect(await read()).toEqual(["playing", true, 1, true, 4]);
    await change([], [0.1, 0, 0.1, 0]);
    expect(await read()).toEqual(["playing", true, 0, false, 4]);
    await change([4], [1, 0, -1, 0]);
    await page.evaluate(() => (globalThis.pad.connected = false));
    await frame();
    expect(
        await page.evaluate(async () => {
            const { game: g } = await import("/src/core/GameState.js");
            return [g.input.padDirection, g.input.pointerDown, g.input.padAim];
        }),
    ).toEqual([0, false, null]);
    await page.keyboard.press("Escape");
    expect((await read())[0]).toBe("paused");
    expect(await page.pageErrors()).toEqual([]);
});
test("Funken und Effektstummschaltung", async ({ page }) => {
    await page.clock.install();
    await page.addInitScript(() => {
        globalThis.bursts = 0;
        const start = globalThis.AudioBufferSourceNode.prototype.start;
        globalThis.AudioBufferSourceNode.prototype.start = function (...args) {
            globalThis.bursts++;
            return start.apply(this, args);
        };
    });
    await page.goto("/");
    await expect(page.locator("#options")).toBeVisible();
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    const count = () =>
        page.evaluate(async () => (await import("/src/core/GameState.js")).game.feedback.particles.length);
    expect(await count()).toBeGreaterThan(0);
    expect(await page.evaluate(() => globalThis.bursts)).toBeGreaterThan(0);
    await page.clock.resume();
    await page.keyboard.press("F2");
    await page.locator("#sparks").uncheck();
    await page.locator("#effects").press("Home");
    await page.getByText("Übernehmen").click();
    await page.reload();
    await expect(page.locator("#options")).toBeVisible();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    expect(await count()).toBe(0);
    expect(await page.evaluate(() => globalThis.bursts)).toBe(0);
    expect(await page.pageErrors()).toEqual([]);
});
