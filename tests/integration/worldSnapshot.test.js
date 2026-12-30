import assert from "node:assert/strict";
import test from "node:test";
import { setupGame } from "../fixtures/gameFixture.js";
import { captureWorld } from "../../src/persistence/WorldSnapshot.js";
import { getLevelMetadata } from "../../src/world/LevelAccess.js";
import { fireCoin } from "../../src/entities/Coin.js";

import { overlapsPathBounds, pathEnvelope } from "../../src/physics/Geometry.js";

test("Weltabzug trennt Inventar, Treffer, Waffen, Türen und Phiolen vom laufenden Spiel", async (t) => {
    const { game, hero, step, press } = await setupGame(t, {
        objects: [
            { type: "switch", id: "lever", x: 4, y: 9, targetDoor: "gate" },
            { type: "vial", id: "supply", x: 4, y: 8 },
            { type: "door", id: "gate", x: 8, y: 9 },
            { type: "guard", id: "g", x: 11, y: 9, weaponMetal: 0.5 },
            { type: "training", id: "dummy", x: 13, y: 9 },
        ],
    });
    hero.burn.iron = 1;
    step();
    fireCoin(game);
    const meta = getLevelMetadata(game.currentLevel);
    const [guard] = meta.guards;
    game.projectiles[0].hits.add(guard);
    game.projectiles[0].hits.add(meta.training[0]);
    const data = captureWorld(game);
    assert.equal(data.fileName, "test.json");
    assert.deepEqual(data.coins[0].hits, ["g", "dummy"]);
    assert.equal(data.resources.coinInventory, 4);
    assert.equal(data.resources.burn.iron, 51);
    assert.equal(data.world.find((o) => o.id === "gate").open, true);
    assert.equal(data.world.find((o) => o.id === "supply").active, true);
    assert.deepEqual(JSON.parse(JSON.stringify(data)), data);
    guard.weapon.held = false;
    hero.burn.iron = 0;
    assert.ok(data.actors[0].weapon.held);
    assert.equal(data.resources.burn.iron, 51);
    press("KeyR");
    const after = captureWorld(game);
    assert.equal(after.world.find((o) => o.id === "gate").open, false);
    assert.equal(after.coins.length, 0);
    assert.equal(data.coins.length, 1);
});
test("Bahnhülle ist richtungsunabhängig und bündiger Kontakt ist keine Überlappung", () => {
    const a = pathEnvelope([2, 9], [2, 1], 3, 1);
    assert.deepEqual(a, pathEnvelope([2, 1], [2, 9], 3, 1));
    assert.deepEqual(a, { left: 2, right: 5, top: 1, bottom: 10 });
    assert.equal(overlapsPathBounds(a, pathEnvelope([5, 2], [8, 2], 1, 1)), false);
    assert.equal(overlapsPathBounds(a, pathEnvelope([4.99, 2], [8, 2], 1, 1)), true);
    assert.throws(() => pathEnvelope([0, 0], [1, NaN], 1, 1));
    assert.equal(pathEnvelope([0, 0], [1000000, 0], 2, 1).right, 1000002);
});

test("Änderungen am Weltabzug lassen die Live-Welt und alle vier Ausrüstungsprofile unberührt", async (t) => {
    const profiles = [{}, { armorMetal: 1 }, { weaponMetal: 0.5 }, { armorMetal: 1, weaponMetal: 0.5 }];
    const { game, hero } = await setupGame(t, {
        objects: profiles.map((gear, i) => ({ id: "g" + i, type: "guard", x: 6 + i * 2, y: 9, ...gear })),
    });
    const meta = getLevelMetadata(game.currentLevel);
    const combined = meta.guards[3];
    Object.assign(combined.weapon, { held: false, globalPos: [200, 310], vx: 4, vy: 0 });
    fireCoin(game);
    const coin = game.projectiles[0];
    coin.hits.add(combined);
    const before = captureWorld(game);
    const mutable = captureWorld(game);
    mutable.actors[3].weapon.globalPos[0] = 0;
    mutable.actors[2].weapon.held = false;
    mutable.actors[0].globalPos.fill(-1);
    mutable.resources.burn.iron = 0;
    mutable.coins[0].hits.length = 0;
    assert.deepEqual(captureWorld(game), before);
    assert.equal(combined.weapon.globalPos[0], 200);
    assert.equal(hero.burn.iron, 100);
    assert.ok(coin.hits.has(combined));
    assert.deepEqual(
        before.actors.map((a) => a.weapon?.held ?? null),
        [null, null, true, false],
    );
    coin.hits.add({});
    assert.throws(() => captureWorld(game), /Münztreffer/);
    assert.equal(coin.hits.size, 2);
});
