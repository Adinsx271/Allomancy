import test from "node:test";
import assert from "node:assert/strict";
import { createGameSession } from "../../src/core/GameSession.js";
import { getLevelMetadata } from "../../src/world/World.js";

import { getMetalTargets } from "../../src/abilities/MetalTargeting.js";

import { setupGame } from "../fixtures/gameFixture.js";
import { TILE_SIZE } from "../../shared/config/config.js";

const exit = { type: "goal", x: 5, y: 9, targetLevel: "next.json" };

test("Parallele Sitzungen trennen Eingaben, Metallziele, Levelwechsel und Neustart", async (t) => {
    const [first, second] = await Promise.all([
        setupGame(t, { nextLevel: true, objects: [exit] }),
        setupGame(t, { objects: [{ type: "metal", x: 9, y: 8 }] }),
    ]);
    const secondLevel = second.game.currentLevel;
    assert.equal(getMetalTargets(first.game).length, 0);
    assert.equal(getMetalTargets(second.game).length, 1);
    first.press("KeyE");
    first.step();
    assert.equal(first.game.levelIndex, 1);
    assert.equal(getLevelMetadata(first.game.currentLevel).fileName, "next.json");
    assert.equal(second.game.input.abilityModes.iron, "normal");
    second.press("KeyD");
    second.step();
    assert.ok(second.hero.vel[0] > 0);
    first.press("KeyR");
    assert.equal(first.game.currentLevel, first.game.levels[0]);
    assert.equal(second.game.currentLevel, secondLevel);
    assert.equal(second.game.hero, second.hero);
});

test("Zwei Instanzen desselben Levels teilen keine Türzustände", async (t) => {
    const objects = [
        { type: "switch", x: 4, y: 9, targetDoor: "gate" },
        { id: "gate", type: "door", x: 8, y: 9 },
    ];
    const first = await setupGame(t, { objects });
    const second = await setupGame(t, { objects });
    const gate = ({ game }) => getLevelMetadata(game.currentLevel).objects.find((o) => o.id === "gate");
    first.step();
    assert.equal(gate(first).open, true);
    assert.equal(gate(second).open, false);
    second.press("KeyR");
    assert.equal(gate(first).open, true);
});

test("Fehlgeschlagenes Laden lässt das Manifest der laufenden Sitzung unberührt", async (t) => {
    const active = await setupGame(t, { nextLevel: true, objects: [exit] });
    await assert.rejects(
        createGameSession({
            readJson: async (path) => {
                if (path.endsWith("manifest.json")) return { startLevel: "missing.json", levels: ["missing.json"] };
                throw new Error("Testdatei fehlt");
            },
        }),
        /Testdatei fehlt/,
    );
    active.step();
    assert.equal(active.game.currentLevel, active.game.levels[1]);
});

test("Titel und Direktstart verwenden den im Manifest gewählten Einstieg", async () => {
    const files = {
        "custom/manifest.json": { startLevel: "b.json", levels: ["a.json", "b.json"] },
        "custom/a.json": { width: 8, height: 8, spawn: [2, 4] },
        "custom/b.json": { width: 8, height: 8, spawn: [5, 6] },
    };
    for (const autoStart of [false, true]) {
        const game = await createGameSession({ directory: "custom", autoStart, readJson: async (path) => files[path] });
        assert.equal(game.state, autoStart ? "playing" : "title");
        assert.equal(game.startLevelIndex, 1);
        assert.equal(game.currentLevel, game.levels[1]);
        assert.deepEqual(game.hero.globalPos, [5 * TILE_SIZE, 6 * TILE_SIZE]);
    }
});
