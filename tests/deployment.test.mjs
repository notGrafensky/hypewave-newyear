import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");

test("main route serves only the search editor with fresh entrypoint URLs", async () => {
  const html = await read("index.html");
  assert.ok(html.includes('id="selection"'));
  assert.ok(html.includes('src="app.js?v=4"'));
  assert.ok(html.includes('href="styles.css?v=5"'));
  assert.ok(html.includes('<span>HYPEWAVE ПОЗДРАВЛЯЕТ</span>'));
  assert.ok(html.includes('<span>АНАЛ.ОТДЕЛ С НОВЫМ ГОДОМ!</span>'));
  assert.ok(!/editor-form|cover-tools|cover-file|game-template/.test(html));
  assert.ok(!html.includes("Поиск и обложки:"));
  const app = await read("app.js");
  assert.ok(app.includes('from "./poster.mjs?v=4"'));
  assert.ok(app.includes('indexedDB.open("games-of-the-year-v2", 1)'));
  assert.ok(!app.includes("Обложка добавлена"));
});

test("footer repeats the original logo as an accessible external Telegram link", async () => {
  const html = await read("index.html");
  const link = html.match(/<a class="brand-link"[^>]*>[\s\S]*?<\/a>/)?.[0];
  assert.ok(link);
  assert.ok(link.includes('href="https://t.me/hypewave"'));
  assert.ok(link.includes('target="_blank"'));
  assert.ok(link.includes('rel="noopener noreferrer"'));
  assert.ok(link.includes('aria-label="Hypewave в Telegram'));
  assert.ok(link.includes('src="assets/figma/4875-12917.png"'));
  assert.ok(html.indexOf(link) > html.indexOf('id="download-hint"'));
  assert.ok(html.indexOf(link) > html.indexOf("</canvas>"));
  assert.ok(html.indexOf(link) < html.indexOf("</footer>"));
});

test("old v2 URL redirects to the root, without a second editor bundle", async () => {
  const html = await read("v2/index.html");
  assert.ok(html.includes('http-equiv="refresh" content="0; url=../"'));
  assert.ok(html.includes('location.replace(new URL("../", window.location.href).href)'));
  assert.ok(html.includes('href="../"'));
  assert.ok(!html.includes('id="selection"'));
  for (const file of ["v2/app.js", "v2/styles.css", "v2/poster.mjs"]) {
    await assert.rejects(access(new URL(file, root)), { code: "ENOENT" });
  }
});

test("root stylesheet and renderer resolve all local assets without the legacy editor", async () => {
  const css = await read("styles.css");
  assert.ok(!css.includes("@import"));
  assert.ok(!/poster-controls|inline-input|cover-tools|cover-file/.test(css));
  assert.ok(css.includes("prefers-reduced-motion"));
  const poster = await read("poster.mjs");
  assert.ok(poster.includes('new URL("./assets/background.png", import.meta.url)'));
  for (const asset of [
    "assets/background.png", "assets/figma/4875-12917.png",
    "heavy-900-fa32ff170e.otf", "Gilroy-Heavy.ttf", ".nojekyll"
  ]) await access(new URL(asset, root));
});
