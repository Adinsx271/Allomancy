// Gemeinsames Symbol für Spiel und Editor, in lokalen 32er-Koordinaten.
export function drawVial(context, x, y, size) {
    context.save();
    context.translate(x, y);
    context.scale(size / 32, size / 32);
    context.fillStyle = "#193246";
    context.fillRect(10, 4, 12, 12);
    context.fillRect(6, 12, 20, 17);
    context.fillStyle = "#c3faff";
    context.fillRect(12, 6, 8, 10);
    context.fillRect(8, 14, 16, 13);
    context.fillStyle = "#137c85";
    context.fillRect(10, 17, 12, 8);
    context.fillStyle = "#61f4db";
    context.fillRect(10, 17, 12, 2);
    context.fillStyle = "#ffca78";
    context.fillRect(11, 3, 10, 4);
    context.restore();
}
