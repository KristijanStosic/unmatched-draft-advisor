// Same job as scripts/make_thumbs.py, for people without Python: makes small copies of the big pictures
// (card-back-thumbs, avatars-sm, maps-sm) and writes src/data/thumbs.json.
//   npm install --save-dev sharp      (once)
//   node scripts/make_thumbs.mjs      (again after adding a hero or a map; only missing or older copies are made)
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs"
import { dirname, extname, join } from "node:path"
import { fileURLToPath } from "node:url"

let sharp
try {
  sharp = (await import("sharp")).default
} catch {
  console.error("The package 'sharp' is missing. Run:  npm install --save-dev sharp")
  process.exit(1)
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const pub = join(root, "public")
const SETS = [
  ["cardBack", "card-back-images", "card-back-thumbs", 320, 76],
  ["avatars", "avatars", "avatars-sm", 128, 82],
  ["maps", "maps", "maps-sm", 200, 78],
]

const manifest = {}
for (const [key, srcName, dstName, width, quality] of SETS) {
  const src = join(pub, srcName)
  const dst = join(pub, dstName)
  if (!existsSync(src)) {
    manifest[key] = []
    continue
  }
  mkdirSync(dst, { recursive: true })
  const names = readdirSync(src).filter((f) => [".jpg", ".jpeg"].includes(extname(f).toLowerCase())).sort()
  for (const f of names) {
    const out = join(dst, f)
    if (existsSync(out) && statSync(out).mtimeMs >= statSync(join(src, f)).mtimeMs) continue
    await sharp(join(src, f)).resize({ width, withoutEnlargement: true }).jpeg({ quality, progressive: true, mozjpeg: true }).toFile(out)
  }
  for (const f of readdirSync(dst)) if (!names.includes(f)) rmSync(join(dst, f)) // the original is gone
  manifest[key] = names.map((f) => (key === "maps" ? f : f.replace(/\.jpe?g$/i, "")))
  console.log(`${srcName}: ${names.length} -> ${dstName}`)
}
writeFileSync(join(root, "src", "data", "thumbs.json"), `${JSON.stringify(manifest, null, 1)}\n`)
