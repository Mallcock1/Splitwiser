// Generates PWA PNG icons + screenshots with a pure-Node PNG encoder (no deps).
import zlib from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

const TEAL = [0x1c, 0xc2, 0x9f];
const WHITE = [0xff, 0xff, 0xff];
const BG = [0xf7, 0xf9, 0xfa];

function makeCanvas(w, h, fill) {
  const buf = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    buf[i * 4] = fill[0];
    buf[i * 4 + 1] = fill[1];
    buf[i * 4 + 2] = fill[2];
    buf[i * 4 + 3] = fill.length > 3 ? fill[3] : 0xff;
  }
  return { w, h, buf };
}

function setPx(c, x, y, color, a = 0xff) {
  if (x < 0 || y < 0 || x >= c.w || y >= c.h) return;
  const i = (y * c.w + x) * 4;
  const ca = a / 255;
  c.buf[i] = Math.round(color[0] * ca + c.buf[i] * (1 - ca));
  c.buf[i + 1] = Math.round(color[1] * ca + c.buf[i + 1] * (1 - ca));
  c.buf[i + 2] = Math.round(color[2] * ca + c.buf[i + 2] * (1 - ca));
  c.buf[i + 3] = 0xff;
}

function fillRoundRect(c, x0, y0, w, h, r, color) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      // rounded-corner test
      let cx = x, cy = y;
      if (x < x0 + r && y < y0 + r) { cx = x0 + r; cy = y0 + r; }
      else if (x > x0 + w - r - 1 && y < y0 + r) { cx = x0 + w - r - 1; cy = y0 + r; }
      else if (x < x0 + r && y > y0 + h - r - 1) { cx = x0 + r; cy = y0 + h - r - 1; }
      else if (x > x0 + w - r - 1 && y > y0 + h - r - 1) { cx = x0 + w - r - 1; cy = y0 + h - r - 1; }
      else { setPx(c, x, y, color); continue; }
      const d = Math.hypot(x - cx, y - cy);
      if (d <= r) setPx(c, x, y, color, d > r - 1 ? (r - d) * 255 : 255);
    }
  }
}

// Capsule (rounded-cap thick line) from (x1,y1) to (x2,y2)
function drawCapsule(c, x1, y1, x2, y2, thickness, color) {
  const r = thickness / 2;
  const minX = Math.floor(Math.min(x1, x2) - r), maxX = Math.ceil(Math.max(x1, x2) + r);
  const minY = Math.floor(Math.min(y1, y2) - r), maxY = Math.ceil(Math.max(y1, y2) + r);
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      let t = ((x - x1) * dx + (y - y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const px = x1 + t * dx, py = y1 + t * dy;
      const d = Math.hypot(x - px, y - py);
      if (d <= r) setPx(c, x, y, color, d > r - 1 ? (r - d) * 255 : 255);
    }
  }
}

// Draw the Splitwiser logo (3 white bars) on a square region.
function drawLogo(c, x0, y0, size, withBg) {
  if (withBg) fillRoundRect(c, x0, y0, size, size, size * 0.1875, TEAL);
  const t = size * 0.078;
  const lineX1 = x0 + size * 0.25;
  const lineX2 = x0 + size * 0.75;
  drawCapsule(c, lineX1, y0 + size * 0.34, lineX2, y0 + size * 0.34, t, WHITE);
  drawCapsule(c, lineX1, y0 + size * 0.5, lineX2, y0 + size * 0.5, t, WHITE);
  drawCapsule(c, lineX1, y0 + size * 0.66, x0 + size * 0.5625, y0 + size * 0.66, t, WHITE);
}

function encodePNG(c) {
  const { w, h, buf } = c;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0; // filter: none
    buf.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });

  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])) >>> 0, 0);
    return Buffer.concat([len, typeBuf, data, crc]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return c ^ 0xffffffff;
}

mkdirSync(ROOT, { recursive: true });

// --- Icons (square, full-bleed so they double as maskable) ---
for (const size of [192, 512]) {
  const c = makeCanvas(size, size, TEAL);
  drawLogo(c, 0, 0, size, false);
  writeFileSync(join(ROOT, `icon-${size}.png`), encodePNG(c));
}
// Maskable: keep logo within the safe zone (~80%) on full-bleed teal.
for (const size of [192, 512]) {
  const c = makeCanvas(size, size, TEAL);
  const inset = size * 0.1;
  drawLogo(c, inset, inset, size - inset * 2, false);
  writeFileSync(join(ROOT, `icon-maskable-${size}.png`), encodePNG(c));
}

// --- Screenshots ---
function screenshot(w, h, file) {
  const c = makeCanvas(w, h, BG);
  // header bar
  fillRoundRect(c, 0, 0, w, Math.round(h * 0.09), 0, TEAL);
  const logo = Math.round(Math.min(w, h) * 0.22);
  drawLogo(c, (w - logo) / 2, (h - logo) / 2 - h * 0.05, logo, true);
  writeFileSync(join(ROOT, file), encodePNG(c));
}
screenshot(1280, 720, "screenshot-wide.png");
screenshot(720, 1280, "screenshot-narrow.png");

console.log("PWA assets generated.");
