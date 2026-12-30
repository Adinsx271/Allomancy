import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("alle Browser-Skripte sind syntaktisch gültig", () => {
    const projectRoot = path.join(__dirname, "../..");
    for (const directory of ["src", "shared", "level-editor"]) {
        const folder = path.join(projectRoot, directory);
        for (const file of fs.readdirSync(folder, { recursive: true })) {
            if (file.endsWith(".js")) execFileSync(process.execPath, ["--check", path.join(folder, file)]);
        }
    }
});
