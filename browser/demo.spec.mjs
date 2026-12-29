import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { parseDefinition, serializeLevel } from "../level-editor/editor-model.js";

test.afterEach(async ({ page }) => {
    expect(await page.pageErrors()).toEqual([]);
});

test("Titel, Start, Pause, Fortsetzen und Neustart", async ({ page }) => {
    await page.goto("/");
    const state = () => page.evaluate(async () => (await import("/gameRuntime.js")).game?.state);
    await expect.poll(state).toBe("title");
    await page.keyboard.press("Enter");
    await expect.poll(state).toBe("playing");
    await page.keyboard.press("Escape");
    await expect.poll(state).toBe("paused");
    await page.keyboard.press("Escape");
    await expect.poll(state).toBe("playing");
    const hero = await page.evaluateHandle(async () => (await import("/gameRuntime.js")).game.hero);
    await page.keyboard.press("r");
    expect(await hero.evaluate(async (previous) => previous !== (await import("/gameRuntime.js")).game.hero)).toBe(
        true,
    );
    await expect.poll(state).toBe("playing");
});

test("Editor importiert und exportiert beide Demolevel", async ({ page }) => {
    await page.goto("/level-editor/");
    for (const name of ["level-02.json", "level-01.json"]) {
        const path = "levels/" + name;
        const original = JSON.parse(readFileSync(path, "utf8"));
        const chooser = page.waitForEvent("filechooser");
        await page.locator("#import-level").click();
        await (await chooser).setFiles(path);
        await expect(page.locator("#level-name")).toHaveValue(original.name);
        const pending = page.waitForEvent("download");
        await page.locator("#export-level").click();
        const download = await pending;
        expect(download.suggestedFilename()).toBe(name);
        const exported = JSON.parse(readFileSync(await download.path(), "utf8"));
        expect(exported).toEqual(serializeLevel(parseDefinition(original, name)));
    }
});
