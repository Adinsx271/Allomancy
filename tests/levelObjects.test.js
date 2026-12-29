import test from "node:test";
import assert from "node:assert/strict";
import { currentLevel } from "../gameRuntime.js";
import { getLevelMetadata, updateLevelObjects } from "../level.js";
import { setupGame } from "./gameFixture.js";

for (const hazardFirst of [true, false]) {
    test(`Schalter und Gefahr beim selben Kontakt, Gefahr ${hazardFirst ? "zuerst" : "zuletzt"}`, async (t) => {
        const objects = [
            { id: "hazard", type: "hazard", x: 4, y: 9, damage: 10 },
            { id: "switch", type: "switch", x: 4, y: 8, targetDoor: "door" },
            { id: "door", type: "door", x: 8, y: 9 },
        ];
        const { game, hero, step, press } = await setupGame(t, { objects: hazardFirst ? objects : objects.reverse() });
        const find = (type) => getLevelMetadata(currentLevel).objects.find((o) => o.type === type);
        step();
        assert.equal(hero.health, hero.maxHealth - 10);
        assert.equal(find("switch").active, true);
        assert.equal(find("door").open, true);
        updateLevelObjects(game);
        assert.equal(hero.health, hero.maxHealth - 10);
        press("KeyR");
        assert.equal(find("switch").active, false);
        assert.equal(find("door").open, false);
    });
}
test("Laufende Schadenssperre blockiert keinen Schalter", async (t) => {
    const { hero, step } = await setupGame(t, {
        objects: [
            { type: "hazard", x: 4, y: 9, damage: 10 },
            { type: "switch", x: 4, y: 8, targetDoor: "door" },
            { id: "door", type: "door", x: 8, y: 9 },
        ],
    });
    hero.damageCooldown = 1;
    step();
    assert.equal(hero.health, hero.maxHealth);
    assert.equal(getLevelMetadata(currentLevel).objects.find((o) => o.id === "door").open, true);
});
test("Tödlicher Kontakt beendet den Versuch auch in Ausgangsnähe", async (t) => {
    const { game, step } = await setupGame(t, {
        objects: [
            { type: "goal", x: 4, y: 8 },
            { type: "hazard", x: 4, y: 9, damage: 1000 },
        ],
    });
    step();
    assert.equal(game.state, "gameOver");
});
