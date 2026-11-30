import test from "node:test";
import assert from "node:assert/strict";
import { start } from "./health.test.js";

test("responses carry hardening headers and API data is never cached", async (t) => {
    const base = await start(t);
    const api = await fetch(base + "/api/health");
    assert.equal(api.headers.get("cache-control"), "no-store");
    for (const res of [api, await fetch(base + "/")]) {
        assert.equal(res.headers.get("x-content-type-options"), "nosniff");
        assert.equal(res.headers.get("referrer-policy"), "no-referrer");
        assert.equal(res.headers.get("cross-origin-opener-policy"), "same-origin");
        assert.match(res.headers.get("permissions-policy"), /camera=\(\)/);
        assert.match(res.headers.get("content-security-policy"), /script-src 'self'/);
    }
});

test("the app shell is served as HTML and cannot be path-traversed", async (t) => {
    const base = await start(t);
    const home = await fetch(base + "/");
    assert.equal(home.status, 200);
    assert.match(home.headers.get("content-type"), /text\/html/);
    const escape = await fetch(base + "/..%2fserver.js");
    assert.ok([403, 404].includes(escape.status));
});