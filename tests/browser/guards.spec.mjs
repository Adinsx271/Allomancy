import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { parseDefinition, serializeLevel } from "../../level-editor/model/editor-model.js";

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));
async function start(page) {
    await page.clock.install();
    await page.goto("/?test=guards");
    await expect
        .poll(() => page.evaluate(async () => (await import("/src/core/GameState.js")).game?.state))
        .toBe("title");
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
}
async function snapshot(page) {
    return page.evaluate(async () => {
        const { game } = await import("/src/core/GameState.js");
        const { levelGuards } = await import("/src/world/LevelAccess.js");
        const [g] = levelGuards(game.currentLevel);
        return {
            x: g.x,
            phase: g.state,
            hp: g.health,
            player: game.hero.health,
            px: game.hero.globalPos[0],
            state: game.state,
        };
    });
}
async function until(page, condition) {
    for (let i = 0; i < 60; i++) {
        const current = await snapshot(page);
        if (condition(current)) return current;
        await page.clock.fastForward(100);
    }
    throw Error(JSON.stringify(await snapshot(page)));
}
test("Wachposten: Patrouille, Erkennung, Warnung, Pause, Angriff, Rückstoß und Neustart", async ({ page }) => {
    await start(page);
    const initial = await snapshot(page);
    expect(initial.phase).toBe("patrol");
    const chase = await until(page, (s) => s.phase === "chase");
    expect(chase.x).toBeLessThan(initial.x);
    const windup = await until(page, (s) => s.phase === "windup");
    expect(windup.player).toBe(100);
    await page.keyboard.press("Escape");
    await page.clock.fastForward(800);
    expect(await snapshot(page)).toEqual({ ...windup, state: "paused" });
    await page.keyboard.press("Escape");
    await until(page, (s) => s.phase === "recovery");
    await page.clock.fastForward(100);
    const hit = await snapshot(page);
    expect(hit.player).toBeLessThan(86);
    expect(hit.px).toBeLessThan(initial.px);
    await page.keyboard.press("r");
    expect(await snapshot(page)).toEqual(initial);
});
test("Wachposten: Weißblech und zwei angekündigte Nahkampfkonter, danach zum Ausgang", async ({ page }) => {
    await start(page);
    await page.keyboard.press("1");
    for (const hp of [3, 0]) {
        await until(page, (s) => s.phase === "windup");
        await page.keyboard.press("f");
        await page.clock.fastForward(200);
        expect((await snapshot(page)).hp).toBe(hp);
        if (hp > 0) await until(page, (s) => s.phase === "recovery");
    }
    expect((await snapshot(page)).phase).toBe("dead");
    await page.keyboard.down("d");
    await until(page, (s) => s.state === "complete");
    await page.keyboard.up("d");
});
test("Editor platziert eine Wache und exportiert geänderte Wachenwerte", async ({ page }) => {
    await page.goto("/level-editor/");
    const chooser = page.waitForEvent("filechooser");
    await page.locator("#import-level").click();
    await (await chooser).setFiles("levels/test/guards/watch.json");
    await expect(page.locator("#level-name")).toHaveValue("Wachposten");
    await page.locator('[data-tile="guard"]').click();
    await page.keyboard.press("f");
    const canvas = page.locator("#editor-canvas");
    const box = await canvas.boundingBox();
    const tile = Math.max(8, Math.min(64, (box.width - 100) / 26, (box.height - 100) / 15));
    await canvas.click({ position: { x: box.width / 2 - 0.5 * tile, y: box.height / 2 + 4 * tile } });
    const controls = page.locator("#object-list details");
    await expect(controls).toHaveCount(2);
    await controls.first().locator("summary").click();
    const hp = controls.first().getByLabel("Lebenspunkte");
    await hp.fill("8");
    await hp.press("Tab");
    const pending = page.waitForEvent("download");
    await page.locator("#export-level").click();
    const exported = JSON.parse(readFileSync(await (await pending).path(), "utf8"));
    const guards = exported.objects.filter((o) => o.type === "guard");
    expect(guards.map((g) => g.health)).toEqual([8, 6]);
    expect(serializeLevel(parseDefinition(exported, "watch.json")).objects).toEqual(exported.objects);
});

