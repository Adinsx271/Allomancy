import { defineConfig } from "@playwright/test";
import process from "node:process";

const baseURL = "http://127.0.0.1:4173";
export default defineConfig({
    testDir: "./tests/browser",
    use: {
        baseURL,
        launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    },
    webServer: {
        cwd: process.env.ALLOMANCY_STAGE,
        command: "python3 -m http.server 4173 --bind 127.0.0.1",
        url: baseURL,
        stderr: "ignore",
    },
});
