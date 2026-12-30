import { getLevelMetadata } from "../levelAccess.js";

// Datenabzug für Regressionstests. Kein Laden, automatisches Speichern oder Respawn.
export function captureWorld(game) {
    const { hero, coinInventory, projectiles } = game;
    const { fileName, objects, guards } = getLevelMetadata(game.currentLevel);
    const ids = new Map(guards.map((g) => [g, g.stats.id]));
    const world = [];
    for (const o of objects) {
        const { id, type } = o;
        if (type === "training") {
            ids.set(o.body, id);
            world.push({ id, type, body: o.body });
        } else if (type === "door") world.push({ id, type, open: o.open });
        else if (type === "switch" || type === "vial") world.push({ id, type, active: o.active });
    }
    const actors = guards.map(
        ({
            stats,
            globalPos,
            health,
            vx,
            vy,
            recoil,
            metalVelocity,
            state,
            direction,
            timer,
            unarmedSwing,
            weapon,
        }) => ({
            id: stats.id,
            globalPos,
            health,
            vx,
            vy,
            recoil,
            metalVelocity,
            state,
            direction,
            timer,
            unarmedSwing,
            weapon,
        }),
    );
    const coins = projectiles.map(({ hits, ...coin }) => ({
        ...coin,
        hits: Array.from(hits, (target) => {
            if (!ids.has(target)) throw new Error("Münztreffer ohne gültiges Levelobjekt.");
            return ids.get(target);
        }),
    }));
    const { ironReserve, steelReserve, pewterReserve } = hero.metalArts;
    return structuredClone({
        version: 1,
        fileName,
        resources: { health: hero.health, coinInventory, burn: hero.burn, ironReserve, steelReserve, pewterReserve },
        world,
        actors,
        coins,
    });
}
