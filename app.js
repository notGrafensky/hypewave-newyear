import { createPoster, loadImage } from "./poster.mjs?v=4";
import { expand, ranked } from "./search.mjs?v=3";
import { request } from "./requests.mjs";

// Keep the existing search-editor draft when promoting this route to the root.
const API = "https://hypewave-games.grafensky0.workers.dev";
const form = document.querySelector("#selection");
const person = document.querySelector("#person-name");
const canvas = document.querySelector("#poster");
const download = document.querySelector("#download");
const error = document.querySelector("#error");
const hint = document.querySelector("#download-hint");
const saveStatus = document.querySelector("#save-status");
const fields = [];
const state = { name: "", games: [null, null, null] };
const images = [null, null, null];
const catalog = new Map();
const responses = new Map();
let busyUntil = 0;
async function loadIndex(path) {
  const games = await request(path, null, 15000, response => response.json());
  for (const row of games) {
    const game = Array.isArray(row) ? { id: row[0], name: row[1], year: row[3] ?? 2026, coverId: row[2] } : row;
    if (Number.isSafeInteger(game.id) && typeof game.name === "string" && coverAddress(game.coverId)) {
      catalog.set(game.id, game);
    }
  }
}
const catalogReady = Promise.allSettled([
  loadIndex("./catalog.json?v=1"), loadIndex("./games-2026.json?v=1"), loadIndex("./games-popular.json?v=1")
]);
let render, db, saveTimer, exporting = false, restored = false;

function update() {
  render?.(state, images);
  const complete = state.name.trim() && state.games.every((game, i) =>
    game && images[i] && fields[i].input.value === game.name && !fields[i].loading);
  download.disabled = !render || !restored || !complete || exporting;
  hint.textContent = exporting ? "Готовим изображение…" : complete
    ? "PNG · 2106 × 1350" : "Введите имя и выберите три игры с обложками.";
  clearTimeout(saveTimer);
  if (restored) saveTimer = setTimeout(persist, 400);
}

function close(field) {
  field.popover.hidden = true;
  field.input.setAttribute("aria-expanded", "false");
  field.input.removeAttribute("aria-activedescendant");
  field.active = -1;
}

function open(field) {
  fields.forEach(other => { if (other !== field) close(other); });
  field.popover.hidden = false;
  field.input.setAttribute("aria-expanded", "true");
}

function setActive(field, index) {
  field.active = index;
  [...field.results.children].forEach((option, i) => option.setAttribute("aria-selected", String(i === index)));
  if (index >= 0) {
    const option = field.results.children[index];
    field.input.setAttribute("aria-activedescendant", option.id);
    option.scrollIntoView({ block: "nearest" });
  } else field.input.removeAttribute("aria-activedescendant");
}

function coverAddress(id) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id || "")) return null;
  return `${API}/cover/${id}`;
}

async function fetchJSON(query, signal) {
  const key = query.toLowerCase();
  const cached = responses.get(key);
  if (cached?.until > Date.now()) return cached.games;
  if (Date.now() < busyUntil) throw new Error("Каталог занят. Попробуйте чуть позже.");
  const data = await request(`${API}/search?q=${encodeURIComponent(query)}`, signal, 15000, async response => {
    if (response.status === 429 || response.status >= 500) busyUntil = Date.now() + 5000;
    if (response.status >= 500) throw new Error("Онлайн-каталог временно недоступен. Попробуйте другое название из локальной базы.");
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || "Поиск недоступен. Повторите позже.");
    return result;
  });
  if (!Array.isArray(data.games)) throw new Error("Каталог вернул некорректный ответ. Повторите поиск.");
  const games = data.games.filter(game => Number.isSafeInteger(game.id) && typeof game.name === "string")
    .map(game => ({ id: game.id, name: game.name.slice(0, 80), year: game.year, coverId: game.coverId }));
  if (responses.size >= 100) responses.delete(responses.keys().next().value);
  responses.set(key, { games, until: Date.now() + 3600000 });
  for (const game of games) if (coverAddress(game.coverId)) catalog.set(game.id, game);
  return games;
}

