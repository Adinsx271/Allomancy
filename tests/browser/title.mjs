import { expect } from "@playwright/test";

// load kann vor dem Manifest und der Web-Lock-Abfrage enden. Auch bei angehaltener
// Spieluhr soll Playwright auf das tatsächlich bedienbare Menü warten.
export async function title(page) {
    const start = page.locator('body[data-state="title"] [data-action="start"]');
    await expect(start).toBeVisible({ timeout: 10000 });
    await expect(start).toBeEnabled();
}
