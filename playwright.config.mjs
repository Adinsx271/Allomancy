import { defineConfig } from "@playwright/test";
import process from "node:process";

const port = Number(process.env.TEST_PORT ?? 4173);
const baseURL = "http://127.0.0.1:" + port;
export default defineConfig({
    testDir: "./tests/browser",
    use: {
        baseURL,
        launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    },
    webServer: {
        cwd: process.env.ALLOMANCY_STAGE,
        command: `python3 -m http.server ${port} --bind 127.0.0.1`,
        url: baseURL,
        stderr: "ignore",
    },
});
