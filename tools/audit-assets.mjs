import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { URL, fileURLToPath } from "node:url";
import process from "node:process";

const root = new URL("../", import.meta.url);
function inventory() {
    const base = new URL("assets/", root);
    const names = readdirSync(base, { recursive: true })
        .filter((name) => statSync(new URL(name, base)).isFile())
        .sort();
    return names.map((name) => {
        const data = readFileSync(new URL(name, base));
        return { path: "assets/" + name, bytes: data.length, sha256: createHash("sha256").update(data).digest("hex") };
    });
}
export function auditAssets() {
    const files = inventory();
    const html = readFileSync(new URL("index.html", root), "utf8");
    const editor = readFileSync(new URL("level-editor/editor.js", root), "utf8");
    const required = new Set(
        [...html.matchAll(/src="(assets\/[^"]+)"/g), ...editor.matchAll(/"\.\.\/(assets\/[^"]+)"/g)].map((m) => m[1]),
    );
    const missing = [...required].filter((path) => !files.some((f) => f.path === path));
    const runtime = files.filter((f) => required.has(f.path));
    const extra = files.filter((f) => !required.has(f.path));
    return { missing, runtime, extra };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const report = auditAssets();
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.missing.length) process.exitCode = 1;
}
