import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

async function boot(t, extraEnv) {
  const dir = await mkdtemp(join(tmpdir(), "brain-"));
  const child = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      PORT: "0",
      DB_PATH: join(dir, "test.sqlite"),
      AI_ENABLED: "false",
      RESEND_API_KEY: "",
      ...extraEnv,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    child.kill();
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  });
  let logs = "";
  child.stdout.on("data", (x) => (logs += x));
  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("startup timeout\n" + logs)), 10000);
    const poll = setInterval(() => {
      const m = logs.match(/READY (\d+)/);
      if (m) {
        clearTimeout(timer);
        clearInterval(poll);
        resolve(m[1]);
      }
    }, 25);
    child.once("exit", () => reject(Error("exited early\n" + logs)));
  });
  return { base: "http://127.0.0.1:" + port, logs: () => logs };
}

async function waitFor(read, pattern) {
  for (let i = 0; i < 80; i++) {
    if (pattern.test(read())) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  assert.fail(`log never matched ${pattern}:\n${read()}`);
}

test("LOG_REQUESTS=true logs method, path, status and time, masking tokens", async (t) => {
  const { base, logs } = await boot(t, { LOG_REQUESTS: "true" });
  await fetch(base + "/api/health?secret=1");
  await fetch(base + "/shared/abcdefghijklmnopqrstuvwxyz0123456789");
  await waitFor(logs, /GET \/api\/health 200 \d+ms/);
  await waitFor(logs, /GET \/shared\/:id \d{3} \d+ms/);
  assert.doesNotMatch(logs(), /secret=1/);
  assert.doesNotMatch(logs(), /abcdefghijklmnopqrstuvwxyz/);
});

test("requests are not logged by default", async (t) => {
  const { base, logs } = await boot(t, { LOG_REQUESTS: "" });
  await fetch(base + "/api/health");
  await new Promise((r) => setTimeout(r, 300));
  assert.doesNotMatch(logs(), /GET \/api\/health/);
});
