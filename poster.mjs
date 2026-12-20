// Pinned poster geometry; the search form stays outside the exported canvas.
export const geometry = {
  width: 2106, height: 1350,
  cards: { x: 40, y: 240, width: 654, height: 969, gap: 24, px: 13, py: 15, innerGap: 12 },
  logo: { y: 1235, width: 69.28, height: 84.23 },
  title: { size: 60, lineHeight: 60, capHeight: 42, tracking: 1.2 }
};

export function headerScale(metrics, capHeight, maxWidth, maxCapHeight = Infinity, maxInkHeight = Infinity) {
  return Math.min(1, maxWidth / metrics.width, maxCapHeight / capHeight,
    maxInkHeight / (metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent));
}

export function captionAnchor(text, measure, x, baseline, captionLeft, captionRight) {
  // Start at the cap body. Only ink underneath the caption can push it up.
  let top = baseline - measure("Н").actualBoundingBoxAscent;
  let prefix = "";
  const clusters = new Intl.Segmenter("ru", { granularity: "grapheme" }).segment(text);
  for (const { segment } of clusters) {
    const metrics = measure(segment);
    prefix += segment;
    const origin = x + measure(prefix).width - metrics.width;
    const left = origin - metrics.actualBoundingBoxLeft;
    const right = origin + metrics.actualBoundingBoxRight;
    if (left < captionRight && right > captionLeft) {
      top = Math.min(top, baseline - metrics.actualBoundingBoxAscent);
    }
  }
  return top;
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Не удалось прочитать обложку."));
    image.src = src;
  });
}

export function wrapTitle(title, measure) {
  const width = geometry.cards.width - geometry.cards.px * 2;
  const words = (title.trim() || "Название игры").toLocaleUpperCase("ru").split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (measure(candidate) <= width) { line = candidate; continue; }
    if (line) { lines.push(line); line = ""; }
    if (measure(word) <= width) { line = word; continue; }
    for (const character of Array.from(word)) {
      if (line && measure(line + character) > width) { lines.push(line); line = ""; }
      line += character;
    }
  }
  if (line) lines.push(line);
  const height = geometry.title.capHeight + (lines.length - 1) * geometry.title.lineHeight;
  return { lines, height, coverHeight: geometry.cards.height - geometry.cards.py * 2 - geometry.cards.innerGap - height };
}

export async function createPoster(canvas) {
  const ctx = canvas.getContext("2d");
  const [background, logo] = await Promise.all([
    loadImage(new URL("./assets/background.png", import.meta.url).href),
    loadImage(new URL("./assets/figma/4875-12917.png", import.meta.url).href),
    document.fonts.load("900 145px Druk"),
    document.fonts.load("900 60px Gilroy")
  ]);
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
    // Fit the cap body, not the current glyph's accents/round overshoot.
    // Full ink height is constrained separately by the available header area.
    const cap = ctx.measureText("Н");
    const scale = headerScale(natural, cap.actualBoundingBoxAscent + cap.actualBoundingBoxDescent,
      maxWidth, maxHeight, maxInkHeight);
    font(size * scale, "Druk");
    const metrics = ctx.measureText(text);
    const baseline = bottom - metrics.actualBoundingBoxDescent;
    ctx.fillStyle = "#fff";
    ctx.fillText(text, x, baseline);
    return { top: baseline - metrics.actualBoundingBoxAscent, baseline };
  }
  return function render(state, images) {
    const card = geometry.cards;
    ctx.clearRect(0, 0, geometry.width, geometry.height);
    ctx.drawImage(background, 0, 0, geometry.width, geometry.height);
    font(55, "Druk");
    const caption = ctx.measureText("ИГРЫ ГОДА ОТ");
    const captionHeight = caption.actualBoundingBoxAscent + caption.actualBoundingBoxDescent;
    // Reserve a 12px top inset for the entire group, including stacked accents.
    const nameRoom = card.y - 20 - 10 - captionHeight - 12;
    const nameText = (state.name.trim() || "Имя человека").toLocaleUpperCase("ru");
    const name = header(nameText,
      40, card.y - 20, 2026, 145, 108, nameRoom);
    const top = captionAnchor(nameText, text => ctx.measureText(text), 40, name.baseline,
      46 - caption.actualBoundingBoxLeft, 46 + caption.actualBoundingBoxRight);
    header("ИГРЫ ГОДА ОТ", 46, top - 10, 1900, 55);
    state.games.forEach((game, index) => {
      const x = card.x + index * (card.width + card.gap);
      const innerX = x + card.px, innerY = card.y + card.py;
      const width = card.width - card.px * 2;
      font(geometry.title.size, "Gilroy", geometry.title.tracking);
      const layout = wrapTitle(game?.name || "", text => ctx.measureText(text).width - geometry.title.tracking);
      rounded(x, card.y, card.width, card.height, 18, "#f3f0e6");
      rounded(innerX, innerY, width, layout.coverHeight, 12.75, "#1e1e1e");
      const image = images[index];
      if (image) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(innerX, innerY, width, layout.coverHeight, 12.75);
        ctx.clip();
        const scale = Math.max(width / image.width, layout.coverHeight / image.height);
        const w = image.width * scale, h = image.height * scale;
        ctx.drawImage(image, innerX + (width - w) / 2, innerY + (layout.coverHeight - h) / 2, w, h);
        ctx.restore();
      }
      font(geometry.title.size, "Gilroy", geometry.title.tracking);
      ctx.fillStyle = "#1e1e1e";
      const ascent = ctx.measureText("НАЗВАНИЕ ИГРЫ").actualBoundingBoxAscent;
      const titleTop = innerY + layout.coverHeight + card.innerGap;
      layout.lines.forEach((line, n) => ctx.fillText(line, innerX, titleTop + ascent + n * geometry.title.lineHeight));
    });
    ctx.letterSpacing = "0px";
    const mark = geometry.logo;
    ctx.drawImage(logo, (geometry.width - mark.width) / 2, mark.y, mark.width, mark.height);
    canvas.setAttribute("aria-label", `Игры года от ${state.name.trim() || "имя человека"}: ${state.games.map((game, i) => `${i + 1}. ${game?.name || "Игра не выбрана"}${images[i] ? "" : ", без обложки"}`).join("; ")}`);
  };
}
