export function updateIron(arts, controls, deltaTime) {
    if (controls.storeWeight && !controls.tapWeight) {
        arts.ironMode = "storing";
        arts.ironReserve = Math.min(arts.ironMax, arts.ironReserve + 20 * deltaTime);
        if (arts.ironReserve >= arts.ironMax) arts.ironMode = "normal";
    } else if (controls.tapWeight && !controls.storeWeight && arts.ironReserve > 0) {
        arts.ironMode = "tapping";
        arts.ironReserve = Math.max(0, arts.ironReserve - 25 * deltaTime);
    } else {
        arts.ironMode = "normal";
    }
}