function showResults(field, games) {
  field.games = games;
  field.results.replaceChildren();
  field.active = -1;
  field.input.removeAttribute("aria-activedescendant");
  games.forEach((game, i) => {
    const option = document.createElement("div");
    option.className = "result";
    option.id = `${field.input.id}-option-${i}`;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", "false");
    const address = coverAddress(game.coverId);
    option.setAttribute("aria-disabled", String(!address));
    const thumb = document.createElement(address ? "img" : "span");
    thumb.className = "result-cover";
    if (address) {
      // Thumbnails do not enter Canvas; use the IGDB CDN directly to avoid
      // downloading full-resolution covers through the Worker for every result.
      thumb.src = `https://images.igdb.com/igdb/image/upload/t_cover_small/${game.coverId}.jpg`;
      thumb.alt = "";
      thumb.loading = "lazy";
      thumb.referrerPolicy = "no-referrer";
      thumb.addEventListener("error", () => { thumb.removeAttribute("src"); }, { once: true });
    } else thumb.setAttribute("aria-hidden", "true");
    const copy = document.createElement("span");
    copy.className = "result-copy";
    const title = document.createElement("span");
    title.className = "result-title";
    title.textContent = game.name;
    const year = document.createElement("span");
    year.className = "result-year";
    year.textContent = `${Number.isInteger(game.year) ? game.year : "Год не указан"}${address ? "" : " · Нет обложки"}`;
    copy.append(title, year);
    option.append(thumb, copy);
    // Keep mouse focus on the combobox without cancelling native touch gestures.
    option.addEventListener("mousedown", event => event.preventDefault());
    option.addEventListener("click", () => { if (address) choose(field, game); });
    field.results.append(option);
  });
  field.message.textContent = games.length ? "" : "Ничего не найдено. Попробуйте другое название или английское написание.";
  field.status.textContent = games.length ? `Найдено: ${games.length}. Выберите игру по обложке и году.` : "Игры не найдены.";
}

async function search(field, online = false) {
  clearTimeout(field.timer);
  field.controller?.abort();
  const query = field.input.value.trim();
  const version = ++field.searchVersion;
  if (Array.from(query).length < 2) { close(field); return; }
  field.controller = new AbortController();
  field.results.replaceChildren();
  field.games = [];
  field.message.textContent = "Ищем игры…";
  field.retrySearch.hidden = true;
  field.results.setAttribute("aria-busy", "true");
  field.active = -1;
  field.input.removeAttribute("aria-activedescendant");
  if (document.activeElement === field.input) open(field);
  field.status.textContent = "Ищем игры…";
  await catalogReady;
  if (version !== field.searchVersion) return;
  const local = ranked(query, catalog.values());
  try {
    if (local.length && !online) {
      showResults(field, local);
      field.retrySearch.textContent = "Искать во всём каталоге";
      field.retrySearch.hidden = false;
      return;
    }
    const term = expand(query);
    const signal = field.controller.signal;
    let games = await fetchJSON(term, signal);
    if (version !== field.searchVersion) return;
    // Only broaden a successful empty search, never a network or quota error.
    if (!games.length && term.length >= 5) {
      const partial = term.split(/\s+/).sort((a, b) => b.length - a.length)[0];
      const fallback = partial === term ? term.slice(0, -2) : partial;
      if (fallback.length >= 3) games = ranked(query, await fetchJSON(fallback, signal));
    }
    if (version !== field.searchVersion) return;
    showResults(field, games.length ? ranked(query, games, true) : local);
  } catch (issue) {
    if (version !== field.searchVersion || issue.name === "AbortError") return;
    if (local.length) showResults(field, local);
    field.message.textContent = issue instanceof TypeError || issue.name === "TimeoutError"
      ? "Нет связи с каталогом. Проверьте интернет и повторите поиск." : issue.message;
    field.status.textContent = field.message.textContent;
    field.retrySearch.textContent = "Повторить поиск";
    field.retrySearch.hidden = false;
  } finally {
    if (version === field.searchVersion) field.results.setAttribute("aria-busy", "false");
  }
}

async function choose(field, game) {
  // Keep the existing poster and draft limit even for unusually long edition names.
  if (game.name.length > 80) game = { ...game, name: game.name.slice(0, 79).trimEnd() + "…" };
  const index = field.index;
  field.controller?.abort();
  field.searchVersion++;
  clearTimeout(field.timer);
  close(field);
  field.input.value = game.name;
  field.input.removeAttribute("aria-invalid");
  state.games[index] = { ...game, image: "" };
  images[index] = null;
  field.retryCover.hidden = true;
  await loadCover(field);
}

