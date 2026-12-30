import { GUARD, TILE_SIZE } from "../../shared/config/config.js";

// Fußpunkt für Geländekollisionen, Körpermitte für den gemeinsamen Trefferbereich.
export function createGuard(object) {
    const guard = {
        stats: object,
        home: (object.x + 0.5) * TILE_SIZE,
        feet: (object.y + 1) * TILE_SIZE,
        patrol: object.patrolTiles * TILE_SIZE,
        size: GUARD.size,
        get x() {
            return this.globalPos[0];
        },
        get y() {
            return this.globalPos[1] - this.size[1] / 2;
        },
        receiveImpulse(dx) {
            this.recoil += dx;
            if (this.health === 0) {
                this.state = "dead";
                this.timer = 0;
            }
        },
    };
    resetGuard(guard);
    return guard;
}
export function resetGuard(g) {
    Object.assign(g, {
        globalPos: [g.home, g.feet],
        vx: 0,
        vy: 0,
        recoil: 0,
        metalVelocity: 0,
        armor: g.stats.armorMetal ? { metalAmount: g.stats.armorMetal } : null,
        weapon: g.stats.weaponMetal ? { metalAmount: g.stats.weaponMetal, held: true, size: [10, 10] } : null,
        unarmedSwing: false,
        health: g.stats.health,
        state: "patrol",
        direction: -1,
        timer: 0,
        flash: 0,
        lastDamage: 0,
    });
}
