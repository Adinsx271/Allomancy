import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import process from "node:process";
import { auditAssets } from "./audit-assets.mjs";
import { URL, fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const { missing, runtime } = auditAssets();
if (missing.length) throw Error(missing.join(", "));
const files = [
    "index.html",
    "styles.css",
    "assets/parallax_mountain_pack/license.txt",
    ...runtime.map((a) => a.path),
    ...readdirSync(".").filter((f) => f.endsWith(".js") && f !== "eslint.config.js"),
];
for (const folder of ["levels", "simulation", "level-editor"]) {
    for (const f of readdirSync(folder, { recursive: true })) {
        if (/\.(js|css|html|json)$/.test(f)) files.push(join(folder, f));
    }
}
const dir = mkdtempSync(join(tmpdir(), "allomancy-"));
try {
    for (const file of files) {
        const out = join(dir, file);
        mkdirSync(dirname(out), { recursive: true });
        copyFileSync(file, out);
    }
    process.stdout.write(files.length + " Dateien im temporären Testpaket\n");
    const result = spawnSync(
        process.execPath,
        ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)],
        { stdio: "inherit", env: { ...process.env, ALLOMANCY_STAGE: dir } },
    );
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
} finally {
    rmSync(dir, { recursive: true, force: true });
}