async function loadCover(field, storedImage) {
  const index = field.index, game = state.games[index];
  if (!game) return;
  const version = ++field.coverVersion;
  field.coverController?.abort();
  field.coverController = new AbortController();
  field.loading = true;
  field.retryCover.hidden = true;
  field.status.textContent = "Загружаем обложку…";
  update();
  let objectUrl;
  try {
    let source = storedImage;
    if (!source) {
      const address = coverAddress(game.coverId);
      if (!address) throw new Error("У этой игры нет обложки. Выберите другую игру.");
      const signal = field.coverController.signal;
      // The image CDN supports CORS; use the Worker only as a fallback.
      const cdn = `https://images.igdb.com/igdb/image/upload/t_original/${game.coverId}.jpg`;
      async function readCover(response) {
        if (!response.ok) throw new Error("Не удалось загрузить обложку. Повторите попытку.");
        if (Number(response.headers.get("Content-Length")) > 8 * 1024 * 1024) {
          await response.body?.cancel();
          throw new Error("Обложка слишком большая. Выберите другую игру.");
        }
        return response.blob();
      }
      const blob = await request(cdn, signal, 10000, readCover).catch(issue => {
        if (signal.aborted) throw issue;
        return request(address, signal, 15000, readCover);
      });
      if (!["image/jpeg", "image/png", "image/webp"].includes(blob.type) || blob.size > 8 * 1024 * 1024) {
        throw new Error("Неподдерживаемая обложка. Выберите другую игру.");
      }
      objectUrl = URL.createObjectURL(blob);
      source = objectUrl;
    }
    const image = await loadImage(source);
    if (image.width * image.height > 60_000_000) throw new Error("Обложка слишком большая. Выберите другую игру.");
    const buffer = document.createElement("canvas");
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    buffer.width = Math.max(1, Math.round(image.width * scale));
    buffer.height = Math.max(1, Math.round(image.height * scale));
    buffer.getContext("2d").drawImage(image, 0, 0, buffer.width, buffer.height);
    const data = buffer.toDataURL("image/jpeg", 0.92);
    const decoded = await loadImage(data);
    if (version !== field.coverVersion) return;
    game.image = data;
    images[index] = decoded;
    field.status.textContent = "";
  } catch (issue) {
    if (version !== field.coverVersion || issue.name === "AbortError") return;
    field.status.textContent = issue instanceof TypeError || issue.name === "TimeoutError"
      ? "Нет связи с обложками. Проверьте интернет и повторите загрузку." : issue.message;
    field.retryCover.hidden = false;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (version === field.coverVersion) { field.loading = false; update(); }
  }
}

for (let index = 0; index < 3; index++) {
  const fragment = document.querySelector("#search-template").content.cloneNode(true);
  const root = fragment.querySelector(".search-field");
  const field = {
    index, root, input: root.querySelector("input"), results: root.querySelector(".results"),
    popover: root.querySelector(".search-popover"), message: root.querySelector(".search-message"),
    status: root.querySelector(".field-status"), retrySearch: root.querySelector(".retry-search"),
    retryCover: root.querySelector(".retry-cover"), games: [], active: -1,
    searchVersion: 0, coverVersion: 0, loading: false
  };
  field.input.id = `game-${index + 1}`;
  root.querySelector("label").htmlFor = field.input.id;
  root.querySelector("label").textContent = ["ПЕРВАЯ ИГРА", "ВТОРАЯ ИГРА", "ТРЕТЬЯ ИГРА"][index];
  field.results.id = `${field.input.id}-results`;
  field.results.setAttribute("aria-label", `Результаты поиска игры ${index + 1}`);
  field.input.setAttribute("aria-controls", field.results.id);
  field.status.id = `${field.input.id}-status`;
  field.input.setAttribute("aria-describedby", field.status.id);
  fields.push(field);
  field.input.addEventListener("input", () => {
    clearTimeout(field.timer);
    field.controller?.abort();
    field.coverController?.abort();
    field.searchVersion++;
    field.coverVersion++;
    field.loading = false;
    field.retryCover.hidden = true;
    field.status.textContent = "";
    field.games = [];
    field.results.replaceChildren();
    field.input.removeAttribute("aria-invalid");
    state.games[index] = null;
    images[index] = null;
    close(field);
    update();
    if (Array.from(field.input.value.trim()).length >= 2) field.timer = setTimeout(() => search(field), 550);
  });
  field.input.addEventListener("focus", () => {
    if (field.games.length && !state.games[index]) open(field);
  });
  field.input.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "Escape") { clearTimeout(field.timer); close(field); return; }
    if (event.key === "Tab") { close(field); return; }
    if (event.key === "Enter") {
      event.preventDefault();
      if (!field.popover.hidden && field.active >= 0) {
        const game = field.games[field.active];
        if (coverAddress(game.coverId)) choose(field, game);
      } else if (!state.games[index]) search(field, !field.popover.hidden && !field.retrySearch.hidden);
    }
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && field.games.length) {
      event.preventDefault();
      open(field);
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActive(field, field.active < 0
        ? (direction > 0 ? 0 : field.games.length - 1)
        : (field.active + direction + field.games.length) % field.games.length);
    }
  });
  field.retrySearch.addEventListener("click", () => { field.input.focus(); search(field, true); });
  field.retryCover.addEventListener("click", () => loadCover(field));
  document.querySelector("#game-fields").append(fragment);
}

