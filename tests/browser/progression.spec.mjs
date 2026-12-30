import { test, expect } from "@playwright/test";

import { GAMEPLAY, TILE_SIZE, SCREEN_WIDTH, SCREEN_HEIGHT } from "../../shared/config/config.js";

async function openTitle(page, path = "/") {
    await page.goto(path);
    await expect
        .poll(() => page.evaluate(async () => (await import("/src/core/GameState.js")).game?.state))
        .toBe("title");
}

async function snapshot(page) {
    return page.evaluate(async () => {
        const { game } = await import("/src/core/GameState.js");
        return {
            level: game.levelIndex,
            state: game.state,
            x: game.hero.globalPos[0],
            y: game.hero.globalPos[1],
            ground: game.hero.isGrounded,
            points: game.points,
            coins: game.coinInventory,
            steel: game.hero.metalArts.steelReserve,
            burn: game.hero.burn,
            shots: game.projectiles.length,
        };
    });
}

test("Die Demo ist über beide Ausgänge spielbar und startet nach dem Abschluss neu", async ({ page }) => {
    await page.clock.install();
    await openTitle(page);
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    expect((await snapshot(page)).state).toBe("paused");
    await page.keyboard.press("Escape");
    // Vor dem Lauf kurz vom ersten Block abstoßen. Der Restvorrat muss beide Ausgänge überstehen.
    const box = await page.locator("#main_screen").boundingBox();
    const camera = await page.evaluate(async () => (await import("/src/core/GameState.js")).game.camera);
    await page.mouse.move(
        box.x + (box.width * (15.5 * TILE_SIZE - camera.x)) / SCREEN_WIDTH,
        box.y + (box.height * (11.5 * TILE_SIZE - camera.y)) / SCREEN_HEIGHT,
    );
    await page.mouse.down();
    await page.clock.fastForward(100);
    await page.mouse.up();
    await page.clock.fastForward(300);
    const remainingBurn = (await snapshot(page)).burn;
    expect(remainingBurn.steel).toBeLessThan(GAMEPLAY.burnCapacity);
    expect(remainingBurn.steel).toBeGreaterThan(0);
    expect(remainingBurn.iron).toBe(GAMEPLAY.burnCapacity);
    await page.keyboard.down("d");
    async function runUntil(condition) {
        for (let i = 0; i < 70; i++) {
            const current = await snapshot(page);
            if (condition(current)) return;
            await page.clock.fastForward(100);
        }
        throw new Error("Etappenziel verfehlt: " + JSON.stringify(await snapshot(page)));
    }
    // Vor beiden Gruben Stahl abrufen und mit Anlauf springen. Nur die Uhr wird beschleunigt.
    for (const edge of [13, 30]) {
        await runUntil((s) => s.x >= (edge - 4) * TILE_SIZE && s.ground);
        await page.keyboard.press("ShiftLeft");
        await page.clock.fastForward(200);

        await page.keyboard.press("w");
        await page.clock.fastForward(200);
        await page.keyboard.press("ShiftLeft");
    }
    await page.clock.fastForward(100);
    const remainingSteel = (await snapshot(page)).steel;
    await runUntil((s) => s.level === 1 && s.state === "playing");
    expect((await snapshot(page)).steel).toBe(remainingSteel);
    await runUntil((s) => s.state === "complete");
    await page.keyboard.up("d");
    expect((await snapshot(page)).points).toBeGreaterThan(0);
    expect((await snapshot(page)).burn).toEqual(remainingBurn);
    await page.keyboard.press("r");
    expect(await snapshot(page)).toMatchObject({ level: 0, state: "playing", points: 0 });
    const slot = () => page.evaluate(() => globalThis.localStorage.getItem("allomancy.tutorial"));
    const saved = await slot();
    expect(JSON.parse(JSON.parse(saved).data).kind).toBe("complete");
    await page.reload();
    await page.locator('[data-action="levels"]').click();
    await page.locator('[data-action="level-2"]').click();
    expect(await snapshot(page)).toMatchObject({ level: 1, state: "playing" });
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-action="save"]')).toHaveCount(0);
    expect(await slot()).toEqual(saved);
    expect(await page.pageErrors()).toEqual([]);
});

