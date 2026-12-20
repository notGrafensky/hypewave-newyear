"use strict";

(() => {
  // Figma root 4875:12865. Card geometry follows its nested auto-layout:
  // card > padding > flexible cover + 12px gap + hug-content title.
  const design = {
    width: 2106, height: 1350,
    cards: { x: 40, y: 240, width: 654, height: 969, gap: 24, px: 13, py: 15, innerGap: 12 },
    header: { cardGap: 20, captionGap: 10, maxNameHeight: 108 },
    title: { size: 60, lineHeight: 60, capHeight: 42, tracking: 1.2 }
  };
  const canvas = document.querySelector("#poster");
  const ctx = canvas.getContext("2d");
  const poster = document.querySelector(".poster");
  const controls = document.querySelector("#editor-form");
  const person = document.querySelector("#person-name");
  const download = document.querySelector("#download");
  const error = document.querySelector("#error");
  const status = document.querySelector("#save-status");
  const tools = document.querySelector("#cover-tools");
  const fields = [];
  const versions = [0, 0, 0];
  const emptyGame = () => ({ title: "", image: "", fit: "cover", x: 50, y: 50 });
  let state = { name: "", games: Array.from({ length: 3 }, emptyGame) };
  let images = [null, null, null];
  let background, logo, db, saveTimer;
  let ready = false, restored = false, exporting = false;
  let pendingUploads = 0, activeTools = null;

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Не удалось прочитать изображение. Попробуйте другой файл."));
      image.src = src;
    });
  }

  function availability() {
    controls.inert = !ready || !restored;
    download.disabled = !ready || !restored || pendingUploads > 0 || exporting;
  }

  function font(size, family, tracking = 0) {
    ctx.font = `900 ${size}px ${family}`;
    ctx.letterSpacing = `${tracking}px`;
    ctx.textBaseline = "alphabetic";
  }

  function rounded(x, y, width, height, radius, fill) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function header(text, x, bottom, maxWidth, size, maxHeight = Infinity, maxInkHeight = Infinity) {
    font(size, "Druk");
    const natural = ctx.measureText(text);
    const inkHeight = natural.actualBoundingBoxAscent + natural.actualBoundingBoxDescent;
    // Accents such as Й/Ё must not shrink a name whose width still fits.
    const cap = ctx.measureText("Н");
    const capHeight = cap.actualBoundingBoxAscent + cap.actualBoundingBoxDescent;
    const scale = Math.min(1, maxWidth / natural.width, maxHeight / capHeight, maxInkHeight / inkHeight);
    font(size * scale, "Druk");
    const metrics = ctx.measureText(text);
    const baseline = bottom - metrics.actualBoundingBoxDescent;
    ctx.fillStyle = "#fff";
    ctx.fillText(text, x, baseline);
    return {
      top: baseline - metrics.actualBoundingBoxAscent,
      height: metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent,
      size: size * scale,
      baseline
    };
  }

  function captionAnchor(text, x, baseline, captionLeft, captionRight) {
    // A right-hand accent must not create whitespace above the whole name.
    let top = baseline - ctx.measureText("Н").actualBoundingBoxAscent;
    let prefix = "";
    const clusters = new Intl.Segmenter("ru", { granularity: "grapheme" }).segment(text);
    for (const { segment } of clusters) {
      const metrics = ctx.measureText(segment);
      prefix += segment;
      const origin = x + ctx.measureText(prefix).width - metrics.width;
      const left = origin - metrics.actualBoundingBoxLeft;
      const right = origin + metrics.actualBoundingBoxRight;
      if (left < captionRight && right > captionLeft) {
        top = Math.min(top, baseline - metrics.actualBoundingBoxAscent);
      }
    }
    return top;
  }

  function layoutCoverControls() {
    fields.forEach(field => {
      const cover = field.querySelector(".cover-target");
      const { width, height } = cover.getBoundingClientRect();
      const gap = Math.min(8, Math.max(0, (height - 72) / 8));
      const paired = !cover.querySelector(".cover-options").hidden;
      // Center the whole stack, not just its lower (upload) button.
      const availableHeight = paired ? (height - 16 - gap) / 2 : height - 16;
      const size = Math.max(24, Math.min(108, width - 16, availableHeight));
      cover.style.setProperty("--add-size", `${size}px`);
      cover.style.setProperty("--options-size", `${size}px`);
      cover.style.setProperty("--control-gap", `${gap}px`);
      cover.style.setProperty("--pair-offset", `${paired ? (size + gap) / 2 : 0}px`);
    });
  }

  function titleLayout(title) {
    font(design.title.size, "Gilroy", design.title.tracking);
    const width = design.cards.width - design.cards.px * 2;
    // Canvas includes terminal letter-spacing in advance width; Figma does not.
    const textWidth = text => ctx.measureText(text).width - design.title.tracking;
    const words = (title.trim() || "Название игры").toLocaleUpperCase("ru").split(/\s+/);
    const lines = [];
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (textWidth(candidate) <= width) { line = candidate; continue; }
      if (line) { lines.push(line); line = ""; }
      if (textWidth(word) <= width) { line = word; continue; }
      // Long unbroken names wrap too; never shrink or silently truncate input.
      for (const character of Array.from(word)) {
        if (line && textWidth(line + character) > width) {
          lines.push(line);
          line = "";
        }
        line += character;
      }
    }
    if (line) lines.push(line);
    const height = design.title.capHeight + (lines.length - 1) * design.title.lineHeight;
    const coverHeight = design.cards.height - design.cards.py * 2 - design.cards.innerGap - height;
    return { lines, height, coverHeight };
  }

  function drawCover(image, x, y, width, height, game) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 12.75);
    ctx.clip();
    ctx.fillStyle = "#1e1e1e";
    ctx.fillRect(x, y, width, height);
    const scale = Math[game.fit === "contain" ? "min" : "max"](width / image.width, height / image.height);
    const w = image.width * scale, h = image.height * scale;
    ctx.drawImage(image, x + (width - w) * game.x / 100, y + (height - h) * game.y / 100, w, h);
    ctx.restore();
  }

  function render() {
    if (!ready) return;
    const card = design.cards;
    ctx.clearRect(0, 0, design.width, design.height);
    ctx.drawImage(background, 0, 0, design.width, design.height);
    font(55, "Druk");
    const caption = ctx.measureText("ИГРЫ ГОДА ОТ");
    const captionHeight = caption.actualBoundingBoxAscent + caption.actualBoundingBoxDescent;
    const nameRoom = card.y - design.header.cardGap - design.header.captionGap - captionHeight - 12;
    const nameText = (state.name.trim() || "Имя человека").toLocaleUpperCase("ru");
    const name = header(
      nameText,
      40, card.y - design.header.cardGap, 2026, 145, design.header.maxNameHeight, nameRoom
    );
    const captionTop = captionAnchor(nameText, 40, name.baseline,
      46 - caption.actualBoundingBoxLeft, 46 + caption.actualBoundingBoxRight);
    header("ИГРЫ ГОДА ОТ", 46, captionTop - design.header.captionGap, 1900, 55);
    poster.style.setProperty("--name-top", name.top);
    poster.style.setProperty("--name-height", name.height);
    poster.style.setProperty("--name-size", name.size);
    state.games.forEach((game, index) => {
      const x = card.x + index * (card.width + card.gap);
      const innerX = x + card.px, innerY = card.y + card.py;
      const width = card.width - card.px * 2;
      const layout = titleLayout(game.title);
      fields[index].style.setProperty("--title-height", layout.height);
      fields[index].dataset.lines = layout.lines.length;
      rounded(x, card.y, card.width, card.height, 18, "#f3f0e6");
      if (images[index]) drawCover(images[index], innerX, innerY, width, layout.coverHeight, game);
      else rounded(innerX, innerY, width, layout.coverHeight, 12.75, "#1e1e1e");
      const titleTop = innerY + layout.coverHeight + card.innerGap;
      font(design.title.size, "Gilroy", design.title.tracking);
      ctx.fillStyle = "#1e1e1e";
      const ascent = ctx.measureText("НАЗВАНИЕ ИГРЫ").actualBoundingBoxAscent;
      layout.lines.forEach((line, n) => ctx.fillText(line, innerX, titleTop + ascent + n * design.title.lineHeight));
    });
    layoutCoverControls();
    ctx.letterSpacing = "0px";
    ctx.drawImage(logo, 1981, 1235, 69.28, 84.23);
    canvas.setAttribute("aria-label", `Игры года от ${state.name.trim() || "имя человека"}: ${state.games.map((game, i) => `${i + 1}. ${game.title.trim() || "Название игры"}${game.image ? "" : ", без обложки"}`).join("; ")}`);
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("games-of-the-year", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("drafts");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Хранилище занято."));
    });
  }

  function readDraft() {
    return new Promise((resolve, reject) => {
      const request = db.transaction("drafts").objectStore("drafts").get("current");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function persist() {
    if (!db) return;
    try {
      const transaction = db.transaction("drafts", "readwrite");
      transaction.objectStore("drafts").put(structuredClone(state), "current");
      transaction.oncomplete = () => { status.textContent = "Черновик сохранён на устройстве."; };
      transaction.onerror = transaction.onabort = () => {
        error.textContent = "Не удалось сохранить черновик. Скачайте PNG перед закрытием страницы.";
      };
    } catch { error.textContent = "Сохранение недоступно. Скачайте PNG перед закрытием страницы."; }
  }

  function update() {
    render();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 350);
  }

  function sync(index) {
    const field = fields[index], game = state.games[index];
    field.querySelector(".game-title").value = game.title;
    const label = game.image ? `Заменить обложку игры ${index + 1}` : `Добавить обложку игры ${index + 1}`;
    field.querySelector(".cover-add").title = label;
    field.querySelector(".cover-file").setAttribute("aria-label", label);
    field.querySelector(".cover-options").hidden = !game.image;
  }

  async function upload(file, index) {
    if (!file) return;
    error.textContent = "";
    const field = fields[index];
    const input = field.querySelector(".cover-file");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15 * 1024 * 1024) {
      error.textContent = `Игра ${index + 1}: выберите JPG, PNG или WebP размером до 15 МБ.`;
      input.value = "";
      return;
    }
    const version = ++versions[index];
    pendingUploads++;
    availability();
    field.querySelector(".cover-add").classList.add("is-loading");
    field.querySelector(".cover-add").setAttribute("aria-busy", "true");
    status.textContent = `Обрабатываем обложку игры ${index + 1}.`;
    const url = URL.createObjectURL(file);
    try {
      const source = await loadImage(url);
      if (source.width * source.height > 60_000_000) throw new Error("Уменьшите разрешение до 60 мегапикселей.");
      const scale = Math.min(1, 1600 / Math.max(source.width, source.height));
      const buffer = document.createElement("canvas");
      buffer.width = Math.max(1, Math.round(source.width * scale));
      buffer.height = Math.max(1, Math.round(source.height * scale));
      const context = buffer.getContext("2d");
      context.fillStyle = "#1e1e1e";
      context.fillRect(0, 0, buffer.width, buffer.height);
      context.drawImage(source, 0, 0, buffer.width, buffer.height);
      const data = buffer.toDataURL("image/jpeg", .92);
      const image = await loadImage(data);
      if (version !== versions[index]) return;
      state.games[index] = { ...state.games[index], image: data, x: 50, y: 50 };
      images[index] = image;
      sync(index);
      update();
    } catch (issue) {
      if (version === versions[index]) error.textContent = `Игра ${index + 1}: ${issue.message}`;
    } finally {
      URL.revokeObjectURL(url);
      pendingUploads--;
      if (version === versions[index]) {
        field.querySelector(".cover-add").classList.remove("is-loading");
        field.querySelector(".cover-add").removeAttribute("aria-busy");
        input.value = "";
      }
      availability();
    }
  }

  function closeTools(returnFocus = false) {
    if (activeTools === null) return;
    const button = fields[activeTools].querySelector(".cover-options");
    button.setAttribute("aria-expanded", "false");
    tools.hidden = true;
    activeTools = null;
    if (returnFocus) button.focus();
  }

  function placeTools() {
    if (activeTools === null) return;
    const rect = fields[activeTools].querySelector(".cover-options").getBoundingClientRect();
    const width = tools.offsetWidth, height = tools.offsetHeight;
    tools.style.left = `${Math.max(12, Math.min(innerWidth - width - 12, rect.right - width))}px`;
    const below = rect.bottom + 8;
    tools.style.top = `${Math.max(12, Math.min(innerHeight - height - 12, below))}px`;
  }

  function showTools(index) {
    if (activeTools === index) { closeTools(true); return; }
    closeTools();
    activeTools = index;
    const game = state.games[index];
    document.querySelector("#tools-title").textContent = `Обложка игры ${index + 1}`;
    document.querySelector("#image-fit").value = game.fit;
    document.querySelector("#focus-x").value = game.x;
    document.querySelector("#focus-y").value = game.y;
    fields[index].querySelector(".cover-options").setAttribute("aria-expanded", "true");
    tools.hidden = false;
    placeTools();
    document.querySelector("#close-tools").focus();
  }

  function bindInline(input, read, write) {
    let previous = "";
    input.addEventListener("focus", () => { previous = read(); closeTools(); });
    input.addEventListener("input", () => { write(input.value.replace(/[\r\n]+/g, " ")); update(); });
    input.addEventListener("keydown", event => {
      if (event.isComposing) return;
      if (event.key === "Escape") {
        event.preventDefault();
        write(previous);
        input.value = previous;
        update();
        input.blur();
      } else if (event.key === "Enter") {
        event.preventDefault();
        input.blur();
      }
    });
    input.addEventListener("blur", () => { input.scrollTop = 0; });
  }

  for (let i = 0; i < 3; i++) {
    const fragment = document.querySelector("#game-template").content.cloneNode(true);
    const field = fragment.querySelector("fieldset");
    fields.push(field);
    field.querySelector("legend").textContent = `Игра ${i + 1}`;
    const input = field.querySelector(".game-title");
    input.setAttribute("aria-label", `Название игры ${i + 1}`);
    field.querySelector(".cover-options").setAttribute("aria-label", `Настройки обложки игры ${i + 1}`);
    bindInline(input, () => state.games[i].title, value => { state.games[i].title = value; });
    field.querySelector(".cover-file").addEventListener("change", event => upload(event.target.files[0], i));
    field.querySelector(".cover-options").addEventListener("click", () => showTools(i));
    document.querySelector(".games").append(fragment);
    sync(i);
  }
  bindInline(person, () => state.name, value => { state.name = value; });
  controls.addEventListener("submit", event => event.preventDefault());
  document.querySelector("#close-tools").addEventListener("click", () => closeTools(true));
  document.addEventListener("pointerdown", event => {
    if (!tools.contains(event.target) && !event.target.closest(".cover-options")) closeTools();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && activeTools !== null) { event.preventDefault(); closeTools(true); }
    if (event.key === "Tab" && activeTools !== null) {
      const focusable = [...tools.querySelectorAll("button,select,input")];
      if ((!event.shiftKey && document.activeElement === focusable.at(-1)) ||
          (event.shiftKey && document.activeElement === focusable[0])) {
        event.preventDefault();
        closeTools(true);
      }
    }
  });
  for (const [id, key] of [["image-fit", "fit"], ["focus-x", "x"], ["focus-y", "y"]]) {
    document.getElementById(id).addEventListener("input", event => {
      if (activeTools === null) return;
      state.games[activeTools][key] = key === "fit" ? event.target.value : Number(event.target.value);
      update();
    });
  }
  document.querySelector("#remove-cover").addEventListener("click", () => {
    if (activeTools === null) return;
    const index = activeTools;
    versions[index]++;
    state.games[index].image = "";
    images[index] = null;
    fields[index].querySelector(".cover-add").classList.remove("is-loading");
    fields[index].querySelector(".cover-add").removeAttribute("aria-busy");
    fields[index].querySelector(".cover-file").value = "";
    closeTools();
    sync(index);
    update();
    fields[index].querySelector(".cover-file").focus();
  });
  download.addEventListener("click", async () => {
    if (download.disabled) return;
    document.activeElement?.blur();
    closeTools();
    exporting = true;
    availability();
    download.querySelector("span").textContent = "Готовим PNG…";
    error.textContent = "";
    try {
      await document.fonts.ready;
      render();
      // Only canvas pixels are exported: HTML fields, plus buttons and menus stay out.
      const blob = await new Promise((resolve, reject) => canvas.toBlob(result => result ? resolve(result) : reject(new Error()), "image/png"));
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const name = state.name.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, "").slice(0, 48) || "моя-подборка";
      link.href = url;
      link.download = `игры-года-${name}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch { error.textContent = "Не удалось скачать PNG. Попробуйте ещё раз или откройте сайт в другом браузере."; }
    finally {
      exporting = false;
      availability();
      download.querySelector("span").textContent = "Скачать PNG";
    }
  });

  async function initialize() {
    document.querySelector("#retry").hidden = true;
    try {
      [background, logo] = await Promise.all([
        loadImage("assets/background.png"), loadImage("assets/figma/4875-12917.png"),
        document.fonts.load('900 145px Druk'), document.fonts.load('900 60px Gilroy')
      ]);
      ready = true;
      render();
      document.querySelector("#loading").hidden = true;
      poster.setAttribute("aria-busy", "false");
      availability();
    } catch {
      document.querySelector("#loading span").textContent = "Не удалось загрузить шаблон или шрифты. Проверьте соединение.";
      document.querySelector("#retry").hidden = false;
    }
  }
  document.querySelector("#retry").addEventListener("click", initialize);

  async function restore() {
    try {
      db = await openDatabase();
      const draft = await readDraft();
      if (draft && Array.isArray(draft.games) && draft.games.length === 3) {
        state.name = typeof draft.name === "string" ? draft.name.slice(0, 48) : "";
        state.games = draft.games.map(game => ({
          title: typeof game?.title === "string" ? game.title.slice(0, 80) : "",
          image: typeof game?.image === "string" && game.image.startsWith("data:image/") ? game.image : "",
          fit: game?.fit === "contain" ? "contain" : "cover",
          x: Number.isFinite(game?.x) ? Math.min(100, Math.max(0, game.x)) : 50,
          y: Number.isFinite(game?.y) ? Math.min(100, Math.max(0, game.y)) : 50
        }));
        images = await Promise.all(state.games.map(async game => {
          if (!game.image) return null;
          try { return await loadImage(game.image); }
          catch { game.image = ""; return null; }
        }));
        person.value = state.name;
        fields.forEach((_, i) => sync(i));
        status.textContent = "Черновик восстановлен.";
      }
    } catch { error.textContent = "Черновик не сохраняется в этом браузере. Скачайте PNG перед закрытием."; }
    finally { restored = true; availability(); render(); }
  }

  new ResizeObserver(entries => {
    poster.style.setProperty("--u", `${entries[0].contentRect.width / design.width}px`);
    layoutCoverControls();
    placeTools();
  }).observe(poster);
  addEventListener("resize", placeTools);
  addEventListener("scroll", () => closeTools(), { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && restored) { clearTimeout(saveTimer); persist(); }
  });
  Promise.all([initialize(), restore()]);
})();
