import { test, expect } from "@playwright/test";

test("Neue Karte mit Wache, Schalter, Tür und Checkpoint startet ohne Export", async ({ page }) => {
    await page.goto("/level-editor/");
    await expect(page.locator("#level-name")).toHaveValue("Testlevel");
    await page.locator("#new-level").click();
    await page.locator("#new-name").fill("Torprobe");
    await page.locator("#new-width").fill("26");
    await page.locator("#new-height").fill("19");
    await page.locator("#confirm-new").click();
    const canvas = page.locator("#editor-canvas");
    const box = await canvas.boundingBox();
    const size = Math.max(8, Math.min(64, (box.width - 100) / 26, (box.height - 100) / 19));
    for (const [type, x, y] of [
        ["door", 11, 11],
        ["switch", 6, 10],
        ["checkpoint", 6, 11],
        ["guard", 20, 11],
        ["goal", 24, 11],
    ]) {
        await page.locator('button[data-tile="' + type + '"]').click();
        await canvas.click({ position: { x: box.width / 2 + (x - 12.5) * size, y: box.height / 2 + (y - 9) * size } });
    }
    const link = page.locator("#object-list").getByLabel("Zieltür-ID");
    await link.fill("door-1");
    await link.press("Tab");
    await page.locator("#playtest").click();
    const screen = page.frameLocator("#playtest-dialog iframe").locator("#main_screen");
    await expect
        .poll(() =>
            screen.evaluate(async () => {
                const { game } = await import("/src/core/GameState.js");
                if (!game?.checkpoint) return null;
                const { getLevelMetadata } = await import("/src/world/LevelAccess.js");
                const m = getLevelMetadata(game.currentLevel);
                return [
                    m.name,
                    m.guards.length,
                    m.doors.get("door-1")?.open,
                    m.switches[0].active,
                    m.checkpoints[0].active,
                    game.state,
                ];
            }),
        )
        .toEqual(["Torprobe", 1, true, true, true, "playing"]);
    await page.getByRole("button", { name: "Zurück zum Editor" }).click();
    await expect(link).toHaveValue("door-1");
    expect(await page.pageErrors()).toEqual([]);
});
