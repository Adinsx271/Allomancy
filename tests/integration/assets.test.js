import test from "node:test";
import assert from "node:assert/strict";
import { auditAssets } from "../../tools/audit-assets.mjs";

test("Spiel und Editor referenzieren vorhandene Medien und keine Arbeitsarchive", () => {
    const { missing, runtime, extra } = auditAssets();
    assert.deepEqual(missing, []);
    const paths = new Set(runtime.map((item) => item.path));
    for (const required of [
        "assets/tilesets/Tileset.png",
        "assets/backgrounds/background.png",
        "assets/audio/music/moonlight.mp3",
    ])
        assert.ok(paths.has(required));
    for (const item of runtime) {
        assert.ok(item.bytes > 0);
        assert.doesNotMatch(item.path, /\.(zip|psd)$/i);
    }
    assert.ok(extra.some((item) => item.path === "assets/licenses/parallax-mountain.txt"));
});
