import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

test("Große Karte: Schalter, Tür, Checkpoint und Tod über Abschnittsgrenzen hinweg", async ({ page }) => {
    const trial = JSON.parse(readFileSync("levels/test/checkpoints/trial.json", "utf8"));
    // Boden auf Zeile 32, Schalter links und Tür rechts von Spalte 32.
    trial.width = 1000000;
    trial.height = 1000000;
    for (const item of [...trial.areas, ...trial.objects]) {
        item.x += 26;
        item.y += 20;
    }
    trial.spawn = [28.5, 32];
    await page.route("**/levels/test/checkpoints/trial.json", (route) => route.fulfill({ json: trial }));
    await page.clock.install();
    await page.goto("/?test=checkpoints");
    await expect
        .poll(() => page.evaluate(async () => (await import("/src/core/GameState.js")).game?.state))
        .toBe("title");
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    await page.keyboard.down("d");
    let passed = false,
        restored;
    for (let i = 0; i < 60; i++) {
        await page.clock.fastForward(80);
        const state = await page.evaluate(async () => {
            const { game: g } = await import("/src/core/GameState.js");
            const { isSolidTile } = await import("/src/world/LevelAccess.js");
            return {
                flag: g.checkpoint?.id,
                x: g.hero.globalPos[0] / 32,
                hp: g.hero.health,
                blocked: isSolidTile(g.currentLevel, 33, 31),
            };
        });
        if (state.flag === "flag" && state.x > 38) passed = true;
        if (passed && state.x < 37) {
            restored = state;
            break;
        }
    }
    await page.keyboard.up("d");
    expect(restored).toMatchObject({ flag: "flag", blocked: false });
    expect(restored.hp).toBeGreaterThanOrEqual(80);
    expect(restored.hp).toBeLessThan(90);
    expect(await page.pageErrors()).toEqual([]);
});
