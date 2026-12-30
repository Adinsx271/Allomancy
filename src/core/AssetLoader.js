export const canvas = document.getElementById("main_screen");
export const context = canvas.getContext("2d");
export const tiles = document.getElementById("tiles");
export const titleScreen = document.getElementById("title-screen");
export const layers = [
    document.getElementById("parallax-mountain-bg"),
    document.getElementById("parallax-mountain-montain-far"),
    document.getElementById("parallax-mountain-mountains"),
    document.getElementById("parallax-mountain-trees"),
    document.getElementById("parallax-mountain-foreground-trees"),
];
export const heroSprites = {};
for (const state of ["idle", "run", "jump", "attack", "crouch", "hurt"]) {
    for (const direction of ["left", "right"]) {
        heroSprites[`${state}-${direction}`] = document.getElementById(`hero-${state}-${direction}`);
    }
}
for (const direction of ["left", "right"]) {
    heroSprites[`coinThrow-${direction}`] = document.getElementById(`hero-coin-throw-${direction}`);
}

export const audioElement = document.getElementById("theAudio");
