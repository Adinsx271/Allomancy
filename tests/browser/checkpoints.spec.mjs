import { test, expect } from "@playwright/test";
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));
test("Checkpointprobe: Kontakt, Tod durch Gefahr, Wiederherstellung und Neustart", async ({ page }) => {
    await page.clock.install();
    await page.goto("/?test=checkpoints");
    await expect
        .poll(() => page.evaluate(async () => (await import("/src/core/GameState.js")).game?.state))
        .toBe("title");
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    const read = () =>
        page.evaluate(async () => {
            const { game: g } = await import("/src/core/GameState.js");
            const m = (await import("/src/world/LevelAccess.js")).getLevelMetadata(g.currentLevel);
            return {
                x: g.hero.globalPos[0],
                flag: g.checkpoint?.id ?? null,
                hp: g.hero.health,
                coins: g.coinInventory,
                gate: m.doors.get("gate").open,
                state: g.state,
            };
        });
    const start = await read();
    await page.keyboard.down("d");
    let before = false,
        restored;
    for (let i = 0; i < 55; i++) {
        await page.clock.fastForward(100);
        const s = await read();
        if (s.flag && !before) {
            before = true;
            expect(s.gate).toBe(true);
            expect(s.hp).toBeLessThan(90);
            await page.keyboard.press("Space");
        }
        if (before && s.x > 400) restored = false;
        if (restored === false && s.x < 350) {
            restored = s;
            break;
        }
    }
    await page.keyboard.up("d");
    expect(restored).toMatchObject({ state: "playing", coins: 5, flag: "flag", gate: true });
    expect(restored.hp).toBeLessThan(90);
    await page.keyboard.down("d");
    let jumped = false,
        second = false;
    for (let i = 0; i < 60; i++) {
        await page.clock.fastForward(100);
        const s = await read();
        if (!jumped && s.x >= 380) {
            await page.keyboard.press("w");
            jumped = true;
        }
        if (s.flag === "second") second = true;
        if (s.state === "complete") break;
    }
    await page.keyboard.up("d");
    expect(second).toBe(true);
    expect((await read()).state).toBe("complete");
    await page.keyboard.press("r");
    expect(await read()).toEqual(start);
});
test("Editor platziert und testet einen Checkpoint im ungespeicherten Wachposten", async ({ page }) => {
    await page.goto("/level-editor/");
    await page.locator("#file-input").setInputFiles("levels/test/guards/watch.json");
    await expect(page.locator("#level-name")).toHaveValue("Wachposten");
    await page.locator('button[data-tile="checkpoint"]').click();
    await page.keyboard.press("f");
    const canvas = page.locator("#editor-canvas");
    const box = await canvas.boundingBox();
    const tile = Math.max(8, Math.min(64, (box.width - 100) / 26, (box.height - 100) / 15));
    await canvas.click({ position: { x: box.width / 2 - 8.5 * tile, y: box.height / 2 + 4 * tile } });
    await page.locator("#playtest").click();
    const screen = page.frameLocator("#playtest-dialog iframe").locator("#main_screen");
    await expect
        .poll(() => screen.evaluate(async () => Boolean((await import("/src/core/GameState.js")).game?.checkpoint)))
        .toBe(true);
});
