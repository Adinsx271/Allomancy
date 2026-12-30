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

test("Bereich ziehen, Schalter und Tür einfügen, rückgängig machen und erneut exportieren", async ({ page }) => {
    await page.goto("/level-editor/");
    await page.locator("#file-input").setInputFiles("levels/test/objects.json");
    await expect(page.locator("#level-name")).toHaveValue("Objektprüfung");
    await page.locator('button[data-tool="copy"]').click();
    await page.keyboard.press("f");
    const box = await page.locator("#editor-canvas").boundingBox();
    const tile = Math.max(8, Math.min(64, (box.width - 100) / 25, (box.height - 100) / 15));
    const point = (x, y) => [box.x + box.width / 2 + (x - 12) * tile, box.y + box.height / 2 + (y - 7) * tile];
    await page.mouse.move(...point(9, 10));
    await page.mouse.down();
    await page.mouse.move(...point(14, 11), { steps: 6 });
    await page.mouse.up();
    await expect(page.locator('button[data-tool="paste"]')).toHaveClass(/active/);
    await page.mouse.click(...point(16, 10));
    const download = async () => {
        const pending = page.waitForEvent("download");
        await page.locator("#export-level").click();
        return JSON.parse(readFileSync(await (await pending).path(), "utf8"));
    };
    const result = await download();
    expect(result.formatVersion).toBe(1);
    const lever = result.objects.find((o) => o.type === "switch" && o.x === 16);
    expect(lever.targetDoor).not.toBe("gate");
    expect(result.objects.find((o) => o.id === lever.targetDoor)).toMatchObject({ type: "door", x: 21 });
    await page.keyboard.press("Control+z");
    expect((await download()).objects.filter((o) => o.type === "switch")).toHaveLength(1);
    await page.keyboard.press("Control+y");
    expect(await download()).toEqual(result);
    expect(await page.pageErrors()).toEqual([]);
});
test("Metallmenge und umbenannte Tür gelangen ins Testspiel", async ({ page }) => {
    await page.goto("/level-editor/");
    await page.locator("#file-input").setInputFiles("levels/test/objects.json");
    await expect(page.locator("#level-name")).toHaveValue("Objektprüfung");
    const list = page.locator("#object-list");
    const amount = list.getByLabel("Metallmenge");
    await amount.fill("0.7");
    await amount.press("Tab");
    const door = list.locator(".object-entry").filter({ hasText: "Tür ·" }).getByLabel("ID", { exact: true });
    await door.fill("neu");
    await door.press("Tab");
    await page.locator("#playtest").click();
    const canvas = page.frameLocator("#playtest-dialog iframe").locator("#main_screen");
    await expect
        .poll(() =>
            canvas.evaluate(async () => {
                const { game } = await import("/gameRuntime.js");
                if (!game) return null;
                const { getLevelMetadata } = await import("/levelAccess.js");
                const m = getLevelMetadata(game.currentLevel);
                return [m.metalObjects[0].metalAmount, m.switches[0].targetDoor, m.doors.has("neu")];
            }),
        )
        .toEqual([0.7, "neu", true]);
});