// A virtual keyboard can blur the input before the result receives its click.
// Close only when a pointer or focus actually moves outside the field.
function closeOutside(event) {
  fields.forEach(field => { if (!field.root.contains(event.target)) close(field); });
}
document.addEventListener("pointerdown", closeOutside);
document.addEventListener("focusin", closeOutside);
form.addEventListener("submit", event => event.preventDefault());
person.addEventListener("input", () => { state.name = person.value; update(); });

function persist() {
  if (!db) return;
  try {
    const transaction = db.transaction("drafts", "readwrite");
    transaction.objectStore("drafts").put(structuredClone(state), "current");
    transaction.oncomplete = () => { saveStatus.textContent = "Черновик сохранён на устройстве."; };
    transaction.onerror = transaction.onabort = () => {
      error.textContent = "Черновик не сохранился. Скачайте постер перед закрытием страницы.";
    };
  } catch { error.textContent = "Сохранение недоступно. Скачайте постер перед закрытием страницы."; }
}

async function restore() {
  try {
    db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("games-of-the-year-v2", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("drafts");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error());
    });
    const draft = await new Promise((resolve, reject) => {
      const request = db.transaction("drafts").objectStore("drafts").get("current");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (!draft || !Array.isArray(draft.games) || draft.games.length !== 3) return;
    state.name = typeof draft.name === "string" ? draft.name.slice(0, 48) : "";
    person.value = state.name;
    await Promise.all(draft.games.map(async (game, index) => {
      if (!game || !Number.isSafeInteger(game.id) || typeof game.name !== "string" || !coverAddress(game.coverId)) return;
      state.games[index] = { id: game.id, name: game.name.slice(0, 80), year: game.year, coverId: game.coverId, image: "" };
      fields[index].input.value = state.games[index].name;
      const image = typeof game.image === "string" && game.image.startsWith("data:image/") ? game.image : undefined;
      await loadCover(fields[index], image);
    }));
  } catch { error.textContent = "Черновик не сохраняется в этом браузере. Скачайте PNG перед закрытием."; }
  finally { restored = true; update(); }
}

async function initialize() {
  document.querySelector("#retry-template").hidden = true;
  try {
    render = await createPoster(canvas);
    update();
    document.querySelector("#loading").hidden = true;
    document.querySelector(".poster").setAttribute("aria-busy", "false");
  } catch {
    document.querySelector("#loading span").textContent = "Не удалось загрузить шаблон. Проверьте интернет и повторите.";
    document.querySelector("#retry-template").hidden = false;
  }
  form.inert = !render || !restored;
}
document.querySelector("#retry-template").addEventListener("click", initialize);

download.addEventListener("click", async () => {
  if (download.disabled) return;
  exporting = true;
  error.textContent = "";
  download.querySelector("span").textContent = "Готовим PNG…";
  update();
  try {
    await document.fonts.ready;
    render(state, images);
    const blob = await new Promise((resolve, reject) =>
      canvas.toBlob(result => result ? resolve(result) : reject(new Error()), "image/png"));
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const name = state.name.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, "").slice(0, 48) || "моя-подборка";
    link.href = url;
    link.download = `игры-года-${name}.png`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch { error.textContent = "Не удалось скачать PNG. Попробуйте ещё раз или откройте страницу в другом браузере."; }
  finally { exporting = false; download.querySelector("span").textContent = "Скачать PNG"; update(); }
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && restored) { clearTimeout(saveTimer); persist(); }
});
await Promise.all([initialize(), restore()]);
form.inert = !render || !restored;
