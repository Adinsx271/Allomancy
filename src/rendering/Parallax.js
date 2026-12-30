import { SCREEN_HEIGHT, SCREEN_WIDTH } from "../../shared/config/config.js";
export function drawParallax(context, layers, cameraX, cameraY) {
    context.drawImage(layers[0], 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    for (let index = 1; index < layers.length; index++) {
        const parallaxX = -((cameraX * (0.015 * Math.pow(2, index))) % SCREEN_WIDTH);
        const parallaxY = -cameraY * (0.015 * index);
        context.drawImage(layers[index], parallaxX, parallaxY, SCREEN_WIDTH, SCREEN_HEIGHT);
        context.drawImage(layers[index], parallaxX + SCREEN_WIDTH, parallaxY, SCREEN_WIDTH, SCREEN_HEIGHT);
    }
}