test("Nach einem Sturz aus der Spielwelt setzt R den Versuch zurück", async ({ page }) => {
    // Die Gruben der Demo haben einen Boden. Nur für diesen Test eine offene Kante laden.
    await page.route("**/levels/level-01.json", (route) =>
        route.fulfill({
            json: {
                name: "Abgrund",
                width: 20,
                height: 12,
                spawn: [3, 8],
                areas: [{ type: "solid", x: 0, y: 8, width: 5, height: 4 }],
                objects: [{ type: "goal", x: 18, y: 7, targetLevel: "level-02.json" }],
            },
        }),
    );
    await openTitle(page);
    await page.keyboard.press("Enter");
    const start = await snapshot(page);
    await page.keyboard.press("Space");
    await expect.poll(async () => (await snapshot(page)).coins).toBeLessThan(GAMEPLAY.startingCoins);
    await page.keyboard.down("d");
    await expect.poll(async () => (await snapshot(page)).state).toBe("gameOver");
    await page.keyboard.up("d");
    await page.keyboard.press("r");
    expect(await snapshot(page)).toEqual(start);
    expect(start).toMatchObject({ state: "playing", shots: 0, coins: GAMEPLAY.startingCoins, ground: true });
    expect(await page.pageErrors()).toEqual([]);
});

test("Laufen, Schlittern, Ducken und Aufstehen über die Tastatur", async ({ page }) => {
    await page.clock.install();
    await openTitle(page);
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    const movement = () =>
        page.evaluate(async () => {
            const { hero } = (await import("/src/core/GameState.js")).game;
            return { speed: hero.vel[0], height: hero.size[1], ground: hero.isGrounded, pose: hero.animation.state };
        });
    await page.keyboard.down("d");
    await page.clock.fastForward(200);
    await page.clock.fastForward(100);
    const running = await movement();
    expect(running.speed).toBeGreaterThan(0);
    await page.keyboard.down("s");
    await page.clock.fastForward(50);
    const sliding = await movement();
    expect(sliding.speed).toBeLessThan(running.speed);
    expect(sliding.speed).toBeGreaterThan(running.speed / 2);
    expect(sliding.height).toBe(Math.round(running.height * 0.6));
    expect(sliding.pose).toBe("crouch");
    await page.keyboard.press("w");
    await page.clock.fastForward(200);
    await page.clock.fastForward(200);
    expect(await movement()).toMatchObject({ ground: true, speed: running.speed / 2 });
    await page.keyboard.up("s");
    await page.clock.fastForward(50);
    expect((await movement()).height).toBe(running.height);
    await page.keyboard.press("w");
    await page.clock.fastForward(50);
    expect((await movement()).ground).toBe(false);
    expect(await page.pageErrors()).toEqual([]);
});

