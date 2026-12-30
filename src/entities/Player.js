import { addMetalImpulse } from "../physics/Forces.js";
import { metalAcceleration } from "../abilities/allomancy/IronSteel.js";
import { updateCrouch, applyMovementInput, advanceHero } from "../components/Movement.js";
import { regenerateHealth, takeDamage, applyFallDamage } from "../combat/DamageSystem.js";
import { updateMetalArts } from "../abilities/AbilityController.js";
import { GAMEPLAY, HERO_SIZE, TILE_SIZE } from "../../shared/config/config.js";
import { isSolidTile } from "../world/World.js";
import { isSpriteGrounded } from "../physics/TileCollision.js";

export class Hero {
    constructor(x, y) {
        this.spawnPos = [x, y];
        this.globalPos = [x, y];
        this.renderPos = [0, 0];
        this.looksRight = true;
        this.vel = [0, 0];
        this.size = [...HERO_SIZE];
        this.runAcceleration = 900;
        this.airControl = 0.55;
        this.groundDeceleration = 1100;
        this.jumpSpeed = 345;
        this.maxRunningSpeed = 210;
        this.maxMetalSpeed = 560;
        this.isCrouching = false;
        this.isRunning = false;
        this.isGrounded = false;
        this.coyoteTime = 0;
        this.jumpBufferTime = 0;
        this.inputFlags = { pushMetal: false, pullMetal: false };
        this.attackType = null;
        this.attackTime = 0;
        this.meleeHits = new Set();
        this.attackDuration = 0;
        this.attackCooldown = 0;
        this.ledgeClimb = null;
        this.maxHealth = GAMEPLAY.maximumHealth;
        this.health = this.maxHealth;
        this.damageCooldown = 0;
        this.burn = { iron: GAMEPLAY.burnCapacity, steel: GAMEPLAY.burnCapacity };
        this.metalArts = {
            ironReserve: 50,
            ironMax: 100,
            ironMode: "normal",
            pewterReserve: 100,
            pewterMax: 100,
            pewterActive: false,
            steelReserve: 50,
            steelMax: 100,
            steelMode: "normal",
        };
        this.animation = { state: "idle", frame: 0, elapsed: 0 };
    }

    beginStep(deltaTime, level) {
        this.isGrounded = isSpriteGrounded(this, level);
        this.coyoteTime = this.isGrounded ? 0.1 : Math.max(0, this.coyoteTime - deltaTime);
        this.jumpBufferTime = Math.max(0, this.jumpBufferTime - deltaTime);
        this.attackCooldown = Math.max(0, this.attackCooldown - deltaTime);
        this.attackTime = Math.max(0, this.attackTime - deltaTime);
        this.damageCooldown = Math.max(0, this.damageCooldown - deltaTime);
        if (this.attackTime === 0) this.attackType = null;
    }

    queueJump() {
        this.jumpBufferTime = 0.12;
    }

    consumeBufferedJump() {
        if (this.jumpBufferTime <= 0 || this.coyoteTime <= 0) return;
        const weightJump =
            this.metalArts.ironMode === "storing" ? 1.18 : this.metalArts.ironMode === "tapping" ? 0.82 : 1;
        const speedJump = Math.sqrt(this.getSpeedMultiplier());
        this.vel[1] = -this.jumpSpeed * weightJump * speedJump * this.getPewterMultiplier();
        this.jumpBufferTime = 0;
        this.coyoteTime = 0;
        this.isGrounded = false;
    }

    cutJump() {
        if (this.vel[1] < -120) this.vel[1] *= 0.5;
    }

    startAttack(type) {
        if (this.attackCooldown > 0 || this.ledgeClimb) return false;
        const attackSpeed = this.getSpeedMultiplier() * this.getPewterMultiplier();
        this.meleeHits.clear();
        this.attackType = type;
        this.attackDuration = (type === "melee" ? 0.42 : 0.28) / attackSpeed;
        this.attackTime = this.attackDuration;
        this.attackCooldown = (type === "melee" ? 0.5 : 0.4) / attackSpeed;
        return true;
    }

    updateMetalArts(controls, deltaTime) {
        return updateMetalArts(this, controls, deltaTime);
    }

    getWeightMultiplier() {
        if (this.metalArts.ironMode === "storing") return 0.55;
        if (this.metalArts.ironMode === "tapping") return 1.9;
        return 1;
    }

    getSpeedMultiplier() {
        if (this.metalArts.steelMode === "storing") return 0.45;
        if (this.metalArts.steelMode === "tapping") return 1.75;
        return 1;
    }

    getPewterMultiplier() {
        return this.metalArts.pewterActive ? 1.22 : 1;
    }

