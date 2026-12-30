import { getLevelMetadata } from "../world/LevelAccess.js";

// Flüchtiger Zustand einer Karte. Trefferlisten referenzieren stabile Objekt-IDs.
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
            flash,
            lastDamage,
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
            flash,
            lastDamage,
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
    const { meleeHits, ...player } = hero;
    const { ironReserve, steelReserve, pewterReserve } = hero.metalArts;
    return structuredClone({
        version: 1,
        player,
        meleeHits: Array.from(meleeHits, (target) => ids.get(target)),
        camera: game.camera,
        elapsedTime: game.elapsedTime,
        points: game.points,
        modes: game.input.abilityModes,
        fileName,
        resources: { health: hero.health, coinInventory, burn: hero.burn, ironReserve, steelReserve, pewterReserve },
        world,
        actors,
        coins,
    });
}

export function saveContact(game, touches) {
    const { checkpoints } = getLevelMetadata(game.currentLevel);
    if (!checkpoints.length) return;
    const contacts = new Set();
    let entered;
    for (const flag of checkpoints) {
        if (!touches(flag, game.hero)) continue;
        contacts.add(flag.id);
        if (!game.checkpointContacts?.has(flag.id)) entered = flag;
    }
    game.checkpointContacts = contacts;
    if (!entered) return;
    const snapshot = captureWorld(game);
    game.checkpoint = { levelIndex: game.levelIndex, id: entered.id, contacts: [...contacts], snapshot };
    for (const flag of checkpoints) flag.active = flag === entered;
}

export function restoreCheckpoint(game) {
    return !!game.checkpoint?.id && restoreWorld(game, game.checkpoint);
}

export function restoreWorld(game, saved) {
    if (!saved || saved.levelIndex !== game.levelIndex || saved.snapshot.version !== 1) return false;
    const { objects, guards, checkpoints, fileName } = getLevelMetadata(game.currentLevel);
    if (
        saved.snapshot.fileName !== fileName ||
        (saved.id !== null && !checkpoints.some((flag) => flag.id === saved.id))
    )
        return false;
    // Jeder Versuch bekommt eigene Arrays, Waffen und Trefferlisten.
    const data = structuredClone(saved.snapshot);
    const byId = new Map(objects.map((o) => [o.id, o]));
    const targets = new Map(guards.map((g) => [g.stats.id, g]));
    for (const o of data.world) {
        const live = byId.get(o.id);
        if (o.type === "training") {
            Object.assign(live.body, o.body);
            targets.set(o.id, live.body);
        } else if (o.type === "door") live.open = o.open;
        else live.active = o.active;
    }
    for (const { id, ...actor } of data.actors) Object.assign(targets.get(id), actor);
    const hits = (list) => new Set(list.map((id) => targets.get(id)));
    game.projectiles = data.coins.map((coin) => ({ ...coin, hits: hits(coin.hits) }));
    Object.assign(game.hero, data.player, { meleeHits: hits(data.meleeHits) });
    game.coinInventory = data.resources.coinInventory;
    game.elapsedTime = data.elapsedTime;
    game.points = data.points;
    Object.assign(game.camera, data.camera);
    Object.assign(game.input.abilityModes, data.modes);
    game.input.releaseMetalTarget();
    game.checkpointContacts = new Set(saved.contacts);
    for (const flag of checkpoints) flag.active = flag.id === (saved.checkpoint?.id ?? saved.id);
    return true;
}
