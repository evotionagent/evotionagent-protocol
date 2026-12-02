// Derives web assets from brand/ at build time.
// Source of truth: brand/LOGO EVOTION PNG...png (RGBA, colortype 6, 3,371,593 fully transparent
// pixels stored as pure black). Resizes run through sharp/libvips, which premultiplies alpha
// before interpolation, so the black under transparent regions never bleeds into edges.
// The check at the end fails the build if an edge pixel is darker than it should be.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const SRC = path.join(root, 'brand', 'LOGO EVOTION PNG...png');
const SRC_OPAQUE = path.join(root, 'brand', 'LOGO EVOTION PNG.png');
const out = path.join(root, 'public');
fs.mkdirSync(path.join(out, 'img'), { recursive: true });

// Palette provenance (sampled, never invented):
//   #0b1613 ink      brand/LOGO EVOTION PNG.png pixel (50,50)   — logo field
//   #02f897 green    brand/LOGO EVOTION PNG.png pixel (1000,950) — upper arc
//   #fcfcfc white    brand/LOGO EVOTION PNG.png pixel (1000,1400) — lower arc
const GREEN = [0x02, 0xf8, 0x97];
const WHITE = [0xfc, 0xfc, 0xfc];
const INK = '#0b1613';

const meta = await sharp(SRC).metadata();
if (meta.channels !== 4) throw new Error('expected RGBA source');

// glyph bounding box from alpha
const { data, info } = await sharp(SRC).raw().toBuffer({ resolveWithObject: true });
let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0;
for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
  if (data[(y * info.width + x) * 4 + 3] > 8) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
}
const gw = x1 - x0 + 1, gh = y1 - y0 + 1, side = Math.round(Math.max(gw, gh) * 1.16);
const left = Math.max(0, Math.round((x0 + x1) / 2 - side / 2));
const top = Math.max(0, Math.round((y0 + y1) / 2 - side / 2));
const crop = { left, top, width: Math.min(side, info.width - left), height: Math.min(side, info.height - top) };

for (const s of [64, 128, 512]) {
  await sharp(SRC).extract(crop).resize(s, s, { kernel: 'lanczos3' }).png({ compressionLevel: 9 })
    .toFile(path.join(out, 'img', `logo-${s}.png`));
}
await sharp(SRC_OPAQUE).resize(180, 180).png().toFile(path.join(out, 'apple-touch-icon.png'));

// fringe check: every semi-transparent pixel of the 128 mark must keep its hue (green or white family)
{
  const r = await sharp(path.join(out, 'img', 'logo-128.png')).raw().toBuffer({ resolveWithObject: true });
  let bad = 0;
  for (let i = 0; i < r.data.length; i += 4) {
    const a = r.data[i + 3]; if (a < 40 || a === 255) continue;
    const [R, G, B] = [r.data[i], r.data[i + 1], r.data[i + 2]];
    const greenOk = G > 200 && R < 40 && B > 100 && B < 200; const whiteOk = R > 200 && G > 200 && B > 200; if (!greenOk && !whiteOk) { bad++; if (bad < 6) console.log("px", R, G, B, a); }
  }
  if (bad > 0) throw new Error(`premultiply check failed: ${bad} dark-fringe pixels`);
}

// favicon: 32x32 pixel grid of the real glyph, run-length merged into rects
const N = 32;
const g = await sharp(SRC).extract(crop).resize(N, N, { kernel: 'lanczos3' }).raw().toBuffer();
const dist = (p, c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
const cls = [];
for (let y = 0; y < N; y++) {
  const row = [];
  for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, a = g[i + 3], p = [g[i], g[i + 1], g[i + 2]];
    row.push(a < 110 ? null : dist(p, GREEN) <= dist(p, WHITE) ? 'g' : 'w');
  }
  cls.push(row);
}
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
let rects = '';
for (let y = 0; y < N; y++) {
  let x = 0;
  while (x < N) {
    const c = cls[y][x];
    if (!c) { x++; continue; }
    let e = x; while (e + 1 < N && cls[y][e + 1] === c) e++;
    rects += `<rect x="${x}" y="${y}" width="${e - x + 1}" height="1" fill="${hex(c === 'g' ? GREEN : WHITE)}"/>`;
    x = e + 1;
  }
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect width="32" height="32" rx="6" fill="${INK}"/>${rects}</svg>\n`;
if (svg.includes('--')) throw new Error('favicon contains a double hyphen');
fs.writeFileSync(path.join(out, 'favicon.svg'), svg);
console.log('assets ok', { crop, favicon: svg.length + ' bytes' });
