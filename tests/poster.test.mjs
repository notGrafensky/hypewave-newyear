import test from "node:test";
import assert from "node:assert/strict";
import { geometry, headerScale, captionAnchor, wrapTitle } from "../poster.mjs";

test("poster preserves intrinsic size and fixed card geometry", () => {
  assert.equal(geometry.width, 2106);
  assert.equal(geometry.height, 1350);
  assert.equal(geometry.cards.width, 654);
  assert.equal(geometry.cards.height, 969);
});

test("logo stays bottom-aligned and centered without resizing", () => {
  const mark = geometry.logo;
  assert.equal((geometry.width - mark.width) / 2 + mark.width / 2, 1053);
  assert.deepEqual(mark, { y: 1235, width: 69.28, height: 84.23 });
});

test("title wrapping preserves fixed text size and reduces cover height", () => {
  const measure = text => Array.from(text).length * 40;
  assert.deepEqual(wrapTitle("Hades", measure).lines, ["HADES"]);
  assert.equal(wrapTitle("Hades", measure).coverHeight, 885);
  const wrapped = wrapTitle("A sufficiently long game title", measure);
  assert.ok(wrapped.lines.length > 1);
  assert.equal(wrapped.coverHeight, 885 - (wrapped.lines.length - 1) * 60);
  assert.ok(wrapped.lines.every(line => measure(line) <= 628));
});

test("long words wrap without loss; empty title uses original placeholder", () => {
  const measure = text => Array.from(text).length * 40;
  const word = "W".repeat(80);
  const layout = wrapTitle(word, measure);
  assert.equal(layout.lines.join(""), word);
  assert.ok(layout.coverHeight > 0);
  assert.equal(wrapTitle("", measure).lines.join(" "), "НАЗВАНИЕ ИГРЫ");
});

test("Й and round overshoot do not shrink a name that fits the header", () => {
  const plain = { width: 1338, actualBoundingBoxAscent: 110, actualBoundingBoxDescent: 3 };
  const accented = { width: 1495, actualBoundingBoxAscent: 142, actualBoundingBoxDescent: 3 };
  assert.equal(headerScale(plain, 108, 2026, 108, 149), 1);
  assert.equal(headerScale(accented, 108, 2026, 108, 149), 1);
});

test("wide names still shrink; unusually tall marks stay inside the header", () => {
  const wide = { width: 4000, actualBoundingBoxAscent: 142, actualBoundingBoxDescent: 3 };
  assert.equal(headerScale(wide, 108, 2026, 108, 149), 2026 / 4000);
  const tall = { width: 1000, actualBoundingBoxAscent: 290, actualBoundingBoxDescent: 8 };
  assert.equal(headerScale(tall, 108, 2026, 108, 149), 0.5);
});

function measureHeader(text) {
  const characters = Array.from(text);
  const accented = /[ЙЁ\u0301]/.test(text);
  const width = characters.filter(character => character !== "\u0301").length * 100;
  return {
    width, actualBoundingBoxLeft: 0, actualBoundingBoxRight: width,
    actualBoundingBoxAscent: accented ? 142 : 108, actualBoundingBoxDescent: 0
  };
}

test("accent beyond the caption does not enlarge the line gap", () => {
  assert.equal(captionAnchor("ГРАФЕНСКИ", measureHeader, 40, 220, 46, 650), 112);
  assert.equal(captionAnchor("ГРАФЕНСКИЙ", measureHeader, 40, 220, 46, 650), 112);
});

test("accent underneath the caption keeps actual ink separated", () => {
  assert.equal(captionAnchor("ЙГРАФЕНСКИ", measureHeader, 40, 220, 46, 650), 78);
  assert.equal(captionAnchor("ЁЖИК", measureHeader, 40, 220, 46, 650), 78);
});

test("combining marks remain attached to their base when locating collisions", () => {
  assert.equal(captionAnchor("А\u0301БВ", measureHeader, 40, 220, 46, 650), 78);
  assert.equal(captionAnchor("ГРАФЕНСКИ\u0301", measureHeader, 40, 220, 46, 650), 112);
});
