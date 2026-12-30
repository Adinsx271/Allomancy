export function updateAnimation(hero, deltaTime) {
    let state = "idle";
    if (hero.ledgeClimb) state = "climb";
    else if (hero.attackTime > 0) state = hero.attackType === "ranged" ? "coinThrow" : "attack";
    else if (hero.isCrouching) state = "crouch";
    else if (!hero.isGrounded) state = "jump";
    else if (Math.abs(hero.vel[0]) > 15) state = "run";
    if (state !== hero.animation.state) hero.animation = { state, frame: 0, elapsed: 0 };
    const frameCounts = { idle: 4, run: 6, jump: 4, attack: 5, coinThrow: 5, crouch: 1, climb: 4 };
    const frameDurations = {
        idle: 0.16,
        run: 0.09,
        jump: 0.12,
        attack: 0.08,
        coinThrow: (hero.attackDuration * hero.getSpeedMultiplier()) / frameCounts.coinThrow,
        crouch: 1,
        climb: 0.095,
    };
    hero.animation.elapsed += deltaTime;
    if (hero.animation.elapsed >= frameDurations[state]) {
        hero.animation.elapsed %= frameDurations[state];
        const nextFrame = hero.animation.frame + 1;
        hero.animation.frame = ["attack", "coinThrow"].includes(state)
            ? Math.min(nextFrame, frameCounts[state] - 1)
            : nextFrame % frameCounts[state];
    }
}
