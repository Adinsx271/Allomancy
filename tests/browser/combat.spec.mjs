import { test, expect } from "@playwright/test";

async function start(page) {
    await page.clock.install();
    await page.goto("/?test=combat");
    await expect
        .poll(() => page.evaluate(async () => (await import("/src/core/GameState.js")).game?.state))
        .toBe("title");
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
}
async function target(page) {
    return page.evaluate(async () => {
        const { game } = await import("/src/core/GameState.js");
        const { trainingTargets } = await import("/src/world/LevelAccess.js");
        const { health, flash, lastDamage, x } = trainingTargets(game.currentLevel)[0];
        return { health, flash, lastDamage, x, coins: game.coinInventory };
    });
}
async function advance(page, n) {
    for (let i = 0; i < n; i++) await page.clock.fastForward(100);
}
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));
test("Training: Zwei Schläge besiegen das Ziel, R setzt es zurück", async ({ page }) => {
    await start(page);
    const initial = await target(page);
    expect(initial.health).toBe(4);
    await page.keyboard.press("f");
    await advance(page, 2);
    const hit = await target(page);
    expect(hit.health).toBe(2);
    expect(hit.flash).toBeGreaterThan(0);
    expect(hit.x).toBeGreaterThan(initial.x);
    await advance(page, 4);
    await page.keyboard.press("f");
    await advance(page, 4);
    expect((await target(page)).health).toBe(0);
    await page.keyboard.press("r");
    expect(await target(page)).toEqual(initial);
});

test("Training: Vier normale Würfe besiegen das Ziel mit je einem Trefferpunkt", async ({ page }) => {
    await start(page);
    for (let n = 1; n <= 4; n++) {
        await page.keyboard.press("Space");
        await advance(page, 5);
        expect(await target(page)).toMatchObject({ health: 4 - n, coins: 5 - n, lastDamage: 1 });
    }
});

test("Training: Ein aktiv gestoßener Wurf besiegt das Ziel", async ({ page }) => {
    await start(page);
    const box = await page.locator("#main_screen").boundingBox();
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.73);
    await page.mouse.down();
    await page.keyboard.press("Space");
    await advance(page, 2);
    await page.mouse.up();
    expect(await target(page)).toMatchObject({ health: 0, coins: 4, lastDamage: 4 });
});
