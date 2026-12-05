// Keeps src/data/sidekickImages.json in sync with public/sidekicks.
//
// Drop a portrait named after the sidekick, e.g. `bess.jpg`. When a hero has several
// of the same sidekick, number them: `culper-spy-1.jpg`, `culper-spy-2.jpg`, ...
// The app shows every portrait of a sidekick as overlapping circles.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const IMAGE = /\.(avif|jpe?g|png|webp)$/i;

/** ["culper-spy-2.jpg", "culper-spy-1.jpg", "bess.jpg"] -> { "bess": ["bess.jpg"], "culper-spy": ["culper-spy-1.jpg", "culper-spy-2.jpg"] } */
export function buildSidekickManifest(files) {
  const groups = new Map();
  for (const file of files.filter((name) => IMAGE.test(name))) {
    const base = file.replace(IMAGE, "");
    const match = base.match(/^(.*?)-(\d+)$/);
    const key = match ? match[1] : base;
    const order = match ? Number(match[2]) : 0;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ file, order });
  }
  return Object.fromEntries(
    [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, list]) => [key, list.sort((a, b) => a.order - b.order || a.file.localeCompare(b.file)).map((item) => item.file)]),
  );
}

export async function runSidekickSync({ root = dirname(dirname(fileURLToPath(import.meta.url))) } = {}) {
  const imagesDir = join(root, "public", "sidekicks");
  const target = join(root, "src", "data", "sidekickImages.json");
  let files = [];
  try {
    files = await readdir(imagesDir);
  } catch {
    // No folder yet: an empty manifest is fine.
  }
  const text = `${JSON.stringify(buildSidekickManifest(files), null, 2)}\n`;
  let current = "";
  try {
    current = await readFile(target, "utf8");
  } catch {
    // First run.
  }
  if (current !== text) {
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, text);
  }
  return { changed: current !== text };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  runSidekickSync().then(({ changed }) => console.log(changed ? "[sidekicks] manifest updated" : "[sidekicks] up to date"));
}
