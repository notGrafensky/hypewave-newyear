const aliases = new Map([
  ["ac black flag resynced", "assassin's creed black flag resynced"],
  ["ac black flag", "assassin's creed black flag"],
  ["ассасин крид черный флаг", "assassin's creed black flag"],
  ["re 9", "resident evil requiem"], ["resident evil 9", "resident evil requiem"],
  ["форза 6", "forza horizon 6"], ["fh 6", "forza horizon 6"],
  ["гта", "grand theft auto"], ["gta", "grand theft auto"],
  ["киберпанк", "cyberpunk 2077"], ["киберпанк 2077", "cyberpunk 2077"],
  ["элден ринг", "elden ring"], ["дарк соулс", "dark souls"],
  ["ведьмак", "witcher"], ["хейдес", "hades"], ["хадес", "hades"],
  ["майнкрафт", "minecraft"], ["дота", "dota"], ["кс", "counter strike"],
  ["cs", "counter strike"], ["rdr", "red dead redemption"], ["bg", "baldur's gate"],
  ["силксонг", "silksong"], ["экспедиция 33", "expedition 33"],
  ["резидент ивел", "resident evil"], ["резидент эвил", "resident evil"],
  ["драгонс догма", "dragons dogma"], ["холлоу найт", "hollow knight"]
]);
const roman = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii"];

function clean(text) {
  return text.toLowerCase().normalize("NFKD").replace(/\p{M}|['’`]/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function expand(text) {
  const key = clean(text).replace(/(\p{L})(\d)/gu, "$1 $2");
  if (aliases.has(key)) return aliases.get(key);
  const match = key.match(/^(.+) (\d+|[ivx]+)$/);
  if (match && aliases.has(match[1])) return `${aliases.get(match[1])} ${match[2]}`;
  return text.trim().replace(/’/g, "'").replace(/\s+/g, " ");
}

function keyOf(text) {
  return clean(text).replace(/^the /, "").split(" ").map(word => {
    const number = roman.indexOf(word);
    return number > 0 ? number : word;
  }).join("");
}

// Bounded edit distance, counting a swap of neighbouring letters as one mistake.
function distance(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return Infinity;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i), older;
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(row[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i-1] !== b[j-1]));
      if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) {
        row[j] = Math.min(row[j], older[j-2] + 1);
      }
      best = Math.min(best, row[j]);
    }
    if (best > limit) return Infinity;
    older = prev;
    prev = row;
  }
  return prev[b.length];
}

const keys = new WeakMap();
// Promote the base game for these short queries without filtering out other titles.
const preferredGames = new Map([
  ["blood", 282831], ["the blood", 282831], ["the blood of", 282831]
]);
export function ranked(query, games, includeOthers = false) {
  const preferredId = preferredGames.get(clean(query));
  const key = keyOf(expand(query));
  const numbers = key.match(/\d+/g)?.join();
  const limit = key.length >= 8 ? 2 : key.length >= 4 ? 1 : 0;
  const matches = [];
  for (const game of games) {
    let name = keys.get(game);
    if (name === undefined) {
      name = keyOf(game.name);
      keys.set(game, name);
    }
    let score = Infinity;
    if (preferredId && game.id === preferredId) score = -1;
    else if (key && name === key) score = 0;
    else if (key.length >= 2 && name.includes(key)) score = name.startsWith(key) ? 3 : 4;
    else if (limit && Math.abs(name.length - key.length) <= limit && name.match(/\d+/g)?.join() === numbers) {
      const edits = distance(key, name, limit);
      if (edits <= limit) score = edits;
    }
    if (Number.isFinite(score) || includeOthers) matches.push({ game, score });
  }
  return matches.sort((a, b) => a.score - b.score || Number(!a.game.coverId) - Number(!b.game.coverId)
    || a.game.name.length - b.game.name.length || (b.game.year || 0) - (a.game.year || 0))
    .slice(0, 8).map(item => item.game);
}
