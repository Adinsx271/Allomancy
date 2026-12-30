export function getMetalMode(hero) {
    if (hero.inputFlags.pullMetal) return "pull";
    if (hero.inputFlags.pushMetal) return "push";
    return null;
}
