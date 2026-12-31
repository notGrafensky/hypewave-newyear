// Refresh the small editor index via the existing public, rate-limited search.
import { writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";

const titles = [
  "Resident Evil Requiem", "Crimson Desert", "Grand Theft Auto VI", "Pragmata",
  "Forza Horizon 6", "Fable", "Saros", "Nioh 3", "007 First Light", "Reanimal",
  "Slay the Spire 2", "Marathon", "Death Stranding 2", "Pokémon Pokopia",
  "Monster Hunter Stories 3", "Code Vein II", "Mewgenics", "Control Resonant",
  "Marvel's Wolverine", "Onimusha Way of the Sword", "Romeo is a Dead Man",
  "High on Life 2", "The Duskbloods", "Tomodachi Life", "Yakuza Kiwami 3",
  "Screamer", "Fatal Frame II", "Lego Batman", "Diablo IV", "World of Warcraft Midnight",
  "Elden Ring", "Shadow of the Erdtree", "Dark Arisen", "Dragon's Dogma",
  "Grand Theft Auto V", "Cyberpunk 2077", "Dark Souls III", "Hades", "Hades II",
  "Clair Obscur", "Hollow Knight", "Silksong", "Baldur's Gate 3", "The Witcher 3",
  "Red Dead Redemption 2", "Kingdom Come Deliverance II", "Minecraft", "Dota 2",
  "Counter Strike 2", "Dispatch", "Arc Raiders", "Split Fiction", "Expedition 33"
];
const games = new Map();
for (const title of titles) {
  const response = await fetch(`https://hypewave-games.grafensky0.workers.dev/search?q=${encodeURIComponent(title)}`,
    { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`${title}: ${response.status}; existing index unchanged`);
  for (const { id, name, year, coverId } of (await response.json()).games) {
    if (Number.isSafeInteger(id) && typeof name === "string" && name.length <= 80 &&
        /^[a-zA-Z0-9_-]{1,80}$/.test(coverId || "")) games.set(id, { id, name, year, coverId });
  }
  await delay(800);
}
const entries = [...games.values()];
if (!entries.length) throw new Error("Empty catalog");
await writeFile(new URL("../catalog.json", import.meta.url), `[\n${entries.map(g => JSON.stringify(g)).join(",\n")}\n]\n`);
console.log(entries.length, "games;", entries.filter(g => g.year === 2026).length, "from 2026");
