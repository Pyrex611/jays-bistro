// One-time / repeatable image optimisation for seed dish photos in public/menu.
// Outputs a 800x600 (full) and 400x300 (-400) 4:3 JPEG for every local photo, converts legacy PNGs to .jpg,
// and removes duplicate/unused PNG sources. Run: npm run images:optimize
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const DIR = path.resolve("public/menu");
const SOURCE_EXT = new Set([".jpg", ".jpeg", ".png"]);
const SIZE = { width: 800, height: 600 };
const THUMB = { width: 400, height: 300 };
const JPEG = { quality: 74, mozjpeg: true, progressive: true };
const COVER = { fit: "cover", position: "attention" };

const files = fs.readdirSync(DIR).filter((f) => SOURCE_EXT.has(path.extname(f).toLowerCase()) && !/-400\.jpe?g$/i.test(f));

const groups = new Map();
for (const file of files) {
  const base = path.basename(file, path.extname(file));
  const group = groups.get(base) ?? [];
  group.push(file);
  groups.set(base, group);
}

let before = 0;
let after = 0;
const removed = [];

for (const [base, group] of groups) {
  // Prefer an existing .jpg (e.g. chicken-caesar-salad.jpg) over a legacy .png of the same name.
  const source = group.find((f) => /\.jpe?g$/i.test(f)) ?? group[0];
  const sourcePath = path.join(DIR, source);
  before += fs.statSync(sourcePath).size;
  const input = await fs.promises.readFile(sourcePath);

  const fullPath = path.join(DIR, `${base}.jpg`);
  const thumbPath = path.join(DIR, `${base}-400.jpg`);
  await sharp(input).resize(SIZE.width, SIZE.height, COVER).jpeg(JPEG).toFile(fullPath);
  await sharp(input).resize(THUMB.width, THUMB.height, COVER).jpeg(JPEG).toFile(thumbPath);
  after += fs.statSync(fullPath).size + fs.statSync(thumbPath).size;

  for (const file of group) {
    if (file.toLowerCase().endsWith(".png")) {
      fs.rmSync(path.join(DIR, file));
      removed.push(file);
    }
  }
  console.log(`${base}: ${group.join(", ")} -> ${base}.jpg + ${base}-400.jpg`);
}

console.log(`\n${groups.size} photos optimised. Source ${(before / 1024).toFixed(0)} KB -> ${(after / 1024).toFixed(0)} KB (with 400w variants).`);
if (removed.length) console.log(`Removed legacy PNGs: ${removed.join(", ")}`);
