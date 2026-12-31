// Local-only integration preview. Production still calls the Worker directly.
// The proxy avoids adding localhost to the production Worker's CORS allowlist.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const upstream = "https://hypewave-games.grafensky0.workers.dev";
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css",
  ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json",
  ".png": "image/png", ".ttf": "font/ttf", ".otf": "font/otf"
};
createServer(async (request, response) => {
  try {
    if (request.method !== "GET") { response.writeHead(405).end(); return; }
    const url = new URL(request.url, "http://127.0.0.1:8081");
    if (url.pathname.startsWith("/__games/")) {
      const path = url.pathname.slice("/__games".length);
      if (path !== "/search" && !/^\/cover\/[a-zA-Z0-9_-]{1,80}$/.test(path)) {
        response.writeHead(404).end(); return;
      }
      const result = await fetch(upstream + path + url.search, { signal: AbortSignal.timeout(20_000) });
      response.writeHead(result.status, {
        "Content-Type": result.headers.get("Content-Type") || "application/octet-stream",
        "Cache-Control": "no-store"
      });
      response.end(Buffer.from(await result.arrayBuffer()));
      return;
    }
    const path = decodeURIComponent(url.pathname);
    const file = resolve(root, "." + path + (path.endsWith("/") ? "index.html" : ""));
    if (!file.startsWith(root + sep) || /(^|[\\/])\./.test(path) || path.includes("worker/")) {
      response.writeHead(404).end(); return;
    }
    let bytes = await readFile(file);
    if (file === resolve(root, "app.js")) {
      bytes = Buffer.from(bytes.toString().replace(`const API = "${upstream}"`, 'const API = "/__games"'));
    }
    response.writeHead(200, {
      "Content-Type": types[extname(file)] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    response.end(bytes);
  } catch (issue) {
    const missing = issue.code === "ENOENT" || issue.code === "EISDIR";
    if (!response.headersSent) response.writeHead(missing ? 404 : 502);
    response.end(missing ? "Not found" : "Local preview unavailable");
  }
}).listen(8081, "127.0.0.1", () => console.log("Preview: http://127.0.0.1:8081/"));
