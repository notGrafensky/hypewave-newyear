import test from "node:test";
import assert from "node:assert/strict";
import { createWorker } from "./index.mjs";

const origin = "https://notgrafensky.github.io";
const env = {
  TWITCH_CLIENT_ID: "test-client-id",
  TWITCH_CLIENT_SECRET: "test-client-secret",
  ALLOWED_ORIGIN: origin
};
const base = "https://hypewave-games.grafensky0.workers.dev";
const request = (path, headers = {}) => new Request(base + path, { headers });
const tokenResponse = (value = "test-access-token") => Response.json({ access_token: value, expires_in: 3600 });
const gamesResponse = () => Response.json([
  {
    id: 113112, name: "Hades", slug: "hades", first_release_date: 1600300800,
    platforms: [{ name: "PC" }], cover: { image_id: "co-test_1" }
  },
  { id: 1, name: "No cover", slug: "no-cover" }
]);
function memoryCache() {
  const entries = new Map();
  return {
    async match(key) { return entries.get(key)?.clone(); },
    async put(key, value) { entries.set(key, value.clone()); }
  };
}

test("health exposes configuration presence, never credentials", async () => {
  const worker = createWorker();
  const missing = await worker.fetch(request("/health"));
  assert.equal((await missing.json()).configured, false);
  const response = await worker.fetch(request("/health"), env);
  const text = await response.text();
  assert.equal(JSON.parse(text).configured, true);
  assert.equal(text.includes(env.TWITCH_CLIENT_SECRET), false);
});

test("foreign origins are denied; preflight allows only the configured site", async () => {
  const worker = createWorker();
  const denied = await worker.fetch(request("/search?q=Hades", { Origin: "https://other.example" }), env);
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get("Access-Control-Allow-Origin"), null);
  const response = await worker.fetch(new Request(base + "/search", {
    method: "OPTIONS", headers: { Origin: origin }
  }), env);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
});

test("a repository path is not a valid ALLOWED_ORIGIN", async () => {
  const response = await createWorker().fetch(request("/health"), {
    ...env, ALLOWED_ORIGIN: origin + "/hypewave-newyear/"
  });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error.code, "CONFIGURATION_ERROR");
});

test("invalid queries and methods do not reach the provider", async () => {
  let calls = 0;
  const worker = createWorker({ fetcher: async () => { calls++; throw new Error(); } });
  for (const query of ["", "a", "x".repeat(81)]) {
    assert.equal((await worker.fetch(request("/search?q=" + query), env)).status, 400);
  }
  const response = await worker.fetch(new Request(base + "/search", { method: "POST" }), env);
  assert.equal(response.status, 405);
  assert.equal(calls, 0);
});

test("search escapes query syntax, caches results, preserves games without covers", async () => {
  const calls = [];
  const cache = memoryCache();
  const worker = createWorker({
    cacheProvider: () => cache,
    fetcher: async (url, options) => {
      calls.push({ url, options });
      return url.includes("oauth2") ? tokenResponse() : gamesResponse();
    }
  });
  const query = 'Hades"; limit 500; "';
  const response = await worker.fetch(request("/search?q=" + encodeURIComponent(query), { Origin: origin }), env);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
  assert.equal(data.games[0].year, 2020);
  assert.equal(data.games[0].coverUrl, base + "/cover/co-test_1");
  assert.equal(data.games[1].coverUrl, null);
  assert.ok(calls[1].options.body.startsWith(`search ${JSON.stringify(query)};`));
  assert.equal(calls[0].url.includes(env.TWITCH_CLIENT_SECRET), false);
  assert.ok(calls[0].options.body.includes("client_secret=test-client-secret"));
  assert.equal(calls[0].options.redirect, "manual");
  assert.equal(calls[1].options.redirect, "manual");
  await worker.fetch(request("/search?q=" + encodeURIComponent(query)), env);
  assert.equal(calls.length, 2);
  assert.equal(JSON.stringify(data).includes("test-access-token"), false);
});

test("concurrent searches share the token request", async () => {
  let authorizations = 0;
  const worker = createWorker({
    fetcher: async url => {
      if (url.includes("oauth2")) { authorizations++; return tokenResponse(); }
      return gamesResponse();
    }
  });
  const responses = await Promise.all(["Hades", "Doom", "Halo"].map(query =>
    worker.fetch(request("/search?q=" + query), env)
  ));
  assert.ok(responses.every(response => response.status === 200));
  assert.equal(authorizations, 1);
});

test("a rejected token is refreshed once", async () => {
  let authorizations = 0, queries = 0;
  const worker = createWorker({
    fetcher: async url => {
      if (url.includes("oauth2")) return tokenResponse(`test-token-${++authorizations}`);
      queries++;
      return queries === 1 ? new Response("", { status: 401 }) : gamesResponse();
    }
  });
  assert.equal((await worker.fetch(request("/search?q=Hades"), env)).status, 200);
  assert.equal(authorizations, 2);
  assert.equal(queries, 2);
});

