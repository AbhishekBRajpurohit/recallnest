// Syntax-check every JavaScript file with `node --check` (no dependencies).
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const skip = new Set(["node_modules", ".git", "data", "coverage"]);
const files = [];
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.(js|mjs)$/.test(entry.name)) files.push(path);
  }
}
walk(".");

let failed = 0;
for (const file of files.sort()) {
  const run = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (run.status !== 0) {
    failed++;
    console.error(`✖ ${file}\n${run.stderr}`);
  }
}
console.log(`${files.length - failed}/${files.length} files passed the syntax check`);
process.exit(failed ? 1 : 0);
