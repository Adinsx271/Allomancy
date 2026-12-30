import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { parseDefinition, serializeLevel } from "../../level-editor/model/editor-model.js";

test.afterEach(async ({ page }) => {
    expect(await page.pageErrors()).toEqual([]);
});

test("Titel, Start, Pause, Fortsetzen und Neustart", async ({ page }) => {
    await page.goto("/");
    const state = () => page.evaluate(async () => (await import("/src/core/GameState.js")).game?.state);
    await expect.poll(state).toBe("title");
    await page.keyboard.press("Enter");
    await expect.poll(state).toBe("playing");
    await page.keyboard.press("Escape");
    await expect.poll(state).toBe("paused");
    await page.keyboard.press("Escape");
    await expect.poll(state).toBe("playing");
    const hero = await page.evaluateHandle(async () => (await import("/src/core/GameState.js")).game.hero);
    await page.keyboard.press("r");
    expect(
        await hero.evaluate(async (previous) => previous !== (await import("/src/core/GameState.js")).game.hero),
    ).toBe(true);
    await expect.poll(state).toBe("playing");
});

test("Editor importiert und exportiert Testlevel und Demo", async ({ page }) => {
    await page.goto("/level-editor/");
    for (const name of ["test/combat/training.json", "test/objects/objects.json", "level-02.json", "level-01.json"]) {
        const path = "levels/" + name;
        const original = JSON.parse(readFileSync(path, "utf8"));
        const chooser = page.waitForEvent("filechooser");
        await page.locator("#import-level").click();
        await (await chooser).setFiles(path);
        await expect(page.locator("#level-name")).toHaveValue(original.name);
        const pending = page.waitForEvent("download");
        await page.locator("#export-level").click();
        const download = await pending;
        expect(download.suggestedFilename()).toBe(name.split("/").pop());
        const exported = JSON.parse(readFileSync(await download.path(), "utf8"));
        expect(exported).toEqual(serializeLevel(parseDefinition(original, name)));
    }
});

test("Editor verhindert ungültige Größen und lässt blockierte Spawnpunkte korrigieren", async ({ page }) => {
    await page.goto("/level-editor/");
    await expect(page.locator("#level-name")).toHaveValue("Testlevel");
    await page.locator("#new-level").click();
    await page.locator("#new-width").fill("0");
    await page.locator("#confirm-new").click();
    await expect(page.locator("#new-dialog")).toBeVisible();
    await page.locator("#new-dialog button[value=cancel]").click();
    await expect(page.locator("#level-name")).toHaveValue("Testlevel");
    await page.locator("#level-width").fill("");
    await page.locator("#resize-level").click();
    await expect(page.locator("#toast")).toHaveText("Ungültige Levelgröße");
    await page.locator("#spawn-y").fill("18");
    await page.locator("#apply-spawn").click();
    await expect(page.locator("#validation-list")).toContainText("Spawnpunkt");
    await page.locator("#export-level").click();
    await expect(page.locator("#toast")).toContainText("Spawnpunkt");
    await page.locator("#spawn-y").fill("17");
    await page.locator("#apply-spawn").click();
    await expect(page.locator("#validation-list")).not.toContainText("Spawnpunkt");
    const pending = page.waitForEvent("download");
    await page.locator("#export-level").click();
    const exported = JSON.parse(readFileSync(await (await pending).path(), "utf8"));
    expect(exported.width).toBe(70);
    expect(exported.spawn).toEqual([6.5, 17]);
});

test("Editor erstellt große Level und verkleinert sie unter die früheren Mindestmaße", async ({ page }) => {
    await page.goto("/level-editor/");
    await expect(page.locator("#level-name")).toHaveValue("Testlevel");
    await page.locator("#new-level").click();
    await page.locator("#new-width").fill("301");
    await page.locator("#new-height").fill("121");
    await page.locator("#confirm-new").click();
    await expect(page.locator("#level-width")).toHaveValue("301");
    await expect(page.locator("#level-height")).toHaveValue("121");
    await page.locator("#level-width").fill("5");
    await page.locator("#level-height").fill("4");
    await page.locator("#resize-level").click();
    await expect(page.locator("#spawn-y")).toHaveValue("4");
    await expect(page.locator("#spawn-x")).toHaveValue("4.5");
});

test("Audio beginnt bei einer Spielaktion und folgt Pause und Fortsetzen", async ({ page }) => {
    await page.goto("/");
    await expect
        .poll(() => page.evaluate(async () => (await import("/src/core/GameState.js")).game?.state))
        .toBe("title");
    const audio = page.locator("#theAudio");
    await page.keyboard.press("Enter");
    await expect(audio).toHaveJSProperty("paused", true);
    await page.keyboard.press("d");
    await expect.poll(() => audio.evaluate((element) => element.currentTime)).toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    await expect(audio).toHaveJSProperty("paused", true);
    await page.keyboard.press("Escape");
    await expect(audio).toHaveJSProperty("paused", false);
});

for (const [type, expected] of [
    ["vial", 2],
    ["training", 1],
]) {
    test(`Editor platziert und exportiert Objekte vom Typ ${type}`, async ({ page }) => {
        await page.goto("/level-editor/");
        const chooser = page.waitForEvent("filechooser");
        await page.locator("#import-level").click();
        await (await chooser).setFiles("levels/test/objects/objects.json");
        await expect(page.locator("#level-name")).toHaveValue("Objektprüfung");
        await page.locator(`[data-tile="${type}"]`).click();
        await page.locator("#editor-canvas").click();
        const pending = page.waitForEvent("download");
        await page.locator("#export-level").click();
        const level = JSON.parse(readFileSync(await (await pending).path(), "utf8"));
        const placed = level.objects.filter((object) => object.type === type);
        expect(placed).toHaveLength(expected);
        expect(serializeLevel(parseDefinition(level, "objects.json")).objects).toEqual(level.objects);
    });
}