test("Objektprüfung: Metall, Schalter, Gefahr, Pause, Tod, Rücksetzung und Ausgang", async ({ page }) => {
    await page.clock.install();
    await openTitle(page, "/?test=objects");
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    const inspect = () =>
        page.evaluate(async () => {
            const { game } = await import("/src/core/GameState.js");
            const { getLevelMetadata } = await import("/src/world/World.js");
            const { objects } = getLevelMetadata(game.currentLevel);
            return {
                state: game.state,
                health: game.hero.health,
                open: objects.find((o) => o.id === "gate").open,
                active: objects.find((o) => o.id === "lever").active,
                metal: game.metalActive,
            };
        });
    const initial = await inspect();
    expect(initial).toMatchObject({ open: false, active: false, state: "playing" });
    // Die erhöhte Plattform links lässt sich mit Anlauf erreichen.
    await page.keyboard.press("e");
    await page.keyboard.down("a");
    await page.clock.fastForward(100);
    await page.keyboard.press("w");
    for (let i = 0; i < 10; i++) await page.clock.fastForward(100);
    await page.keyboard.up("a");
    expect(await snapshot(page)).toMatchObject({ ground: true, y: 10 * TILE_SIZE });
    await page.keyboard.press("r");
    const canvas = page.locator("#main_screen");
    const box = await canvas.boundingBox();
    await page.mouse.move(
        box.x + (box.width * 7.5 * TILE_SIZE) / SCREEN_WIDTH,
        box.y + (box.height * 6.5 * TILE_SIZE) / SCREEN_HEIGHT,
    );
    await page.mouse.down({ button: "right" });
    await page.clock.fastForward(200);
    await page.clock.fastForward(100);
    expect((await inspect()).metal).toBe(true);
    expect((await snapshot(page)).burn.iron).toBeLessThan(GAMEPLAY.burnCapacity);
    expect((await snapshot(page)).ground).toBe(false);
    await page.mouse.up({ button: "right" });
    await page.keyboard.press("r");
    await page.keyboard.down("d");
    for (let i = 0; i < 6; i++) await page.clock.fastForward(100);
    await page.keyboard.up("d");
    const contact = await inspect();
    expect(contact).toMatchObject({ open: true, active: true, state: "playing" });
    expect(contact.health).toBeLessThan(initial.health);
    await page.keyboard.press("Escape");
    await page.clock.fastForward(1000);
    expect(await inspect()).toEqual({ ...contact, state: "paused" });
    await page.keyboard.press("Escape");
    for (let i = 0; i < 12; i++) await page.clock.fastForward(100);
    expect((await inspect()).state).toBe("gameOver");
    await page.keyboard.press("r");
    expect(await inspect()).toEqual(initial);
    await page.keyboard.down("d");
    for (let i = 0; i < 28; i++) await page.clock.fastForward(100);
    await page.keyboard.up("d");
    expect(await inspect()).toMatchObject({ state: "complete", open: true, active: true });
    expect(await page.pageErrors()).toEqual([]);
});

test("Fallschaden in der unveränderten Demo führt zum Tod und R startet neu", async ({ page }) => {
    await page.clock.install();
    await openTitle(page);
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    const start = await snapshot(page);
    await page.keyboard.down("d");
    for (let i = 0; i < 6; i++) await page.clock.fastForward(100);
    await page.keyboard.up("d");
    await page.clock.fastForward(200);
    // Leicht und schnell mit Weißblech abspringen, schwer und ohne Weißblech landen.
    for (let jump = 0; jump < 3; jump++) {
        await page.keyboard.press("e");
        await page.keyboard.press("1");
        await page.keyboard.press("ShiftLeft");
        await page.keyboard.press("w");
        await page.clock.fastForward(100);
        await page.keyboard.press("ShiftLeft");
        await page.keyboard.press("1");
        for (let i = 0; i < 7; i++) await page.clock.fastForward(100);
        await page.keyboard.press("q");
        for (let i = 0; i < 10; i++) await page.clock.fastForward(100);
        if ((await snapshot(page)).state === "gameOver") break;
    }
    expect((await snapshot(page)).state).toBe("gameOver");
    await page.keyboard.press("r");
    expect(await snapshot(page)).toEqual(start);
    expect(await page.pageErrors()).toEqual([]);
});

test("Direktstart öffnet das Testprojekt ohne Umweg über den Titel", async ({ page }) => {
    await page.goto("/?test=objects#play");
    await expect
        .poll(() =>
            page.evaluate(async () => {
                const { game } = await import("/src/core/GameState.js");
                return (
                    game && [
                        game.state,
                        game.manifest.startLevel,
                        game.levels.length,
                        game.currentLevel === game.levels[0],
                    ]
                );
            }),
        )
        .toEqual(["playing", "objects.json", 1, true]);
    expect(await page.pageErrors()).toEqual([]);
});