test("Wachposten: Zwei Stahlstöße beschleunigen Münzen gegen die Wache", async ({ page }) => {
    await start(page);
    await until(page, (s) => s.phase === "chase");
    const box = await page.locator("#main_screen").boundingBox();
    await page.mouse.move(box.x + box.width * 0.78, box.y + box.height * 0.73);
    await page.mouse.down();
    await page.keyboard.press("Space");
    const hit = await until(page, (s) => s.hp < 6);
    expect(hit.hp).toBeGreaterThan(0);
    await page.mouse.up();
    await page.clock.fastForward(200);
    await page.clock.fastForward(200);
    await page.mouse.down();
    await page.keyboard.press("Space");
    await until(page, (s) => s.phase === "dead");
    await page.mouse.up();
    expect((await snapshot(page)).hp).toBe(0);
});

test("Metallwachen: X erreicht beide Profile, Stahl löst die Waffe, R setzt zurück", async ({ page }) => {
    await page.clock.install();
    await page.goto("/?test=gear");
    await expect
        .poll(() => page.evaluate(async () => (await import("/src/core/GameState.js")).game?.state))
        .toBe("title");
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    const status = () =>
        page.evaluate(async () => {
            const { game } = await import("/src/core/GameState.js");
            const [a, b] = (await import("/src/world/LevelAccess.js")).levelGuards(game.currentLevel);
            return [game.activeMetalIndices.size, a.metalVelocity, b.weapon.held, game.hero.burn.steel];
        });
    const initial = await status();
    await page.keyboard.press("x");
    const box = await page.locator("#main_screen").boundingBox();
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.74);
    await page.mouse.down();
    await page.clock.fastForward(100);
    const both = await status();
    expect(both[0]).toBe(2);
    expect(both[1]).toBeGreaterThan(0);
    expect(both[3]).toBeLessThan(initial[3]);
    await page.mouse.up();
    await page.keyboard.down("d");
    for (let i = 0; i < 9; i++) await page.clock.fastForward(100);
    await page.keyboard.up("d");
    await page.mouse.down();
    await page.clock.fastForward(100);
    expect((await status())[2]).toBe(false);
    await page.mouse.up();
    await page.keyboard.press("r");
    expect(await status()).toEqual(initial);
});
test("Editor kombiniert beide Ausrüstungen auf derselben Wache", async ({ page }) => {
    await page.goto("/level-editor/");
    const chooser = page.waitForEvent("filechooser");
    await page.locator("#import-level").click();
    await (await chooser).setFiles("levels/test/gear/watch.json");
    await expect(page.locator("#level-name")).toHaveValue("Metallwachen");
    const panel = page.locator("#object-list details").first();
    await panel.locator("summary").click();
    await expect(panel.getByLabel("Metallrüstung")).toBeChecked();
    await panel.getByLabel("Metallwaffe").check();
    const pending = page.waitForEvent("download");
    await page.locator("#export-level").click();
    const file = JSON.parse(readFileSync(await (await pending).path(), "utf8"));
    expect(file.objects[0]).toMatchObject({ type: "guard", armorMetal: 1.5, weaponMetal: 0.5 });
    expect(serializeLevel(parseDefinition(file)).objects).toEqual(file.objects);
});

test("Metallwachen: Eisen hebt die Rüstung im Sprung an, Loslassen führt zur Landung", async ({ page }) => {
    await page.clock.install();
    await page.goto("/?test=gear");
    await expect
        .poll(() => page.evaluate(async () => (await import("/src/core/GameState.js")).game?.state))
        .toBe("title");
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    await until(page, (s) => s.phase === "windup");
    const box = await page.locator("#main_screen").boundingBox();
    const position = () =>
        page.evaluate(async () => {
            const { game } = await import("/src/core/GameState.js");
            const [g] = (await import("/src/world/LevelAccess.js")).levelGuards(game.currentLevel);
            return {
                x: (g.x - game.camera.x) / game.canvas.width,
                y: (g.y - game.camera.y) / game.canvas.height,
                height: g.feet - g.globalPos[1],
            };
        });
    await page.keyboard.down("w");
    for (let i = 0; i < 3; i++) await page.clock.fastForward(100);
    const p = await position();
    await page.mouse.move(box.x + p.x * box.width, box.y + p.y * box.height);
    await page.mouse.down({ button: "right" });
    await page.clock.fastForward(100);
    expect((await position()).height).toBeGreaterThan(0);
    await page.mouse.up({ button: "right" });
    await page.keyboard.up("w");
    for (let i = 0; i < 6; i++) await page.clock.fastForward(100);
    expect((await position()).height).toBe(0);
});
