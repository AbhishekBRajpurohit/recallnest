import test from "node:test";
import assert from "node:assert/strict";
import {
  backupDue,
  lastBackupAt,
  backupSnoozedUntil,
  markBackedUp,
  snoozeBackup,
} from "../public/local.js";

const DAY = 86_400_000;
const now = 1_800_000_000_000;

test("backupDue stays quiet for small workspaces", () => {
  assert.deepEqual(backupDue({ noteCount: 4, now }), { due: false, days: null });
  assert.deepEqual(backupDue({}), { due: false, days: null });
});

test("backupDue asks for a first backup once there are enough notes", () => {
  assert.deepEqual(backupDue({ noteCount: 5, now }), { due: true, days: null });
});

test("backupDue waits 14 days after a backup", () => {
  assert.deepEqual(backupDue({ noteCount: 20, lastBackup: now - 13 * DAY, now }), {
    due: false,
    days: 13,
  });
  assert.deepEqual(backupDue({ noteCount: 20, lastBackup: now - 14 * DAY, now }), {
    due: true,
    days: 14,
  });
  assert.equal(backupDue({ noteCount: 20, lastBackup: now - 3 * DAY, now, days: 2 }).due, true);
});

test("backupDue respects a snooze", () => {
  const snoozedUntil = now + 2 * DAY;
  assert.equal(backupDue({ noteCount: 20, snoozedUntil, now }).due, false);
  assert.equal(backupDue({ noteCount: 20, snoozedUntil, now: now + 3 * DAY }).due, true);
});

test("backup stamps are stored and read back, and survive missing storage", () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  try {
    assert.equal(lastBackupAt(), 0);
    markBackedUp(now);
    assert.equal(lastBackupAt(), now);
    snoozeBackup(7, now);
    assert.equal(backupSnoozedUntil(), now + 7 * DAY);
    delete globalThis.localStorage; // e.g. storage blocked: no crash, treated as never
    assert.equal(lastBackupAt(), 0);
    assert.doesNotThrow(() => markBackedUp(now));
  } finally {
    delete globalThis.localStorage;
  }
});
