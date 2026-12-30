import { updateCoinContacts } from "../physics/Collision.js";
import { GAMEPLAY, TILE_SIZE } from "../../shared/config/config.js";
import { applyEquipmentForce, equipmentTargets } from "../entities/Equipment.js";
import { levelGuards, fixedMetalTargets, isSolidTile } from "../world/LevelAccess.js";

export const METAL_FORCE = Object.freeze({
    nearCoinAcceleration: 1500,
    coinRangeAccelerationLoss: 630,
    maxCoinSpeed: 850,
    heroMass: 60,
});

// Zielnummern gelten nur für ein einzelnes Bild. Nach Tod oder Aufnahme zählt die Objektidentität.
function identity(t) {
    return t.coin ?? t.item ?? t.object;
}
export function snapshotTargets(game) {
    return game.selectedMetalIndices.size ? getMetalTargets(game).map(identity) : null;
}
export function reconcileTargets(game, previous) {
    if (!previous) return;
    const next = new Map(getMetalTargets(game).map((t, i) => [identity(t), i]));
    function remap(indices) {
        const result = new Set();
        for (const i of indices) {
            const index = next.get(previous[i]);
            if (index !== undefined) result.add(index);
        }
        return result;
    }
    game.selectedMetalIndices = remap(game.selectedMetalIndices);
    game.activeMetalIndices = remap(game.activeMetalIndices);
}

// Erst alle wirksamen Ziele bestimmen. Ein Restvorrat verkürzt für alle denselben Schritt.
export function updateMetalInteraction(game, deltaTime) {
    const { hero, metalRange, activeMetalIndices } = game;
    activeMetalIndices.clear();
    const mode = getMetalMode(hero);
    const fuel = mode === "pull" ? "iron" : "steel";
    if (!mode || !game.input.pointerDown || !game.selectedMetalIndices.size || hero.burn[fuel] <= 0 || deltaTime <= 0)
        return;
    const targets = getMetalTargets(game);
    const free = [],
        gear = [];
    let ax = 0,
        ay = 0,
        hasAnchor = false;
    for (const index of game.selectedMetalIndices) {
        const target = targets[index];
        if (!target) continue;
        const { coin, position } = target;
        if (coin) {
            updateCoinContacts(coin, game.currentLevel, TILE_SIZE, isSolidTile);
            coin.pinnedThisStep = false;
        }
        if (coin && !isCoinAnchoredForForce(coin, hero, mode)) {
            const force = coinAcceleration(coin, hero, mode, metalRange);
            if (!force) continue;
            free.push({ coin, force });
        } else {
            const force = hero.metalAcceleration(
                position,
                mode,
                metalRange,
                target.item?.metalAmount ?? coin?.metalAmount ?? target.object?.metalAmount,
            );
            if (!force) continue;
            if (target.item) gear.push({ target, force });
            if (coin) coin.pinnedThisStep = true;
            hasAnchor = true;
            ax += force[0];
            ay += force[1];
        }
        activeMetalIndices.add(index);
    }
    if (!activeMetalIndices.size) return;
    const rate = GAMEPLAY.burnPerSecond * (1 + GAMEPLAY.extraTargetBurn * (activeMetalIndices.size - 1));
    const cost = Math.min(hero.burn[fuel], rate * deltaTime);
    const duration = cost / rate;
    hero.burn[fuel] -= cost;
    const mass = METAL_FORCE.heroMass * hero.getWeightMultiplier();
    for (const { target, force } of gear) applyEquipmentForce(target, -force[0] * mass, -force[1] * mass, duration);
    let dx = ax * duration,
        dy = ay * duration;
    for (const { coin, force } of free) {
        const { velocityX, velocityY } = coin;
        accelerateCoin(coin, force, duration);
        const ratio = coin.allomanticMass / (METAL_FORCE.heroMass * hero.getWeightMultiplier());
        dx -= (coin.velocityX - velocityX) * ratio;
        dy -= (coin.velocityY - velocityY) * ratio;
    }
    // Ankerlimit nur einmal auf die Summe anwenden. Freier Rückstoß bleibt ungekürzt.
    if (hasAnchor) hero.addMetalImpulse(dx, dy);
    else {
        hero.vel[0] += dx;
        hero.vel[1] += dy;
    }
}

export function getMetalTargets(game) {
    const fixedTargets = fixedMetalTargets(game.currentLevel);
    const coinTargets = game.projectiles.map((coin) => ({
        position: [coin.x, coin.y],
        type: "coin",
        coin,
    }));
    return [...fixedTargets, ...equipmentTargets(levelGuards(game.currentLevel)), ...coinTargets];
}