test("Stahl verbrennen und die Phiole hinter dem Schalter einsammeln", async ({ page }) => {
    await page.clock.install();
    await openTitle(page, "/?test=objects");
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    const box = await page.locator("#main_screen").boundingBox();
    await page.mouse.move(
        box.x + (box.width * 7.5 * TILE_SIZE) / SCREEN_WIDTH,
        box.y + (box.height * 6.5 * TILE_SIZE) / SCREEN_HEIGHT,
    );
    await page.mouse.down();
    await page.clock.fastForward(100);
    await page.mouse.up();
    expect((await snapshot(page)).burn.steel).toBeLessThan(GAMEPLAY.burnCapacity);
    await page.keyboard.down("d");
    for (let i = 0; i < 13; i++) await page.clock.fastForward(100);
    await page.keyboard.up("d");
    expect((await snapshot(page)).burn.steel).toBe(GAMEPLAY.burnCapacity);
    expect(
        await page.evaluate(async () => {
            const { game } = await import("/src/core/GameState.js");
            const { levelVials } = await import("/src/world/LevelAccess.js");
            return levelVials(game.currentLevel)[0].active;
        }),
    ).toBe(true);
    expect(await page.pageErrors()).toEqual([]);
});

test("X schaltet bei gehaltener Maus einmal pro Tastendruck zwischen zwei Ankern und Einzelziel um", async ({
    page,
}) => {
    await page.clock.install();
    await openTitle(page);
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.keyboard.press("Enter");
    const box = await page.locator("#main_screen").boundingBox();
    const inspect = () =>
        page.evaluate(async () => {
            const { game } = await import("/src/core/GameState.js");
            return {
                multi: game.input.abilityModes.multi,
                count: game.activeMetalIndices.size,
                steel: game.hero.burn.steel,
            };
        });
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.55);
    await page.mouse.down();
    await page.clock.fastForward(50);
    expect(await inspect()).toMatchObject({ multi: false, count: 1 });
    await page.keyboard.down("x");
    await page.keyboard.down("x");
    await page.clock.fastForward(50);
    const group = await inspect();
    expect(group).toMatchObject({ multi: true, count: 2 });
    await page.keyboard.up("x");
    await page.clock.fastForward(50);
    expect(await inspect()).toMatchObject({ multi: true, count: 2 });
    expect((await inspect()).steel).toBeLessThan(group.steel);
    await page.keyboard.press("x");
    await page.clock.fastForward(50);
    expect(await inspect()).toMatchObject({ multi: false, count: 1 });
    await page.mouse.up();
    expect((await inspect()).count).toBe(0);
    expect(await page.pageErrors()).toEqual([]);
});

test("Nahkampf pausiert mit dem Spiel und sperrt den Münzschuss bis zur Erholung", async ({ page }) => {
    await page.clock.install();
    await openTitle(page);
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    const attack = () =>
        page.evaluate(async () => {
            const { game } = await import("/src/core/GameState.js");
            const { attackType, attackTime, attackCooldown, animation } = game.hero;
            return { attackType, attackTime, attackCooldown, animation: animation.state, coins: game.coinInventory };
        });
    await page.keyboard.press("Enter");
    await page.keyboard.press("f");
    await page.clock.fastForward(100);
    const swing = await attack();
    expect(swing).toMatchObject({ attackType: "melee", animation: "attack", coins: GAMEPLAY.startingCoins });
    await page.keyboard.press("Escape");
    await page.clock.fastForward(600);
    expect(await attack()).toEqual(swing);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Space");
    expect(await attack()).toEqual(swing);
    for (let i = 0; i < 5; i++) await page.clock.fastForward(100);
    await page.keyboard.press("Space");
    await page.clock.fastForward(50);
    expect(await attack()).toMatchObject({
        attackType: "ranged",
        animation: "coinThrow",
        coins: GAMEPLAY.startingCoins - 1,
    });
    expect(await page.pageErrors()).toEqual([]);
});
