import { chromium } from "@playwright/test";
import { strict as assert } from "node:assert";
import process from "node:process";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { URL, fileURLToPath } from "node:url";
const server = spawn("python3", ["-u", "-m", "http.server", "0", "--bind", "127.0.0.1"], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    stdio: ["ignore", "pipe", "ignore"],
});
let browser;
try {
    const [line] = await once(server.stdout, "data");
    const port = /port (\d+)/.exec(String(line))[1];
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
    const page = await browser.newPage();
    const cdp = await page.context().newCDPSession(page);
    await page.goto("http://127.0.0.1:" + port + "/?test=gear");
    await page.locator("#options").waitFor();
    await page.keyboard.press("Enter");
    for (let round = 0; round <= 6; round++) {
        if (round) {
            await page.evaluate(() => {
                globalThis.gaps = [];
                let last;
                function frame(t) {
                    if (last) globalThis.gaps.push(t - last);
                    last = t;
                    globalThis.frameId = globalThis.requestAnimationFrame(frame);
                }
                globalThis.frameId = globalThis.requestAnimationFrame(frame);
            });
            for (let i = 0; i < 5; i++) {
                await page.keyboard.press("r");
                await page.keyboard.down("d");
                await page.waitForTimeout(550);
                await page.keyboard.press("Space");
                await page.waitForTimeout(500);
                await page.keyboard.press("f");
                await page.keyboard.up("d");
                await page.waitForTimeout(950);
                await page.keyboard.press("w");
                await page.waitForTimeout(1000);
            }
        }
        const gaps = await page.evaluate(() => {
            globalThis.cancelAnimationFrame(globalThis.frameId);
            return globalThis.gaps ?? [];
        });
        gaps.sort((a, b) => a - b);
        if (round) assert.ok(gaps.length);
        await cdp.send("HeapProfiler.collectGarbage");
        const { usedSize } = await cdp.send("Runtime.getHeapUsage");
        const { nodes, jsEventListeners } = await cdp.send("Memory.getDOMCounters");
        process.stdout.write(
            JSON.stringify({
                round,
                usedSize,
                nodes,
                jsEventListeners,
                frames: gaps.length,
                p95: gaps[Math.floor(gaps.length * 0.95)],
            }) + "\n",
        );
        assert.equal((await page.pageErrors()).length, 0);
    }
} finally {
    server.kill();
    await browser?.close();
}
