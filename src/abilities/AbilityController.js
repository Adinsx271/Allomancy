export function updateMetalArts(hero, controls, deltaTime) {
    const arts = hero.metalArts;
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

    arts.pewterActive = controls.burnPewter && arts.pewterReserve > 0;
    if (arts.pewterActive) {
        arts.pewterReserve = Math.max(0, arts.pewterReserve - 11 * deltaTime);
    }
}
