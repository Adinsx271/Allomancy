import test from "node:test";
import assert from "node:assert/strict";
import { setupGame } from "../fixtures/gameFixture.js";
import { startGame } from "../../src/world/LevelManager.js";

import { getLevelMetadata } from "../../src/world/LevelAccess.js";
import { openProgress, SLOT } from "../../src/persistence/SaveGame.js";
import { fireCoin } from "../../src/entities/Coin.js";

function memory() {
    const map = new Map();
    return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
}
const flag = { type: "checkpoint", id: "a", x: 4, y: 9 };
test("Neuer Spielprozess übernimmt Flagge, Waffe, Treffer und Vorräte aus einem Stand", async (t) => {
    const storage = memory();
    const options = {
        objects: [
            flag,
            { type: "guard", x: 12, y: 9, armorMetal: 1, weaponMetal: 0.5 },
            { type: "switch", x: 4, y: 8, targetDoor: "door" },
            { type: "door", id: "door", x: 8, y: 9 },
        ],
    };
    const { game, hero, step } = await setupGame(t, options);
    game.progress = openProgress(game, () => storage);
    const guard = getLevelMetadata(game.currentLevel).guards[0];
    guard.weapon.held = false;
    guard.weapon.globalPos = [240, 310];
    hero.health = 35;
    hero.burn.iron = 9;
    hero.metalArts.steelReserve = 16;
    fireCoin(game);
    game.projectiles[0].hits.add(guard);
    step();
    assert.equal(game.progress.warning, "");
    const next = await setupGame(t, options);
    const g = next.game;
    g.progress = openProgress(g, () => storage);
    startGame(g);
    const m = getLevelMetadata(g.currentLevel);
    assert.equal(g.checkpoint.id, "a");
    assert.deepEqual(g.progress.record.unlocked, ["test.json"]);
    assert.equal(g.hero.health, hero.health);
    assert.equal(g.hero.burn.iron, 9);
    assert.equal(g.hero.metalArts.steelReserve, 16);
    assert.equal(g.coinInventory, 4);
    assert.ok(g.projectiles[0].hits.has(m.guards[0]));
    assert.ok(m.doors.get("door").open);
    assert.equal(m.guards[0].weapon.held, false);
    g.hero.health = 0;
    next.step();
    assert.equal(g.hero.health, hero.health);
});
test("Quotenfehler und veraltete Tabs überschreiben den letzten Stand nicht", async (t) => {
    const { game } = await setupGame(t);
    const storage = memory();
    const a = openProgress(game, () => storage),
        b = openProgress(game, () => storage);
    a.save("entry");
    const saved = storage.getItem(SLOT);
    assert.ok(saved);
    b.save("complete");
    assert.ok(b.warning);
    assert.equal(b.clear(), false);
    storage.setItem = () => {
        throw Error();
    };
    a.save("complete");
    assert.ok(a.warning);
    assert.equal(storage.getItem(SLOT), saved);
    assert.equal(a.record.kind, "entry");
});
test("Gesperrter Speicher oder unpassende Level verhindern kein Spiel", async (t) => {
    const { game } = await setupGame(t, { objects: [flag] });
    const blocked = openProgress(game, () => {
        throw Error();
    });
    assert.ok(blocked.warning);
    blocked.save("entry");
    const storage = memory();
    const save = openProgress(game, () => storage);
    save.save("entry");
    game.manifest.levels[0] = "different.json";
    const changed = openProgress(game, () => storage);
    assert.ok(changed.warning);
    assert.equal(changed.record, null);
});
test("Gleicher Dateiname mit geändertem Weltobjekt wird abgewiesen", async (t) => {
    const storage = memory();
    const before = await setupGame(t, { objects: [{ type: "door", id: "old", x: 10, y: 9 }] });
    openProgress(before.game, () => storage).save("entry");
    assert.ok(storage.getItem(SLOT));
    const after = await setupGame(t, { objects: [{ type: "door", id: "new", x: 10, y: 9 }] });
    assert.ok(openProgress(after.game, () => storage).warning);
});

test("Manueller Stand setzt die Bewegung fort, Tod lädt weiterhin den früheren Checkpoint", async (t) => {
    const storage = memory();
    const options = { objects: [flag, { type: "guard", id: "g", x: 12, y: 9, weaponMetal: 0.5 }] };
    const { game, step } = await setupGame(t, options);
    game.progress = openProgress(game, () => storage);
    step();
    const atFlag = game.hero.globalPos.slice();
    game.hero.globalPos = [222, 180];
    game.hero.vel = [115, -123];
    game.hero.burn.steel = 18;
    game.input.abilityModes.multi = true;
    game.checkpointContacts.clear();
    const guard = getLevelMetadata(game.currentLevel).guards[0];
    Object.assign(guard.weapon, { held: false, vx: 42, globalPos: [230, 200] });
    fireCoin(game);
    game.projectiles[0].hits.add(guard);
    assert.ok(game.progress.save("manual"));
    const next = await setupGame(t, options);
    const g = next.game;
    g.progress = openProgress(g, () => storage);
    startGame(g);
    assert.deepEqual(g.hero.globalPos, [222, 180]);
    assert.deepEqual(g.hero.vel, [115, -123]);
    assert.equal(g.hero.burn.steel, 18);
    assert.ok(g.input.abilityModes.multi);
    const restored = getLevelMetadata(g.currentLevel);
    assert.equal(restored.guards[0].weapon.vx, 42);
    assert.ok(g.projectiles[0].hits.has(restored.guards[0]));
    assert.equal(g.projectiles[0].velocityX, game.projectiles[0].velocityX);
    assert.equal(restored.checkpoints[0].active, true);
    assert.equal(g.checkpointContacts.size, 0);
    g.hero.health = 0;
    next.step();
    assert.deepEqual(g.hero.globalPos, atFlag);
    assert.equal(g.coinInventory, 5);
});

test("Getrennter Kampagnenstart lässt den bestehenden Speicherplatz unangetastet", async (t) => {
    const storage = memory();
    const { game } = await setupGame(t);
    const progress = openProgress(game, () => storage);
    progress.save("entry");
    const data = storage.getItem(SLOT);
    game.campaign = "demo";
    const other = openProgress(game, () => storage);
    assert.equal(other.foreign, "tutorial");
    assert.equal(other.save("manual"), false);
    assert.equal(storage.getItem(SLOT), data);
});
