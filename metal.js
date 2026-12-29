import { updateCoinContacts } from "./collisions.js";
import { GAMEPLAY, TILE_SIZE } from "./gameConfig.js";
import { fixedMetalTargets, isSolidTile } from "./levelAccess.js";

export const METAL_FORCE = Object.freeze({
    nearCoinAcceleration: 1500,
    coinRangeAccelerationLoss: 630,
    maxCoinSpeed: 850,
    heroMass: 60,
});

export function selectMetalTarget(game, index) {
    if (game.selectedMetalIndex !== index || index === null) game.metalActive = false;
    game.selectedMetalIndex = index;
}

// Feste Ziele stehen vor den Münzen. Beim Einsammeln bleibt die Objektidentität maßgeblich.
export function reconcileCoinTarget(game, previousCoins) {
    if (game.selectedMetalIndex === null) return;
    const offset = fixedMetalTargets(game.currentLevel).length;
    const oldIndex = game.selectedMetalIndex - offset;
    if (oldIndex < 0) return;
    const newIndex = game.projectiles.indexOf(previousCoins[oldIndex]);
    if (newIndex === -1) selectMetalTarget(game, null);
    else game.selectedMetalIndex = offset + newIndex;
}

export function updateMetalInteraction(game, deltaTime) {
    const mode = getMetalMode(game.hero);
    const fuel = mode === "pull" ? "iron" : "steel";
    const burn = game.hero.burn;
    game.metalActive = false;
    if (!mode || !game.input.pointerDown || game.selectedMetalIndex === null || burn[fuel] <= 0 || deltaTime <= 0)
        return;
    const cost = Math.min(burn[fuel], GAMEPLAY.burnPerSecond * deltaTime);
    applySelectedForce(game, mode, cost / GAMEPLAY.burnPerSecond);
    if (game.metalActive) burn[fuel] -= cost;
}

function applySelectedForce(game, mode, deltaTime) {
    const metalTargets = getMetalTargets(game);
    const selectedTarget = metalTargets[game.selectedMetalIndex];
    if (selectedTarget?.type === "coin") {
        // Türen können sich seit dem letzten Projektilschritt geöffnet haben.
        updateCoinContacts(selectedTarget.coin, game.currentLevel, TILE_SIZE, isSolidTile);
        selectedTarget.coin.pinnedThisStep = false;
        if (isCoinAnchoredForForce(selectedTarget.coin, game.hero, mode)) {
            game.metalActive = game.hero.applyMetalForce(
                selectedTarget.position,
                mode,
                deltaTime,
                game.metalRange,
                selectedTarget.coin.metalAmount,
            );
            selectedTarget.coin.pinnedThisStep = game.metalActive;
        } else {
            const coin = selectedTarget.coin;
            const { velocityX, velocityY } = coin;
            game.metalActive = applyAllomancyToCoin(coin, game.hero, mode, deltaTime, game.metalRange);
            if (game.metalActive) {
                // Gegenimpuls aus der tatsächlichen Geschwindigkeitsänderung nach dem Tempolimit.
                const ratio = coin.allomanticMass / (METAL_FORCE.heroMass * game.hero.getWeightMultiplier());
                game.hero.vel[0] -= (coin.velocityX - velocityX) * ratio;
                game.hero.vel[1] -= (coin.velocityY - velocityY) * ratio;
            }
        }
        return;
    }
    game.metalActive = game.hero.applyMetalForce(selectedTarget?.position, mode, deltaTime, game.metalRange);
}

export function getMetalTargets(game) {
    const fixedTargets = fixedMetalTargets(game.currentLevel);
    const coinTargets = game.projectiles.map((coin) => ({
        position: [coin.x, coin.y],
        type: "coin",
        coin,
    }));
    return [...fixedTargets, ...coinTargets];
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
    if (!mode) return false;
    const heroCenterY = hero.globalPos[1] - hero.size[1] / 2;
    let deltaX = hero.globalPos[0] - coin.x;
    let deltaY = heroCenterY - coin.y;
    const distance = Math.hypot(deltaX, deltaY);
    if (distance < 1 || distance > range) return false;
    deltaX /= distance;
    deltaY /= distance;
    const direction = mode === "pull" ? 1 : -1;
    const distanceRatio = distance / range;
    const acceleration =
        ((METAL_FORCE.nearCoinAcceleration - METAL_FORCE.coinRangeAccelerationLoss * distanceRatio) *
            (coin.metalAmount ?? 1)) /
        coin.allomanticMass;
    coin.velocityX += deltaX * direction * acceleration * deltaTime;
    coin.velocityY += deltaY * direction * acceleration * deltaTime;
    coin.allomancyActiveThisStep = true;
    const speed = Math.hypot(coin.velocityX, coin.velocityY);
    if (speed > METAL_FORCE.maxCoinSpeed) {
        coin.velocityX = (coin.velocityX / speed) * METAL_FORCE.maxCoinSpeed;
        coin.velocityY = (coin.velocityY / speed) * METAL_FORCE.maxCoinSpeed;
    }
    coin.resting = false;
    return true;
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
        const selected = index === game.selectedMetalIndex;
        const inRange = distance <= game.metalRange;
        context.save();
        context.globalAlpha = inRange ? (selected ? 1 : 0.38) : 0.1;
        context.strokeStyle = mode === "pull" ? "#52b7ff" : "#ff6f61";
        context.fillStyle = context.strokeStyle;
        context.lineWidth = selected ? 4 : 1.5;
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
