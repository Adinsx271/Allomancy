import { expect, test } from "@playwright/test";
const title = async (page) => {
    await page.waitForFunction(async () => (await import("/src/core/GameState.js")).game?.state === "title", null, {
        polling: 50,
        timeout: 3000,
    });
};
const read = (page) =>
    page.evaluate(async () => {
        const { game: g } = await import("/src/core/GameState.js");
        return {
            n: g.levelIndex + 1,
            x: g.hero.globalPos[0] / 32,
            y: g.hero.globalPos[1] / 32,
            state: g.state,
            flag: g.checkpoint?.id,
            save: g.progress.record?.kind,
            error: g.progress.warning,
            coins: g.coinInventory,
            iron: g.hero.burn.iron,
            steel: g.hero.metalArts.steelReserve,
        };
    });
test("Zehn Lektionen linear mit Eingaben, Autosaves und Fortsetzen", async ({ page }) => {
    test.setTimeout(90000);
    await page.clock.install();
    await page.goto("/");
    await title(page);
    const key = (k) => page.keyboard.press(k);
    await key("t");
    await page.waitForURL("**/?campaign=tutorial");
    await title(page);
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await key("Enter");
    const tick = (ms) => page.clock.fastForward(ms);
    const run = () => page.keyboard.down("d");
    const until = async (n, x = 0) => {
        let s;
        for (let i = 0; i < 70; i++) {
            s = await read(page);
            if (s.error || s.n > n) break;
            if (s.n === n && s.x >= x) return s;
            await tick(80);
        }
        throw Error(JSON.stringify({ n, x, s }));
    };
    const resume = async () => {
        await page.keyboard.up("d");
        await page.reload();
        await expect
            .poll(() => page.evaluate(async () => (await import("/src/core/GameState.js")).game?.state))
            .toBe("title");
        await key("Enter");
        return read(page);
    };
    await run();
    await until(1, 5);
    expect(await resume()).toMatchObject({ flag: "checkpoint4", save: "checkpoint" });
    await run();
    await page.keyboard.down("s");
    await until(1, 13);
    await page.keyboard.up("s");
    await until(1, 15);
    await key("w");
    await until(2);
    expect(await resume()).toMatchObject({ n: 2, save: "entry" });
    await run();
    await until(2, 10);
    const box = await page.locator("#main_screen").boundingBox();
    await page.mouse.move(box.x + (box.width * 432) / 816, box.y + (box.height * 208) / 480);
    await page.mouse.down({ button: "right" });
    await tick(160);
    await page.mouse.up({ button: "right" });
    expect((await read(page)).iron).toBeLessThan(100);
    await until(2, 13);
    await key("w");
    await until(3, 6);
    await page.mouse.move(box.x + 20, box.y + box.height * 0.7);
    await key("Space");
    expect((await until(4, 8)).coins).toBe(4);
    await key("e");
    await key("w");
    // Ohne Schub in den Graben laufen, von derselben Flagge aus erneut versuchen.
    const beforeFall = await until(5, 14);
    for (let i = 0; i < 12 && (await read(page)).x > 10; i++) await tick(100);
    expect((await read(page)).x).toBeLessThan(10);
    expect(await until(5, 6)).toMatchObject({ flag: "checkpoint4", coins: beforeFall.coins, steel: beforeFall.steel });
    await key("ShiftLeft");
    await until(5, 10);
    await key("w");
    await until(6, 8);
    await key("w");
    await until(6, 16);
    await key("w");
    await until(7, 11);
    await key("f");
    await until(8, 7);
    await key("e");
    await key("w");
    await until(9, 6);
    await key("w");
    await until(9, 13);
    await page.keyboard.up("d");
    await key("c");
    for (let i = 0; i < 9; i++) await tick(200);
    await run();
    await key("ShiftLeft");
    await until(9, 16);
    await key("w");
    await until(10);
    await page.keyboard.up("d");
    await key("q");
    for (let i = 0; i < 6; i++) await tick(200);
    await run();
    await until(10, 6);
    await key("e");
    await key("w");
    await until(10, 20);
    expect(await resume()).toMatchObject({ flag: "checkpoint20", coins: 4 });
    await run();
    await page.keyboard.down("s");
    await until(10, 26.5);
    await page.keyboard.up("s");
    await until(10, 27);
    await key("w");
    await until(10, 35);
    await tick(200);
    expect(await read(page)).toMatchObject({ state: "complete", save: "complete" });
    expect(await resume()).toMatchObject({ state: "complete", n: 10 });
    page.once("dialog", (d) => d.dismiss());
    await key("r");
    expect((await read(page)).state).toBe("complete");
    page.once("dialog", (d) => d.accept());
    await key("r");
    expect(await read(page)).toMatchObject({ n: 1, state: "playing", coins: 5 });
    expect(await page.evaluate(() => globalThis.localStorage.getItem("allomancy.tutorial"))).toBeNull();
    expect(await page.pageErrors()).toEqual([]);
});
test("Defekte Speicherstände sind geschützt, Demo und Test bleiben getrennt", async ({ page }) => {
    await page.goto("/");
    const slot = "allomancy.tutorial";
    await page.evaluate((key) => globalThis.localStorage.setItem(key, "broken"), slot);
    for (const url of ["/", "/?test=checkpoints&campaign=tutorial", "/?campaign=tutorial"]) {
        await page.goto(url);
        await title(page);
        await page.keyboard.press("Enter");
        await page.keyboard.down("d");
        await expect.poll(async () => await readPosition(page)).toBeGreaterThan(160);
        await page.keyboard.up("d");
        expect(await page.evaluate((key) => globalThis.localStorage.getItem(key), slot)).toBe("broken");
    }
    await page.reload();
    await title(page);
    page.once("dialog", (d) => d.dismiss());
    await page.keyboard.press("Delete");
    expect(await page.evaluate((key) => globalThis.localStorage.getItem(key), slot)).toBe("broken");
    page.once("dialog", (d) => d.accept());
    await page.keyboard.press("Delete");
    expect(await page.evaluate((key) => globalThis.localStorage.getItem(key), slot)).toBeNull();
    expect(await page.pageErrors()).toEqual([]);
});
function readPosition(page) {
    return page.evaluate(async () => (await import("/src/core/GameState.js")).game.hero.globalPos[0]);
}
