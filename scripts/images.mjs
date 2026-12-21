// Pre-build: cut each product photo in public/img/products to the widths the pages show it at, so a 64px
// thumbnail is a few KB and not the full-size file. Output goes to public/img/products/w/<name>-<width>.webp
// (ignored by git: the build makes it). Skips files that are already up to date.
// The widths must match WIDTHS in src/lib/img.ts.
import sharp from "sharp";
import { readdirSync, mkdirSync, statSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, parse } from "node:path";

const WIDTHS = [128, 192, 320, 640];
const src = new URL("../public/img/products/", import.meta.url).pathname;
const out = join(src, "w");
mkdirSync(out, { recursive: true });

// Each photo's own shape (width, height), read by src/lib/img.ts so the product page can hold a box of the photo's
// shape before the photo arrives (no blank bands round a wide photo, and nothing moves when it loads).
const shapes = {};
let made = 0, kept = 0;
for (const file of readdirSync(src).sort()) {
  if (!/\.(webp|png|jpe?g)$/i.test(file)) continue;
  const from = join(src, file);
  const meta = await sharp(from).metadata();
  const turned = (meta.orientation ?? 1) >= 5; // stored on its side
  shapes[`/img/products/${file}`] = turned ? [meta.height, meta.width] : [meta.width, meta.height];
  const mtime = statSync(from).mtimeMs;
  for (const w of WIDTHS) {
    const to = join(out, `${parse(file).name}-${w}.webp`);
    if (existsSync(to) && statSync(to).mtimeMs >= mtime) { kept++; continue; }
    await sharp(from)
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: w <= 192 ? 78 : 80, effort: 5 })
      .toFile(to);
    made++;
  }
}
const shapeFile = new URL("../src/lib/photo-shapes.json", import.meta.url).pathname;
const text = `${JSON.stringify(shapes, null, 0).replace(/\],/g, "],\n")}\n`;
if (!existsSync(shapeFile) || readFileSync(shapeFile, "utf8") !== text) writeFileSync(shapeFile, text);
console.log(`images: ${made} made, ${kept} already up to date, widths ${WIDTHS.join(", ")}`);
