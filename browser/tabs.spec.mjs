import { test, expect } from "@playwright/test";
test("Zweiter Tab kann weder speichern noch löschen und übernimmt nach Neuladen", async ({ page, context }) => {
    const open = async (p) => {
        await p.goto("/?campaign=tutorial");
        await p.waitForFunction(async () => (await import("/gameRuntime.js")).game?.state === "title");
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
    expect(await second.evaluate(async () => (await import("/gameRuntime.js")).game.progress.warning)).toContain(
        "nur Lesen",
    );
    second.once("dialog", (d) => d.accept());
    await second.keyboard.press("Delete");
    expect(await read(second)).toBe(saved);
    await page.close();
    await open(second);
    second.once("dialog", (d) => d.accept());
    await second.keyboard.press("Delete");
    expect(await read(second)).toBeNull();
});
