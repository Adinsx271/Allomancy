import { test, expect } from "@playwright/test";
import { title } from "./title.mjs";
const locks = (page) =>
    page.evaluate(async () =>
        (await globalThis.navigator.locks.query()).held
            .filter((lock) => lock.name === "allomancy.tutorial")
            .map((lock) => lock.mode),
    );
test("Zweiter Tab kann weder speichern noch löschen und übernimmt nach Neuladen", async ({ page, context }) => {
    const open = async (p) => {
        await p.goto("/?campaign=tutorial");
        await title(p);
    };
    const read = (p) => p.evaluate(() => globalThis.localStorage.getItem("allomancy.tutorial"));
    await open(page);
    await page.keyboard.press("Enter");
    await page.keyboard.down("d");
    await expect.poll(() => read(page)).toBeTruthy();
    await page.keyboard.up("d");
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-action="save"]')).toBeEnabled();
    const second = await context.newPage();
    await open(second);
    expect(await locks(second)).toEqual(["exclusive"]);
    const previous = await read(page);
    await page.locator('[data-action="save"]').click();
    const saved = await read(page);
    expect(saved).not.toBe(previous);
    expect(JSON.parse(JSON.parse(saved).data).kind).toBe("manual");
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
    await second.keyboard.press("Enter");
    await second.keyboard.press("Escape");
    await expect(second.locator('[data-action="save"]')).toBeDisabled();
    await expect(second.locator('[data-action="save-exit"]')).toBeDisabled();
    const attempt = () =>
        second.evaluate(async () => {
            const { game } = await import("/src/core/GameState.js");
            return [!!game.progress.save("manual"), !!game.progress.save("entry"), game.progress.clear()];
        });
    expect(await attempt()).toEqual([false, false, false]);
    expect(await read(second)).toBe(saved);
    await page.close();
    await expect.poll(() => locks(second)).toEqual([]);
    expect(await attempt()).toEqual([false, false, false]);
    expect(await read(second)).toBe(saved);
    await second.reload();
    await title(second);
    expect(await locks(second)).toEqual(["exclusive"]);
    await expect(second.locator('[data-action="delete"]')).toBeEnabled();
    expect(await read(second)).toBe(saved);
    second.once("dialog", (d) => d.accept());
    await second.keyboard.press("Delete");
    expect(await read(second)).toBeNull();
});
for (const failure of ["missing", "denied", "quota", "blocked"]) {
    test("Spielstand bleibt geschützt bei " + failure, async ({ page }) => {
        const slot = "allomancy.tutorial";
        const read = () => page.evaluate((k) => globalThis.localStorage.getItem(k), slot);
        await page.goto("/?campaign=tutorial");
        await title(page);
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
        await title(page);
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
