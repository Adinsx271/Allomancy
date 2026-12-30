import test from "node:test";
import assert from "node:assert/strict";
import { setupGame } from "../fixtures/gameFixture.js";
import { captureWorld } from "../../src/persistence/WorldSnapshot.js";
import { getLevelMetadata } from "../../src/world/LevelAccess.js";
import { fireCoin } from "../../src/entities/Coin.js";

const flag = { type: "checkpoint", id: "first", x: 4, y: 9 };
test("Zwei Tode stellen dieselbe Welt samt Trefferidentitäten und verbrauchter Beute wieder her", async (t) => {
    const { game, hero, step, press } = await setupGame(t, {
        objects: [
            flag,
            { type: "vial", x: 4, y: 8 },
            { type: "switch", x: 6, y: 9, targetDoor: "gate" },
            { id: "gate", type: "door", x: 7, y: 9 },
            { type: "guard", x: 12, y: 9, armorMetal: 1, weaponMetal: 0.5 },
            { type: "training", x: 13, y: 9 },
        ],
    });
    const m = getLevelMetadata(game.currentLevel),
        g = m.guards[0],
        dummy = m.training[0];
    hero.health = 38;
    hero.burn.iron = 10;
    hero.burn.steel = 3;
    hero.metalArts.ironReserve = 17;
    hero.metalArts.steelReserve = 9;
    hero.metalArts.pewterReserve = 11;
    Object.assign(g.weapon, { held: false, globalPos: [240, 310], vx: 0, vy: 0 });
    fireCoin(game);
    game.projectiles[0].hits.add(g);
    game.projectiles[0].hits.add(dummy);
    hero.meleeHits.add(g);
    step();
    const saved = captureWorld(game);
    assert.equal(saved.resources.burn.iron, 60);
    assert.equal(saved.resources.burn.steel, 53);
    assert.equal(saved.resources.coinInventory, 4);
    assert.ok(m.vials[0].active);
    for (let i = 0; i < 2; i++) {
        hero.globalPos[0] = 208;
        step();
        assert.ok(m.doors.get("gate").open);
        game.projectiles = [];
        game.coinInventory = 5;
        g.weapon.held = true;
        g.health = 0;
        dummy.health = 0;
        hero.burn.iron = 0;
        hero.meleeHits.clear();
        hero.health = 0;
        step();
        assert.equal(game.state, "playing");
        assert.deepEqual(captureWorld(game), saved);
        assert.ok(game.projectiles[0].hits.has(g));
        assert.ok(game.projectiles[0].hits.has(dummy));
        assert.ok(hero.meleeHits.has(g));
        assert.equal(m.doors.get("gate").open, false);
        assert.ok(m.vials[0].active);
        assert.equal(g.weapon.held, false);
    }
    press("KeyR");
    assert.equal(game.checkpoint, null);
    assert.equal(game.coinInventory, 5);
    assert.equal(m.vials[0].active, false);
});
test("Nur Betreten speichert, letzter Kontakt gilt auch nach Absturz und Gefahr", async (t) => {
    const { game, hero, step } = await setupGame(t, {
        objects: [flag, { ...flag, id: "next", x: 7 }, { type: "hazard", x: 10, y: 9, damage: 100 }],
    });
    step();
    const first = game.checkpoint;
    step(5);
    assert.equal(game.checkpoint, first);
    hero.globalPos[0] = 240;
    hero.health = 45;
    step();
    assert.equal(game.checkpoint.id, "next");
    const saved = captureWorld(game);
    hero.globalPos[0] = 336;
    step();
    assert.deepEqual(captureWorld(game), saved);
    hero.globalPos[1] = 600;
    step();
    assert.deepEqual(captureWorld(game), saved);
    hero.globalPos[0] = 144;
    step();
    assert.equal(game.checkpoint.id, "first");
});
test("Levelwechsel löscht den Kartencheckpoint und behält die aktuellen Ressourcen", async (t) => {
    const { game, hero, step } = await setupGame(t, {
        objects: [flag, { type: "goal", x: 11, y: 9, targetLevel: "next.json" }],
        nextLevel: true,
    });
    step();
    assert.ok(game.checkpoint);
    hero.burn.steel = 21;
    game.coinInventory = 2;
    hero.globalPos[0] = 368;
    step();
    assert.equal(game.levelIndex, 1);
    assert.equal(game.checkpoint, null);
    assert.equal(game.coinInventory, 2);
    assert.equal(game.hero.burn.steel, 21);
    game.hero.health = 0;
    step();
    assert.equal(game.state, "gameOver");
});
test("Tödlicher Erstkontakt aktiviert keinen Checkpoint", async (t) => {
    const { game, step } = await setupGame(t, { objects: [flag, { type: "hazard", x: 4, y: 8, damage: 100 }] });
    step();
    assert.equal(game.state, "gameOver");
    assert.equal(game.checkpoint, null);
});

test("Flüchtiger Checkpoint übersteht einen JSON-Rundlauf ohne Raster und bindet Treffer erneut", async (t) => {
    const { game, hero, step } = await setupGame(t, {
        objects: [flag, { id: "watch", type: "guard", x: 10, y: 9, weaponMetal: 0.5 }],
    });
    const g = getLevelMetadata(game.currentLevel).guards[0];
    fireCoin(game);
    game.projectiles[0].hits.add(g);
    step();
    const original = game.checkpoint;
    assert.equal(Object.hasOwn(original, "level"), false);
    game.checkpoint = JSON.parse(JSON.stringify(original));
    assert.deepEqual(game.checkpoint, original);
    hero.health = 0;
    step();
    assert.equal(game.state, "playing");
    assert.ok(game.projectiles[0].hits.has(g));
    assert.deepEqual(captureWorld(game), original.snapshot);
    game.checkpoint.snapshot.version = 999;
    hero.health = 0;
    step();
    assert.equal(game.state, "gameOver");
});
