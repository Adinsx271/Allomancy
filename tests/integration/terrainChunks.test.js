import test from "node:test";
import assert from "node:assert/strict";
import { buildRuntimeLevel, DEFAULT_SOLID_TILE } from "../../shared/levels/levelModel.js";
import { CHUNK_SIZE, CACHE_SIZE } from "../../shared/levels/terrainChunks.js";
import { TILE_SIZE, FIXED_TIME_STEP } from "../../shared/config/config.js";
import {
    registerLevel,
    levelHeight,
    levelWidth,
    levelGuards,
    isSolidTile,
    visualTileAt,
    doorById,
} from "../../src/world/LevelAccess.js";
import { drawLevelTiles } from "../../src/rendering/TileRenderer.js";
import { parseDefinition, serializeLevel } from "../../level-editor/model/editor-model.js";
import { setupGame } from "../fixtures/gameFixture.js";
import { updateGuards } from "../../src/ai/GuardSystem.js";
import { captureWorld, restoreWorld } from "../../src/persistence/WorldSnapshot.js";

const area = (x, y, width, height, tile) => ({ type: "solid", x, y, width, height, tile });
const build = (def) => registerLevel(buildRuntimeLevel({ spawn: [2, 3], ...def }, "test.json", TILE_SIZE));

test("Abschnittsgrenzen, überlappende Grafiken und Reihenfolge stimmen mit dem Zeilenraster überein", () => {
    const areas = [area(30, 30, 40, 40, 0), area(31, 31, 2, 2, 639)];
    for (let i = 0; i < 120; i++) areas.push(area((i * 13) % 80, 40 + ((i * 7) % 49), 14, 7, i));
    const small = build({ width: 96, height: 96, areas });
    const large = build({ width: 961, height: 961, areas });
    for (let y = 0; y < 96; y++)
        for (let x = 0; x < 96; x++) {
            assert.equal(isSolidTile(large, x, y), isSolidTile(small, x, y));
            assert.equal(visualTileAt(large, x, y), visualTileAt(small, x, y));
        }
    const draw = (l) => {
        const calls = [];
        drawLevelTiles({ drawImage: (...args) => calls.push(args) }, null, l, 29 * TILE_SIZE, 29 * TILE_SIZE);
        return calls;
    };
    assert.deepEqual(draw(large), draw(small));
});

test("Extrem lange und hohe Karten behalten Grenzen und Grafik nach Verdrängung", () => {
    for (const [width, height] of [
        [3000000001, 80],
        [80, 3000000001],
        [1000000, 1000000],
    ]) {
        const level = build({
            width,
            height,
            areas: [area(0, 6, width, height - 6, 0), area(width - 1, height - 1, 1, 1, 639)],
        });
        assert.equal(levelWidth(level), width);
        assert.equal(levelHeight(level), height);
        assert.equal(level.cachedChunks, 0);
        assert.equal(visualTileAt(level, width - 1, height - 1), 639);
        for (let i = 0; i < CACHE_SIZE + 3; i++) {
            const d = i * CHUNK_SIZE;
            assert.ok(isSolidTile(level, width > height ? d : 0, width > height ? 6 : d + 6));
        }
        assert.equal(level.cachedChunks, CACHE_SIZE);
        assert.equal(visualTileAt(level, width - 1, height - 1), 639);
        assert.equal(visualTileAt(level, width - 2, height - 1), 0);
        assert.equal(visualTileAt(level, 0, 0), DEFAULT_SOLID_TILE);
        assert.equal(isSolidTile(level, width - 1, height), false);
        assert.equal(isSolidTile(level, width, 0), true);
        assert.equal(isSolidTile(level, 0, -1), false);
    }
});

test("Editor-Rundlauf erhält Flächen über Abschnittsgrenzen und Türidentität", () => {
    const input = {
        width: 1025,
        height: 65,
        spawn: [2, 3],
        areas: [area(31, 32, 994, 33, 0)],
        objects: [
            { id: "gate", type: "door", x: 32, y: 31 },
            { id: "lever", type: "switch", targetDoor: "gate", x: 31, y: 31 },
        ],
    };
    const exported = serializeLevel(parseDefinition(input));
    assert.deepEqual(serializeLevel(parseDefinition(exported)), exported);
    const level = build(exported);
    assert.equal(visualTileAt(level, 1024, 64), 0);
    assert.ok(isSolidTile(level, 32, 31));
    doorById(level, "gate").open = true;
    assert.equal(isSolidTile(level, 32, 31), false);
    assert.ok(isSolidTile(level, 32, 32));
});

test("Entfernte Wache simuliert weiter und Weltabzug bleibt unabhängig vom Terrain-Cache", async (t) => {
    const { game } = await setupGame(t);
    const level = build({
        width: 1000000,
        height: 40,
        spawn: [4.5, 10],
        areas: [area(0, 10, 1000000, 1, 12)],
        objects: [{ type: "guard", x: 900000, y: 9, id: "far", patrolTiles: 4 }],
    });
    game.levels[game.levelIndex] = level;
    const guard = levelGuards(level)[0];
    const start = guard.globalPos[0];
    const saved = captureWorld(game);
    for (let i = 0; i < 60; i++) updateGuards(game, FIXED_TIME_STEP);
    assert.notEqual(guard.globalPos[0], start);
    for (let i = 0; i < 100; i++) isSolidTile(level, i * CHUNK_SIZE, 10);
    assert.ok(restoreWorld(game, { levelIndex: game.levelIndex, id: null, contacts: [], snapshot: saved }));
    assert.equal(levelGuards(level)[0], guard);
    assert.equal(guard.globalPos[0], start);
    assert.deepEqual(captureWorld(game), saved);
});