export function isCoinAnchoredForForce(coin, hero, mode) {
    if (!mode) return false;
    const heroCenterY = hero.globalPos[1] - hero.size[1] / 2;
    const deltaX = hero.globalPos[0] - coin.x;
    const deltaY = heroCenterY - coin.y;
    const distance = Math.hypot(deltaX, deltaY);
    if (distance < 1) return false;
    const sign = mode === "pull" ? 1 : -1;
    const coinForceX = (deltaX / distance) * sign;
    const coinForceY = (deltaY / distance) * sign;
    return Boolean(
        (coin.contactLeft && coinForceX < -0.05) ||
        (coin.contactRight && coinForceX > 0.05) ||
        (coin.contactFloor && coinForceY > 0.05) ||
        (coin.contactCeiling && coinForceY < -0.05),
    );
}

export function applyAllomancyToCoin(coin, hero, mode, deltaTime, range) {
    const force = coinAcceleration(coin, hero, mode, range);
    if (!force) return false;
    accelerateCoin(coin, force, deltaTime);
    return true;
}

function coinAcceleration(coin, hero, mode, range) {
    if (!mode) return null;
    const heroCenterY = hero.globalPos[1] - hero.size[1] / 2;
    let deltaX = hero.globalPos[0] - coin.x;
    let deltaY = heroCenterY - coin.y;
    const distance = Math.hypot(deltaX, deltaY);
    if (distance < 1 || distance > range) return null;
    deltaX /= distance;
    deltaY /= distance;
    const direction = mode === "pull" ? 1 : -1;
    const distanceRatio = distance / range;
    const acceleration =
        ((METAL_FORCE.nearCoinAcceleration - METAL_FORCE.coinRangeAccelerationLoss * distanceRatio) *
            (coin.metalAmount ?? 1)) /
        coin.allomanticMass;
    return [deltaX * direction * acceleration, deltaY * direction * acceleration];
}

function accelerateCoin(coin, force, deltaTime) {
    const before = Math.hypot(coin.velocityX, coin.velocityY);
    coin.velocityX += force[0] * deltaTime;
    coin.velocityY += force[1] * deltaTime;
    coin.allomancyActiveThisStep = true;
    const speed = Math.hypot(coin.velocityX, coin.velocityY);
    if (speed > METAL_FORCE.maxCoinSpeed) {
        coin.velocityX = (coin.velocityX / speed) * METAL_FORCE.maxCoinSpeed;
        coin.velocityY = (coin.velocityY / speed) * METAL_FORCE.maxCoinSpeed;
    }
    // Nur der Kraftschritt zählt. Gravitation und bloßes Markieren liefern keinen Bonus.
    const gain = Math.min(speed, METAL_FORCE.maxCoinSpeed) - before;
    coin.metalSpeedGain = Math.max(0, (coin.metalSpeedGain ?? 0) + gain);
    coin.resting = false;
}

export function drawMetalLinks(context, game) {
    const mode = getMetalMode(game.hero);
    if (!mode) return;
    const metals = getMetalTargets(game).map((target) => target.position);
    const centerX = game.hero.globalPos[0];
    const centerY = game.hero.globalPos[1] - game.hero.size[1] / 2;
    for (let index = 0; index < metals.length; index++) {
        const metal = metals[index];
        const distance = Math.hypot(metal[0] - centerX, metal[1] - centerY);
        const selected = game.selectedMetalIndices.has(index);
        const inRange = distance <= game.metalRange;
        context.save();
        context.globalAlpha = inRange ? (selected ? 1 : 0.38) : 0.1;
        context.strokeStyle = mode === "pull" ? "#52b7ff" : "#ff6f61";
        context.fillStyle = context.strokeStyle;
        context.lineWidth = game.activeMetalIndices.has(index) ? 4 : selected ? 2.5 : 1.5;
        context.beginPath();
        context.moveTo(centerX - game.camera.x, centerY - game.camera.y);
        context.lineTo(metal[0] - game.camera.x, metal[1] - game.camera.y);
        context.stroke();
        context.beginPath();
        context.arc(metal[0] - game.camera.x, metal[1] - game.camera.y, selected ? 9 : 5, 0, Math.PI * 2);
        context.fill();
        context.restore();
    }
}

export function getMetalMode(hero) {
    if (hero.inputFlags.pullMetal) return "pull";
    if (hero.inputFlags.pushMetal) return "push";
    return null;
}
