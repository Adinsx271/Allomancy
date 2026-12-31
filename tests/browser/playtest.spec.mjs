import { Buffer } from "node:buffer";
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

for (const large of [false, true])
    test(
        "Editor spielt den geänderten Entwurf mit Wache, Schalter und Tür zweimal isoliert" +
            (large ? " auf großer Karte" : ""),
        async ({ page }) => {
            await page.goto("/level-editor/");
            const level = JSON.parse(readFileSync("levels/test/objects/objects.json", "utf8"));
            if (large) {
                Object.assign(level, { width: 1048576, height: 16384 });
                level.objects.push({ id: "far", type: "metal", x: 1048575, y: 16383 });
                page.on("dialog", (d) => d.accept());
            }
            level.objects.push({ type: "guard", x: 18, y: 11, armorMetal: 1 });
            await page.locator("#file-input").setInputFiles({
                name: "probe.json",
                mimeType: "application/json",
                buffer: Buffer.from(JSON.stringify(level)),
            });
            const name = page.locator("#level-name");
            await expect(name).toHaveValue("Objektprüfung");
            if (large) {
                const lines = await page.locator("#editor-canvas").evaluate((canvas) => {
                    const ctx = canvas.getContext("2d");
                    const original = ctx.lineTo;
                    let count = 0;
                    ctx.lineTo = function (...args) {
                        count++;
                        return original.apply(this, args);
                    };
                    try {
                        const zoom = globalThis.document.querySelector("#zoom");
                        zoom.value = "100";
                        zoom.dispatchEvent(new globalThis.Event("input"));
                        return count;
                    } finally {
                        ctx.lineTo = original;
                    }
                });
                expect(lines).toBeGreaterThan(0);
                expect(lines).toBeLessThan(1000);
            }
            await name.fill("Mein Test");
            await name.press("Tab");
            for (let i = 0; i < 2; i++) {
                await page.locator("#playtest").click();
                const canvas = page.frameLocator("#playtest-dialog iframe").locator("#main_screen");
                await expect(canvas).toBeVisible();
                const state = () =>
                    canvas.evaluate(async () => {
                        const { game } = await import("/src/core/GameState.js");
                        if (!game) return null;
                        const { getLevelMetadata } = await import("/src/world/LevelAccess.js");
                        const m = getLevelMetadata(game.currentLevel);
                        return [
                            game.state,
                            m.name,
                            m.guards.length,
                            m.switches.length,
                            m.doors.get("gate").open,
                            game.coinInventory,
                            m.objects.some((o) => o.id === "far" && o.x === 1048575 && o.y === 16383),
                        ];
                    });
                await expect.poll(state).toEqual(["playing", "Mein Test", 1, 1, false, 5, large]);
                await page.keyboard.press("Space");
                await expect.poll(async () => (await state())[5]).toBe(4);
                await page.keyboard.press("Escape");
                await expect.poll(async () => (await state())[0]).toBe("paused");
                await page.getByRole("button", { name: "Zurück zum Editor" }).click();
                await expect(page.locator("#playtest-dialog iframe")).toHaveCount(0);
                await expect(name).toHaveValue("Mein Test");
            }
            expect(await page.pageErrors()).toEqual([]);
        },
    );

test("Bereich ziehen, Schalter und Tür einfügen, rückgängig machen und erneut exportieren", async ({ page }) => {
    await page.goto("/level-editor/");
    await page.locator("#file-input").setInputFiles("levels/test/objects/objects.json");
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
    await page.locator("#file-input").setInputFiles("levels/test/objects/objects.json");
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
                const { game } = await import("/src/core/GameState.js");
                if (!game) return null;
                const { getLevelMetadata } = await import("/src/world/LevelAccess.js");
                const m = getLevelMetadata(game.currentLevel);
                return [m.metalObjects[0].metalAmount, m.switches[0].targetDoor, m.doors.has("neu")];
            }),
        )
        .toEqual([0.7, "neu", true]);
});

test("Unbekannter Entwurf bleibt auch nach späteren Änderungen erhalten", async ({ page }) => {
    const key = "allomancy-level-editor-v1";
    const raw = JSON.stringify({ definition: { formatVersion: 99, name: "Zukunft" } });
    await page.addInitScript(([k, v]) => globalThis.localStorage.setItem(k, v), [key, raw]);
    await page.goto("/level-editor/");
    await expect(page.locator("#level-name")).toHaveValue("Testlevel");
    await page.locator("#level-name").fill("Änderung");
    await page.locator("#level-name").press("Tab");
    await expect(page.locator("#save-status")).toContainText("geschützt");
    await page.keyboard.press("Control+z");
    await expect(page.locator("#level-name")).toHaveValue("Testlevel");
    expect(await page.evaluate((k) => globalThis.localStorage.getItem(k), key)).toBe(raw);
    expect(await page.pageErrors()).toEqual([]);
});

test("Verzögerte Projektantwort respektiert Import und Mehrleveltest ohne Rückschreiben", async ({ page }) => {
    let resume;
    const pending = new Promise((resolve) => {
        resume = resolve;
    });
    await page.route("**/levels/manifest.json", async (route) => {
        await pending;
        await route.continue();
    });
    await page.goto("/level-editor/");
    const data = {
        name: "Rennschutz",
        width: 12,
        height: 10,
        spawn: [2.5, 8],
        areas: [{ type: "solid", x: 0, y: 8, width: 12, height: 2 }],
        objects: [{ type: "goal", x: 2, y: 7, targetLevel: "level-02.json" }],
    };
    await page
        .locator("#file-input")
        .setInputFiles({ name: "test.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) });
    const name = page.locator("#level-name");
    await expect(name).toHaveValue(data.name);
    await page.locator("#playtest").click();
    await expect(page.locator("#toast")).toContainText("unbekanntes Level");
    await expect(page.locator("#playtest-dialog iframe")).toHaveCount(0);
    resume();
    await expect(page.locator("#project-level-list")).toContainText("level-02.json");
    await expect(name).toHaveValue(data.name);
    await page.locator("#playtest").click();
    const canvas = page.frameLocator("#playtest-dialog iframe").locator("#main_screen");
    await expect
        .poll(() => canvas.evaluate(async () => (await import("/src/core/GameState.js")).game?.levelIndex))
        .toBe(1);
    await page.getByRole("button", { name: "Zurück zum Editor" }).click();
    await expect(name).toHaveValue(data.name);
    await expect(page.locator("#playtest-dialog iframe")).toHaveCount(0);
    expect(await page.pageErrors()).toEqual([]);
});

test("Abbruch einer extremen Größenänderung lässt Entwurf und Rückgängig-Verlauf intakt", async ({ page }) => {
    await page.goto("/level-editor/");
    const name = page.locator("#level-name");
    await expect(name).toHaveValue("Testlevel");
    await name.fill("Bleibt");
    await name.press("Tab");
    await page.locator("#level-width").fill("1000000");
    await page.locator("#level-height").fill("1000000");
    page.once("dialog", (dialog) => dialog.dismiss());
    await page.locator("#resize-level").click();
    await expect(page.locator("#level-width")).toHaveValue("70");
    await expect(name).toHaveValue("Bleibt");
    await page.keyboard.press("Control+z");
    await expect(name).toHaveValue("Testlevel");
    expect(await page.pageErrors()).toEqual([]);
});
