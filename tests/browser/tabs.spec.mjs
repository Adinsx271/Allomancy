import { test, expect } from "@playwright/test";
test("Zweiter Tab kann weder speichern noch löschen und übernimmt nach Neuladen", async ({ page, context }) => {
    const open = async (p) => {
        await p.goto("/?campaign=tutorial");
        await p.waitForFunction(async () => (await import("/src/core/GameState.js")).game?.state === "title");
    };
    const read = (p) => p.evaluate(() => globalThis.localStorage.getItem("allomancy.tutorial"));
    await open(page);
    await page.keyboard.press("Enter");
    await page.keyboard.down("d");
    await expect.poll(() => read(page)).toBeTruthy();
    await page.keyboard.up("d");
    const second = await context.newPage();
    await open(second);
    const saved = await read(page);
    expect(await second.evaluate(async () => (await import("/src/core/GameState.js")).game.progress.warning)).toContain(
        "nur Lesen",
    );
    const dialogs = [];
    second.once("dialog", (d) => {
        dialogs.push(d.message());
        return d.dismiss();
    });
    await second.keyboard.press("Delete");
    expect(dialogs).toEqual([]);
    expect(await read(second)).toBe(saved);
    second.removeAllListeners("dialog");
    await page.close();
    await open(second);
    second.once("dialog", (d) => d.accept());
    await second.keyboard.press("Delete");
    expect(await read(second)).toBeNull();
});
for (const failure of ["missing", "denied", "quota", "blocked"]) {
    test("Spielstand bleibt geschützt bei " + failure, async ({ page }) => {
        const slot = "allomancy.tutorial";
        const read = () => page.evaluate((k) => globalThis.localStorage.getItem(k), slot);
        await page.goto("/?campaign=tutorial");
        await expect(page.locator("#options")).toBeVisible();
        await page.keyboard.press("Enter");
        await page.keyboard.down("d");
        await expect.poll(read).toBeTruthy();
        await page.keyboard.up("d");
        const saved = await read();
        await page.addInitScript((mode) => {
            if (mode === "missing") Object.defineProperty(globalThis.navigator, "locks", { value: undefined });
            if (mode === "denied")
                Object.defineProperty(globalThis.navigator, "locks", {
                    get() {
                        throw Error();
                    },
                });
            if (mode === "quota")
                globalThis.Storage.prototype.setItem = () => {
                    throw Error();
                };
            if (mode === "blocked")
                Object.defineProperty(globalThis, "localStorage", {
                    get() {
                        throw Error();
                    },
                });
        }, failure);
        await page.reload();
        await expect(page.locator("#options")).toBeVisible();
        if (failure === "quota") {
            await page.keyboard.press("Enter");
            await page.keyboard.down("a");
            await page.waitForTimeout(600);
            await page.keyboard.up("a");
            await page.keyboard.down("d");
            await expect(page.locator("#summary")).toContainText("Speichern fehlgeschlagen");
        } else {
            await expect(page.locator("#summary")).toContainText(
                failure === "blocked" ? "ohne Autosave" : "nicht gespeichert",
            );
            await page.keyboard.press("Enter");
            await page.keyboard.press("r");
        }
        const check = await page.context().newPage();
        await check.goto("/");
        expect(await check.evaluate((k) => globalThis.localStorage.getItem(k), slot)).toBe(saved);
        expect(await page.pageErrors()).toEqual([]);
    });
}
