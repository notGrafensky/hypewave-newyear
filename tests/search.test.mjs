import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ranked, expand } from "../search.mjs";

const catalog = JSON.parse(await readFile(new URL("../catalog.json", import.meta.url), "utf8"));

test("annual and popular indexes work without online search", async () => {
  const games = [];
  for (const file of ["games-2026.json", "games-popular.json"]) {
    const rows = JSON.parse(await readFile(new URL("../" + file, import.meta.url), "utf8"));
    assert.ok(rows.length > (file === "games-2026.json" ? 26000 : 7000));
    let previous = 0;
    for (const [id, name, coverId, year = 2026] of rows) {
      assert.ok(Number.isSafeInteger(id) && id > previous && typeof name === "string");
      previous = id;
      if (!coverId) continue;
      assert.match(coverId, /^[a-zA-Z0-9_-]{1,80}$/);
      games.push({id, name, coverId, year});
    }
  }
  for (const query of ["assassin's creed black flag resynced", "AC Black Flag Resynced"]) {
    assert.equal(ranked(query, games)[0].id, 337738);
  }
  assert.equal(ranked("Disco Elysium", games)[0].name, "Disco Elysium");
  for (const query of ["blood", "the blood", "the blood of", "  THE   Blood  "]) {
    const results = ranked(query, games);
    assert.equal(results[0].name, "The Blood of Dawnwalker");
    assert.ok(results.length > 1 && results.length <= 8);
  }
  assert.equal(ranked("Bloodborne", games)[0].name, "Bloodborne");
});

test("the local index contains unique selectable games, including 2026 releases", () => {
  assert.ok(catalog.some(game => game.year === 2026));
  assert.equal(new Set(catalog.map(game => game.id)).size, catalog.length);
  for (const game of catalog) {
    assert.ok(Number.isSafeInteger(game.id) && game.name.length <= 80);
    assert.match(game.coverId, /^[a-zA-Z0-9_-]{1,80}$/);
  }
});

test("local search handles spelling, aliases, sequels and DLC", () => {
  for (const [query, expected] of [
    ["Elden Rign", "Elden Ring"], ["ELDAN   RINGG", "Elden Ring"],
    ["GTA5", "Grand Theft Auto V"], ["Киберпанк", "Cyberpunk 2077"],
    ["дарк соулс 3", "Dark Souls III"], ["Dragons-Dogma 2", "Dragon's Dogma II"],
    ["RE9", "Resident Evil Requiem"], ["Ведьмак 3", "The Witcher 3: Wild Hunt"],
    ["The Dragon’s Dogma 2 Dark Arisen Expansion", "Dragon's Dogma II: Dark Arisen Expansion"]
  ]) assert.equal(ranked(query, catalog)[0]?.name, expected, query);
});

test("fuzzy matching respects numbers and limits results", () => {
  assert.equal(ranked("Dark Souls 4", [{name:"Dark Souls III"}]).length, 0);
  assert.equal(ranked("??", catalog).length, 0);
  assert.ok(ranked("the", catalog).length <= 8);
  assert.equal(expand("GTA VI"), "grand theft auto vi");
  assert.equal(expand("XCOM 2"), "XCOM 2");
});
