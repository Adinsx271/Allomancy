export function metalAcceleration(hero, target, mode, range, metalAmount = 1) {
    if (!target || !mode) return null;
    const centerY = hero.globalPos[1] - hero.size[1] / 2;
    let deltaX = target[0] - hero.globalPos[0];
    let deltaY = target[1] - centerY;
    const distance = Math.hypot(deltaX, deltaY);
    if (distance < 24 || distance > range) return null;
    deltaX /= distance;
    deltaY /= distance;
    const direction = mode === "pull" ? 1 : -1;
    const distanceRatio = distance / range;
    const reducedDistancePenalty = 780 * 0.7 * distanceRatio;
    const acceleration = ((1300 - reducedDistancePenalty) * metalAmount) / hero.getWeightMultiplier();
    return [deltaX * direction * acceleration, deltaY * direction * acceleration];
}
