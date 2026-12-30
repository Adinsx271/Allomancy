export function updatePewter(arts, controls, deltaTime) {
    arts.pewterActive = controls.burnPewter && arts.pewterReserve > 0;
    if (arts.pewterActive) {
        arts.pewterReserve = Math.max(0, arts.pewterReserve - 11 * deltaTime);
    }
}