    regenerateHealth(deltaTime) {
        return regenerateHealth(this, deltaTime);
    }

    takeDamage(amount, useCooldown = true) {
        return takeDamage(this, amount, useCooldown);
    }

    applyFallDamage(impactSpeed) {
        return applyFallDamage(this, impactSpeed);
    }

    updateCrouch(requested, level) {
        return updateCrouch(this, requested, level);
    }

    applyMovementInput(direction, deltaTime) {
        return applyMovementInput(this, direction, deltaTime);
    }

    metalAcceleration(target, mode, range, metalAmount = 1) {
        return metalAcceleration(this, target, mode, range, metalAmount);
    }
    applyMetalForce(target, mode, deltaTime, range, metalAmount = 1) {
        const force = this.metalAcceleration(target, mode, range, metalAmount);
        if (!force) return false;
        this.addMetalImpulse(force[0] * deltaTime, force[1] * deltaTime);
        return true;
    }

    addMetalImpulse(x, y) {
        return addMetalImpulse(this, x, y);
    }
    update(deltaTime, level, gravity) {
        return advanceHero(this, deltaTime, level, gravity);
    }

    tryStartLedgeClimb(collisions, level, stepTime) {
        if (this.vel[1] >= 0 || (!collisions.left && !collisions.right)) return false;
        const direction = collisions.right ? 1 : -1;
        if (Math.sign(this.vel[0]) !== direction) return false;
        const edgeColumn = Math.floor((this.globalPos[0] + direction * (this.size[0] / 2 + 1)) / TILE_SIZE);
        const heroTop = this.globalPos[1] - this.size[1];
        const edgeRow = Math.floor(heroTop / TILE_SIZE);
        if (!isSolidTile(level, edgeColumn, edgeRow)) return false;
        const edgeY = edgeRow * TILE_SIZE;
        const tolerance = TILE_SIZE * 0.2 + Math.abs(this.vel[1]) * stepTime;
        if (heroTop < edgeY || heroTop - edgeY > tolerance) return false;

        const targetX =
            direction > 0
                ? edgeColumn * TILE_SIZE + this.size[0] / 2 + 2
                : (edgeColumn + 1) * TILE_SIZE - this.size[0] / 2 - 2;
        if (!this.canOccupy(targetX, edgeY, level)) return false;
        this.ledgeClimb = {
            elapsed: 0,
            duration: 0.46,
            startX: this.globalPos[0],
            startY: this.globalPos[1],
            targetX,
            targetY: edgeY,
            edgeX: direction > 0 ? edgeColumn * TILE_SIZE : (edgeColumn + 1) * TILE_SIZE,
            edgeY,
            direction,
        };
        this.looksRight = direction > 0;
        this.vel[0] = 0;
        this.vel[1] = 0;
        this.attackType = null;
        this.attackTime = 0;
        return true;
    }

    canOccupy(centerX, feetY, level, height = this.size[1], inset = 2) {
        const firstColumn = Math.floor((centerX - this.size[0] / 2 + inset) / TILE_SIZE);
        const lastColumn = Math.ceil((centerX + this.size[0] / 2 - inset) / TILE_SIZE) - 1;
        const firstRow = Math.floor((feetY - height + inset) / TILE_SIZE);
        const lastRow = Math.ceil((feetY - inset) / TILE_SIZE) - 1;
        for (let row = firstRow; row <= lastRow; row++) {
            for (let column = firstColumn; column <= lastColumn; column++) {
                if (isSolidTile(level, column, row)) return false;
            }
        }
        return true;
    }

    updateLedgeClimb(deltaTime) {
        const climb = this.ledgeClimb;
        climb.elapsed = Math.min(climb.duration, climb.elapsed + deltaTime);
        const progress = climb.elapsed / climb.duration;
        const verticalProgress = Math.min(1, progress / 0.68);
        const horizontalProgress = Math.max(0, Math.min(1, (progress - 0.45) / 0.55));
        const verticalEase = verticalProgress * verticalProgress * (3 - 2 * verticalProgress);
        const horizontalEase = horizontalProgress * horizontalProgress * (3 - 2 * horizontalProgress);
        this.globalPos[0] = climb.startX + (climb.targetX - climb.startX) * horizontalEase;
        this.globalPos[1] = climb.startY + (climb.targetY - climb.startY) * verticalEase;
        this.vel[0] = 0;
        this.vel[1] = 0;
        if (progress >= 1) {
            this.ledgeClimb = null;
            this.isGrounded = true;
        }
    }

    adjustRenderPos(cameraX, cameraY) {
        this.renderPos[0] = this.globalPos[0] - cameraX;
        this.renderPos[1] = this.globalPos[1] - cameraY;
    }
}
