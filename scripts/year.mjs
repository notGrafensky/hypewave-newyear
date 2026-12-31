// Run with Node 22+: node --env-file=worker/.dev.vars scripts/year.mjs
import { writeFile, rename } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const period = `first_release_date >= ${Date.UTC(2026, 0, 1)/1000} & first_release_date < ${Date.UTC(2027, 0, 1)/1000}`;

export async function collect(clientId, token, popular = false) {
  const headers = { "Client-ID": clientId, Authorization: `Bearer ${token}`, "Content-Type": "text/plain" };
  async function query(route, body) {
    for (let attempt = 0; attempt < 5; attempt++) {
      await delay(400 * 2 ** attempt);
      const response = await fetch(`https://api.igdb.com/v4/games${route}`, {
        method: "POST", headers, body, redirect: "error", signal: AbortSignal.timeout(30000)
      }).catch(() => null);
      if (!response || response.status === 429 || response.status >= 500) continue;
      if (!response.ok) throw new Error(`IGDB HTTP ${response.status}`);
      return response.json();
    }
    throw new Error("IGDB unavailable after five attempts");
  }
  const filter = popular ? `first_release_date < ${Date.UTC(2026, 0, 1)/1000} & total_rating_count >= 20 & cover != null` : period;
  const { count } = await query("/count", `where ${filter};`);
  if (!Number.isSafeInteger(count) || count <= 0) throw new Error("Invalid IGDB count");
  console.log("IGDB records:", count);
  const rows = [];
  let last = 0;
  for (;;) {
    const page = await query("", `fields id,name,cover.image_id,first_release_date; where ${filter} & id > ${last}; sort id asc; limit 500;`);
    if (!Array.isArray(page)) throw new Error("Invalid IGDB page");
    for (const { id, name, cover, first_release_date } of page) {
      if (!Number.isSafeInteger(id) || id <= last || !name?.trim()) throw new Error("Invalid IGDB row");
      last = id;
      const image = cover?.image_id;
      const row = [id, name, /^[a-zA-Z0-9_-]{1,80}$/.test(image || "") ? image : null];
      if (popular) row.push(new Date(first_release_date * 1000).getUTCFullYear());
      rows.push(row);
    }
    if (page.length < 500) break;
  }
  if (rows.length !== count) throw new Error(`Expected ${count}, got ${rows.length}; index unchanged`);
  const target = new URL(popular ? "../games-popular.json" : "../games-2026.json", import.meta.url);
  const temp = new URL(target.href + ".tmp");
  await writeFile(temp, `[\n${rows.map(row => JSON.stringify(row)).join(",\n")}\n]\n`);
  await rename(temp, target);
  console.log("Saved:", rows.length, "with covers:", rows.filter(r => r[2]).length);
}

if (pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { TWITCH_CLIENT_ID: client_id, TWITCH_CLIENT_SECRET: client_secret } = process.env;
  if (!client_id || !client_secret) throw new Error("Missing Twitch credentials");
  const response = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST", redirect: "error",
    body: new URLSearchParams({ client_id, client_secret, grant_type: "client_credentials" })
  });
  if (!response.ok) throw new Error(`Twitch HTTP ${response.status}`);
  const { access_token } = await response.json();
  await collect(client_id, access_token, process.argv.includes("--popular"));
}
