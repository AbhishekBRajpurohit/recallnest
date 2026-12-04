import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Windows cannot deliver SIGTERM to a child process, so this runs elsewhere.
test(
  "server closes cleanly and exits 0 on SIGTERM",
  { skip: process.platform === "win32" },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "brain-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const child = spawn(process.execPath, ["server.js"], {
      env: {
        ...process.env,
        PORT: "0",
        DB_PATH: join(dir, "test.sqlite"),
        AI_ENABLED: "false",
        RESEND_API_KEY: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    t.after(() => child.kill());
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("startup timeout")), 10000);
      child.stdout.on("data", (x) => {
        if (/READY \d+/.test(String(x))) {
          clearTimeout(timer);
          resolve();
        }
      });
      child.once("exit", () => reject(Error("exited early")));
    });
    const exited = new Promise((resolve) =>
      child.once("exit", (code, signal) => resolve({ code, signal })),
    );
    child.kill("SIGTERM");
    const result = await Promise.race([
      exited,
      new Promise((_, reject) =>
        setTimeout(() => reject(Error("did not exit within 8s")), 8000),
      ),
    ]);
    assert.equal(result.code, 0);
  },
);
