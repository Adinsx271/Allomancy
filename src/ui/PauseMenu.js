import { SCREEN_HEIGHT, SCREEN_WIDTH } from "../../shared/config/config.js";
export function renderMessageOverlay(context, title, subtitle) {
    context.fillStyle = "rgba(5, 7, 13, 0.72)";
    context.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    context.textAlign = "center";
    context.fillStyle = "white";
    context.font = "bold 46px Georgia, serif";
    context.fillText(title, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 - 12);
    context.fillStyle = "#f7e36d";
    context.font = "20px system-ui, sans-serif";
    context.fillText(subtitle, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 38);
    context.textAlign = "start";
}
