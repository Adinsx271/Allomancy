import { updateAnimation } from "./Animator.js";
import { HERO_SIZE, TILE_SIZE } from "../../shared/config/config.js";
import { isSpriteGrounded, moveSpriteWithTileCollisions } from "../physics/TileCollision.js";

const CROUCH_HEIGHT = Math.round(HERO_SIZE[1] * 0.6);
const CROUCH_SPEED_FACTOR = 0.5;
const SLIDE_FRICTION_FACTOR = 0.25;

export function updateCrouch(hero, requested, level) {
    if (requested && hero.isGrounded) {
        hero.isCrouching = true;
        hero.size[1] = CROUCH_HEIGHT;
    } else if (hero.isCrouching && hero.canOccupy(hero.globalPos[0], hero.globalPos[1], level, HERO_SIZE[1], 0)) {
        hero.isCrouching = false;
        hero.size[1] = HERO_SIZE[1];
    }
    if (hero.isCrouching) hero.jumpBufferTime = 0;
}

export function applyMovementInput(hero, direction, deltaTime) {
    hero.isRunning = direction !== 0;
    const speedMultiplier = hero.getSpeedMultiplier();
    const pewterMultiplier = hero.getPewterMultiplier();
    const maxSpeed =
        hero.maxRunningSpeed * speedMultiplier * pewterMultiplier * (hero.isCrouching ? CROUCH_SPEED_FACTOR : 1);
    const speed = Math.abs(hero.vel[0]);
    if (hero.isGrounded && hero.isCrouching && speed > maxSpeed) {
        // Der bestehende Impuls klingt auch bei gehaltener Lauftaste ab.
        const friction = hero.groundDeceleration * SLIDE_FRICTION_FACTOR * deltaTime;
        hero.vel[0] = Math.sign(hero.vel[0]) * Math.max(maxSpeed, speed - friction);
        return;
    }
    if (direction !== 0) {
        const control = hero.isGrounded ? 1 : hero.airControl;
        const acceleration = hero.runAcceleration * control * speedMultiplier * pewterMultiplier;
        hero.vel[0] += direction * acceleration * deltaTime;
        hero.vel[0] = Math.max(-maxSpeed, Math.min(maxSpeed, hero.vel[0]));
    } else if (hero.isGrounded) {
        const amount = hero.groundDeceleration * speedMultiplier * deltaTime;
        hero.vel[0] = Math.abs(hero.vel[0]) <= amount ? 0 : hero.vel[0] - Math.sign(hero.vel[0]) * amount;
    }
}

export function advanceHero(hero, deltaTime, level, gravity) {
    if (hero.ledgeClimb) {
        hero.updateLedgeClimb(deltaTime);
        updateAnimation(hero, deltaTime);
        return;
    }
    const weightGravity =
        hero.metalArts.ironMode === "storing" ? 0.84 : hero.metalArts.ironMode === "tapping" ? 1.18 : 1;
    hero.vel[1] += gravity * weightGravity * deltaTime;
    const distance = Math.max(Math.abs(hero.vel[0] * deltaTime), Math.abs(hero.vel[1] * deltaTime));
    const steps = Math.max(1, Math.ceil(distance / (TILE_SIZE / 3)));
    const stepTime = deltaTime / steps;
    for (let step = 0; step < steps; step++) {
        const collisions = moveSpriteWithTileCollisions(hero, hero.vel[0] * stepTime, hero.vel[1] * stepTime, level);
        if (hero.tryStartLedgeClimb(collisions, level, stepTime)) break;
        if ((collisions.left && hero.vel[0] < 0) || (collisions.right && hero.vel[0] > 0)) hero.vel[0] = 0;
        if (collisions.bottom && hero.vel[1] > 0) {
            hero.applyFallDamage(hero.vel[1]);
            hero.vel[1] = 0;
        } else if (collisions.top && hero.vel[1] < 0) {
            hero.vel[1] = 0;
        }
    }
    if (hero.ledgeClimb) {
        updateAnimation(hero, deltaTime);
        return;
    }
    hero.isGrounded = isSpriteGrounded(hero, level);
    if (hero.vel[0] !== 0) hero.looksRight = hero.vel[0] > 0;
    updateAnimation(hero, deltaTime * hero.getSpeedMultiplier());
}
