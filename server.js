import http from "node:http";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { extname, resolve, sep } from "node:path";
const routes = [];
export function route(method, pattern, handler) {
  routes.push({ method, pattern, handler });
}
export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}
export async function body(req) {
  let data = "";
  for await (const part of req) {
    data += part;
    if (Buffer.byteLength(data) > 1_000_000) fail(413, "Request too large");
  }
  try {
    const value = data ? JSON.parse(data) : {};
    if (!value || typeof value !== "object" || Array.isArray(value))
      fail(400, "JSON object required");
    return value;
  } catch {
    fail(400, "Invalid JSON object");
  }
}
export function json(res, value, status = 200) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(value));
}
const publicRoot = resolve("public");
const gzipCache = new Map(); // etag -> compressed bytes, so each file is gzipped once
const { version } = JSON.parse(
  await readFile(new URL("./package.json", import.meta.url), "utf8"),
);
route("GET", /^\/api\/health$/, async (c) =>
  json(c.res, { ok: true, version }),
);
// Feature modules register routes here.
const { authenticate } = await import("./src/auth.js");
(await import("./src/auth.js")).register({ route, json, body, fail });
(await import("./src/notes.js")).register({ route, json, body, fail });
(await import("./src/search.js")).register({ route, json, body, fail });
(await import("./src/sync.js")).register({ route, json, body, fail });
(await import("./src/sharing.js")).register({ route, json, body, fail });
(await import("./src/ai.js")).register({ route, json, body, fail });
(await import("./src/semantic.js")).register({ route, json, body, fail });
(await import("./src/digest.js")).register({ route, json, body, fail });
// Optional access log (LOG_REQUESTS=true): method, path, status and time.
// Query strings are dropped and long token-like segments are masked so share
// links and ids never end up in the log.
const logRequests = process.env.LOG_REQUESTS === "true";
function logPath(rawUrl) {
  return new URL(rawUrl, "http://localhost").pathname.replace(
    /[A-Za-z0-9_-]{20,}/g,
    ":id",
  );
}
const server = http.createServer(async (req, res) => {
  if (logRequests) {
    const started = performance.now();
    res.on("finish", () =>
      console.log(
        `${new Date().toISOString()} ${req.method} ${logPath(req.url)} ${res.statusCode} ${Math.round(performance.now() - started)}ms`,
      ),
    );
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  );
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  );
  try {
    const url = new URL(req.url, "http://localhost");
    if (!["GET", "HEAD"].includes(req.method)) {
      const allowed = process.env.APP_ORIGIN || "http://localhost:3000";
      if (req.headers.origin && req.headers.origin !== allowed)
        fail(403, "Origin denied");
      if (!req.headers["content-type"]?.startsWith("application/json"))
        fail(415, "Use application/json");
    }
    let user = 0;
    if (
      url.pathname.startsWith("/api/") &&
      !(
        req.method === "GET" &&
        (url.pathname.startsWith("/api/shared/") ||
          url.pathname === "/api/public")
      ) &&
      !["/api/health", "/api/auth/login", "/api/auth/register"].includes(
        url.pathname,
      )
    ) {
      user = authenticate(req);
      if (!user) fail(401, "Please sign in");
    }
    for (const r of routes) {
      const match = url.pathname.match(r.pattern);
      if (r.method === req.method && match) {
        await r.handler({ req, res, url, match, user });
        return;
      }
    }
    if (url.pathname.startsWith("/api/")) fail(404, "API route not found");
    if (!["GET", "HEAD"].includes(req.method)) fail(405, "Method not allowed");
    const path = resolve(
      publicRoot,
      "." +
        decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname),
    );
    if (!path.startsWith(publicRoot + sep)) fail(403, "Path denied");
    let file;
    try {
      file = await readFile(path);
    } catch {
      fail(404, "File not found");
    }
    const mime = {
      ".html": "text/html",
      ".js": "text/javascript",
      ".css": "text/css",
      ".json": "application/json",
      ".svg": "image/svg+xml",
      ".png": "image/png",
      ".ico": "image/x-icon",
      ".webmanifest": "application/manifest+json",
      ".txt": "text/plain",
    };
    const etag = `W/"${createHash("sha1").update(file).digest("base64url").slice(0, 27)}"`;
    const known = (req.headers["if-none-match"] || "")
      .split(",")
      .map((tag) => tag.trim());
    if (known.includes(etag)) {
      // The browser already has this exact file: skip sending it again.
      res.writeHead(304, { ETag: etag, "Cache-Control": "no-cache" });
      res.end();
      return;
    }
    const type = mime[extname(path)] || "application/octet-stream";
    const headers = {
      "Content-Type": type,
      "Cache-Control": "no-cache",
      ETag: etag,
      Vary: "Accept-Encoding",
    };
    let payload = file;
    if (
      file.length > 1024 &&
      /^text\/|json|svg/.test(type) &&
      /\bgzip\b/.test(req.headers["accept-encoding"] || "")
    ) {
      if (!gzipCache.has(etag)) gzipCache.set(etag, gzipSync(file));
      payload = gzipCache.get(etag);
      headers["Content-Encoding"] = "gzip";
    }
    headers["Content-Length"] = payload.length;
    res.writeHead(200, headers);
    res.end(req.method === "HEAD" ? undefined : payload);
  } catch (e) {
    if (!res.headersSent)
      json(
        res,
        { error: e.status ? e.message : "Internal server error" },
        e.status || 500,
      );
    else res.end();
    if (!e.status) console.error(e);
  }
});
server.listen(
  Number(process.env.PORT ?? 3000),
  process.env.HOST || "127.0.0.1",
  () => console.log(`READY ${server.address().port}`),
);
const { db } = await import("./src/db.js");
let closing = false;
function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(`${signal} received, shutting down…`);
  server.close(() => {
    try {
      db.close(); // checkpoints the SQLite WAL so no data is left behind
    } catch {}
    process.exit(0);
  });
  server.closeIdleConnections();
  setTimeout(() => server.closeAllConnections(), 2000).unref();
  setTimeout(() => process.exit(1), 5000).unref();
}
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => shutdown(signal));