test("IGDB requests are bounded per instance, and upstream 429 is safe", async () => {
  const worker = createWorker({
    fetcher: async url => url.includes("oauth2") ? tokenResponse() : gamesResponse(),
    clock: () => 1000
  });
  for (let i = 0; i < 4; i++) assert.equal((await worker.fetch(request("/search?q=game" + i), env)).status, 200);
  const limited = await worker.fetch(request("/search?q=another"), env);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("Retry-After"), "1");
  const busyWorker = createWorker({
    fetcher: async url => url.includes("oauth2") ? tokenResponse() : new Response("private provider details", { status: 429 })
  });
  const busy = await busyWorker.fetch(request("/search?q=Hades"), env);
  assert.equal(busy.status, 429);
  assert.equal((await busy.text()).includes("private provider details"), false);
});

test("cover proxy uses only fixed IGDB host, strips auth, returns CORS and caches", async () => {
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const calls = [];
  const worker = createWorker({
    cacheProvider: () => memory,
    fetcher: async (url, options) => {
      calls.push({ url, options });
      return new Response(bytes, { headers: { "Content-Type": "image/jpeg" } });
    }
  });
  const memory = memoryCache();
  const response = await worker.fetch(request("/cover/co-test_1", { Origin: origin }), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
  assert.equal(calls[0].url, "https://images.igdb.com/igdb/image/upload/t_original/co-test_1.jpg");
  assert.equal(calls[0].options.redirect, "manual");
  assert.equal(calls[0].options.headers.Authorization, undefined);
  await worker.fetch(request("/cover/co-test_1"), env);
  assert.equal(calls.length, 1);
});

test("arbitrary URLs and non-raster images cannot pass through the cover route", async () => {
  let calls = 0;
  const worker = createWorker({
    fetcher: async () => { calls++; return new Response("<svg/>", { headers: { "Content-Type": "image/svg+xml" } }); }
  });
  assert.equal((await worker.fetch(request("/cover/https%3A%2F%2Fexample.com"), env)).status, 400);
  assert.equal(calls, 0);
  assert.equal((await worker.fetch(request("/cover/co-test"), env)).status, 502);
});

test("cover length is bounded, including responses without Content-Length", async () => {
  const worker = createWorker({
    fetcher: async () => new Response(new Uint8Array(8 * 1024 * 1024 + 1), { headers: { "Content-Type": "image/png" } })
  });
  const response = await worker.fetch(request("/cover/co-test"), env);
  assert.equal(response.status, 413);
});

test("unexpected upstream failures never expose their messages or secrets", async () => {
  const worker = createWorker({ fetcher: async () => { throw new Error("test-client-secret private stack"); } });
  const response = await worker.fetch(request("/search?q=Hades"), env);
  assert.equal(response.status, 502);
  const text = await response.text();
  assert.equal(JSON.parse(text).error.code, "TWITCH_CONNECTION_ERROR");
  assert.equal(text.includes("test-client-secret"), false);
  assert.equal(text.includes("stack"), false);
});

test("IGDB connection and malformed provider responses have distinct safe codes", async () => {
  for (const [mode, expected] of [
    ["twitch-json", "TWITCH_RESPONSE_ERROR"],
    ["igdb-json", "IGDB_RESPONSE_ERROR"],
    ["igdb-network", "IGDB_CONNECTION_ERROR"]
  ]) {
    const worker = createWorker({
      fetcher: async url => {
        if (url.includes("oauth2")) {
          return mode === "twitch-json" ? new Response("not JSON") : tokenResponse();
        }
        if (mode === "igdb-network") throw new Error("private provider details");
        return new Response("not JSON");
      }
    });
    const response = await worker.fetch(request("/search?q=Hades"), env);
    assert.equal(response.status, 502);
    assert.equal((await response.json()).error.code, expected);
  }
});

test("provider redirects are rejected without following their destinations", async () => {
  const calls = [];
  const worker = createWorker({
    fetcher: async (url, options) => {
      calls.push({ url, options });
      return new Response(null, { status: 302, headers: { Location: "https://other.example/" } });
    }
  });
  const auth = await worker.fetch(request("/search?q=Hades"), env);
  assert.equal((await auth.json()).error.code, "CATALOG_AUTH_ERROR");
  const image = await worker.fetch(request("/cover/co-test"), env);
  assert.equal((await image.json()).error.code, "COVER_ERROR");
  assert.equal(calls.length, 2);
  assert.ok(calls.every(call => call.options.redirect === "manual"));
});
