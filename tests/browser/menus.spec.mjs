import { test, expect } from "@playwright/test";
const action = (page, name) => page.locator('[data-action="' + name + '"]');
const raw = (page) => page.evaluate(() => globalThis.localStorage.getItem("allomancy.tutorial"));
const world = (page) =>
    page.evaluate(async () => {
        const { game } = await import("/src/core/GameState.js");
        const { captureWorld } = await import("/src/persistence/WorldSnapshot.js");
        return JSON.parse(JSON.stringify(captureWorld(game)));
    });
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));
test("Manueller Stand mit Bewegung und Münze übersteht Menü und Reload, Fehler lassen den alten Stand intakt", async ({
    page,
}) => {
    await page.clock.install();
    await page.goto("/");
    await expect(action(page, "start")).toBeVisible();
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    await page.keyboard.down("d");
    await page.keyboard.press("Space");
    await page.clock.runFor(96);
    await page.keyboard.press("Escape");
    await page.keyboard.up("d");
    const before = await world(page);
    expect(before.coins).toHaveLength(1);
    expect(before.player.vel[0]).not.toBe(0);
    await action(page, "save").click();
    await expect(page.locator("#notice")).toContainText("gespeichert");
    page.once("dialog", (d) => d.dismiss());
    await action(page, "leave").click();
    await action(page, "save-exit").click();
    await expect(action(page, "start")).toContainText("Fortsetzen");
    const saved = await raw(page);
    await page.reload();
    await action(page, "start").click();
    expect(await world(page)).toEqual(before);
    await page.clock.runFor(96);
    await page.locator("#pause").click();
    await page.evaluate(() => {
        globalThis.Storage.prototype.setItem = () => {
            throw Error("quota");
        };
    });
    await action(page, "save-exit").click();
    await expect(page.locator("#notice")).toContainText("fehlgeschlagen");
    expect(await raw(page)).toBe(saved);
});
test("Level gesperrt, freie Lektion und Wiederholung schützen die Kampagne", async ({ page }) => {
    await page.goto("/");
    await action(page, "levels").click();
    await expect(action(page, "level-2")).toBeDisabled();
    await action(page, "level-1").click();
    await page.keyboard.press("Escape");
    await action(page, "save-exit").click();
    const saved = await raw(page);
    expect(saved).toBeTruthy();
    await action(page, "levels").click();
    await action(page, "level-1").click();
    await page.keyboard.press("Escape");
    await expect(action(page, "save")).toHaveCount(0);
    page.once("dialog", (d) => d.accept());
    await action(page, "leave").click();
    await action(page, "lessons").click();
    await expect(page.locator('[data-action^="level-"]:enabled')).toHaveCount(10);
    await action(page, "level-10").click();
    await expect(page.locator("#pause")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(action(page, "save")).toHaveCount(0);
    expect(await raw(page)).toBe(saved);
});
test.describe("HiDPI", () => {
    test.use({ deviceScaleFactor: 2 });
    test("HUD außerhalb des Bilds und Zielkoordinaten nach Resize", async ({ page }) => {
        await page.goto("/#play");
        await expect(page.locator("#pause")).toBeVisible();
        for (const [width, height] of [
            [1440, 900],
            [390, 844],
            [720, 280],
        ]) {
            await page.setViewportSize({ width, height });
            const box = await page.locator("canvas").boundingBox();
            const top = await page.locator("#meters").boundingBox();
            const bottom = await page.locator("#info").boundingBox();
            expect(top.y + top.height).toBeLessThanOrEqual(box.y + 1);
            expect(bottom.y).toBeGreaterThanOrEqual(box.y + box.height - 1);
            await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.25);
            const [x, y] = await page.evaluate(
                async () => (await import("/src/core/GameState.js")).game.input.pointerCanvasPosition,
            );
            expect(Math.abs(x - 612)).toBeLessThan(3);
            expect(Math.abs(y - 120)).toBeLessThan(3);
        }
    });
});
