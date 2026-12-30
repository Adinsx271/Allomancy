import { test, expect } from "@playwright/test";
test("Canvas bleibt bei Hochformat und niedrigen Fenstern proportional und mittig", async ({ page }) => {
    await page.goto("/#play");
    const canvas = page.locator("#main_screen");
    for (const [width, height] of [
        [390, 844],
        [844, 390],
        [1440, 900],
        [720, 280],
    ]) {
        await page.setViewportSize({ width, height });
        const box = await canvas.boundingBox();
        expect(Math.abs(box.width - box.height * 1.7)).toBeLessThan(1);
        expect(Math.abs(box.x * 2 + box.width - width)).toBeLessThan(1);
        expect(Math.abs(box.y * 2 + box.height - height)).toBeLessThan(1);
        expect(box.height).toBeLessThanOrEqual(height);
        expect(box.width).toBeLessThanOrEqual(width);
    }
    expect(await page.pageErrors()).toEqual([]);
});
