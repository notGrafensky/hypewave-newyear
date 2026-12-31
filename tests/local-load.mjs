// Only exercise the local dev server. No Worker or image CDN traffic.
import assert from "node:assert/strict";
import { ranked } from "../search.mjs";

const root = "http://127.0.0.1:8081/";
const users = 100;
const assets = ["", "styles.css", "app.js", "poster.mjs", "search.mjs", "requests.mjs",
  "assets/background.png", "assets/figma/4875-12917.png", "heavy-900-fa32ff170e.otf", "Gilroy-Heavy.ttf"];
const indexes = ["games-2026.json", "games-popular.json", "catalog.json"];
let bytes = 0;
async function get(path) {
  const response = await fetch(root + path, { redirect: "error", signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 200);
  const data = await response.arrayBuffer();
  assert.ok(data.byteLength);
  bytes += data.byteLength;
  return data;
}
const start = performance.now();
const times = await Promise.all(Array.from({length: users}, async () => {
  for (const path of [...assets, ...indexes]) await get(path);
  return performance.now() - start;
}));
times.sort((a,b) => a-b);
console.log(`${users} sessions, ${users*(assets.length+indexes.length)} HTTP 200, ${Math.round(bytes/1e6)} MB, p95 ${Math.round(times[94])} ms`);
const games = new Map();
for (const path of indexes) {
  for (const row of JSON.parse(new TextDecoder().decode(await get(path)))) {
    const game = Array.isArray(row) ? {id:row[0], name:row[1], coverId:row[2], year:row[3] ?? 2026} : row;
    if (game.coverId) games.set(game.id,game);
  }
}
const selectable = [...games.values()].filter(g => g.name.length >= 5 && g.name.length <= 80);
const began = performance.now();
for (let i=0; i<users*3; i++) {
  const game = selectable[Math.floor(i * selectable.length / (users*3))];
  assert.ok(ranked(game.name, games.values()).some(g => g.name === game.name), game.name);
}
console.log(`${games.size} selectable; ${users*3} serial lookups passed in ${Math.round(performance.now()-began)} ms`);
