export function updateSteel(arts, controls, deltaTime) {
    if (controls.storeSpeed && !controls.tapSpeed) {
        arts.steelMode = "storing";
        arts.steelReserve = Math.min(arts.steelMax, arts.steelReserve + 25 * deltaTime);
        if (arts.steelReserve >= arts.steelMax) arts.steelMode = "normal";
    } else if (controls.tapSpeed && !controls.storeSpeed && arts.steelReserve > 0) {
        arts.steelMode = "tapping";
        arts.steelReserve = Math.max(0, arts.steelReserve - 32 * deltaTime);
    } else {
        arts.steelMode = "normal";
    }
}
