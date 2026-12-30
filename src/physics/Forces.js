export function addMetalImpulse(hero, x, y) {
    hero.vel[0] += x;
    hero.vel[1] += y;
    const speed = Math.hypot(hero.vel[0], hero.vel[1]);
    if (speed > hero.maxMetalSpeed) {
        hero.vel[0] = (hero.vel[0] / speed) * hero.maxMetalSpeed;
        hero.vel[1] = (hero.vel[1] / speed) * hero.maxMetalSpeed;
    }
}
