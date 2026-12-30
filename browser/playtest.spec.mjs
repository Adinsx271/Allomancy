import { Buffer } from "node:buffer";
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

test("Editor spielt den geänderten Entwurf mit Wache, Schalter und Tür zweimal isoliert", async ({ page }) => {
    await page.goto("/level-editor/");
    const level = JSON.parse(readFileSync("levels/test/objects.json", "utf8"));
    level.objects.push({ type: "guard", x: 18, y: 11, armorMetal: 1 });
    await page.locator("#file-input").setInputFiles({
        name: "probe.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(level)),
    });
    const name = page.locator("#level-name");
    await expect(name).toHaveValue("Objektprüfung");
    await name.fill("Mein Test");
    await name.press("Tab");
    for (let i = 0; i < 2; i++) {
        await page.locator("#playtest").click();
        const canvas = page.frameLocator("#playtest-dialog iframe").locator("#main_screen");
        await expect(canvas).toBeVisible();
        const state = () =>
            canvas.evaluate(async () => {
                const { game } = await import("/gameRuntime.js");
                if (!game) return null;
                const { getLevelMetadata } = await import("/levelAccess.js");
                const m = getLevelMetadata(game.currentLevel);
                return [
                    game.state,
                    m.name,
                    m.guards.length,
                    m.switches.length,
                    m.doors.get("gate").open,
                    game.coinInventory,
                ];
            });
        await expect.poll(state).toEqual(["playing", "Mein Test", 1, 1, false, 5]);
        await page.keyboard.press("Space");
        await expect.poll(async () => (await state())[5]).toBe(4);
        await page.keyboard.press("Escape");
        await expect.poll(async () => (await state())[0]).toBe("paused");
        await page.getByRole("button", { name: "Zurück zum Editor" }).click();
        await expect(page.locator("#playtest-dialog iframe")).toHaveCount(0);
        await expect(name).toHaveValue("Mein Test");
    }
    expect(await page.pageErrors()).toEqual([]);
});
