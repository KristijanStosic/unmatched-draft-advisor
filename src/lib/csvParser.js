import Papa from "papaparse";

function readRows(csvText, required) {
  const result = Papa.parse(csvText.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });
  if (result.errors.length)
    throw new Error(`Neispravan CSV: ${result.errors[0].message}`);
  const missing = required.filter((col) => !result.meta.fields?.includes(col));
  if (missing.length)
    throw new Error(`Nedostaju kolone: ${missing.join(", ")}`);
  return result.data;
}

const clean = (value) => value?.trim().toLowerCase() || "";
const titleCase = (slug) => slug.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

/*
 * The matchup CSV may contain hero variants (for example "Yennefer" and "Triss" of the card "Yennefer & Triss"): such a row
 * has a "Hero A/B Parent Slug". Variants are separate entries in `allHeroes`; their parents are added as heroes of their
 * own (the roster and the draft work with the parents, the Matchups dialog can use every entry).
 * `parentNames` maps a parent slug to its display name (the win-rate CSV has it).
 */
export function parseMatchupCsv(csvText, parentNames = {}) {
  const rows = readRows(csvText, [
    "Hero A",
    "Hero A Slug",
    "Hero B",
    "Hero B Slug",
    "Games",
    "Hero A Wins",
  ]);
  const base = import.meta.env.BASE_URL;
  const heroesMap = new Map();
  const parents = new Map();
  for (const row of rows) {
    for (const side of ["A", "B"]) {
      const name = row[`Hero ${side}`]?.trim();
      const slug = clean(row[`Hero ${side} Slug`]);
      const parent = clean(row[`Hero ${side} Parent Slug`]);
      if (name && slug && !heroesMap.has(slug))
        heroesMap.set(slug, {
          name,
          slug,
          ...(parent && parent !== slug ? { parent } : {}),
          image: `${base}card-back-images/${parent && parent !== slug ? parent : slug}.jpg`,
        });
      if (parent && parent !== slug) parents.set(parent, [...(parents.get(parent) || []), slug]);
    }
  }
  if (!heroesMap.size) throw new Error("Matchup CSV nema heroja.");
  for (const [slug, variants] of parents) {
    const existing = heroesMap.get(slug);
    const unique = [...new Set(variants)].sort();
    if (existing) heroesMap.set(slug, { ...existing, variants: unique });
    else heroesMap.set(slug, { name: parentNames[slug] || titleCase(slug), slug, variants: unique, image: `${base}card-back-images/${slug}.jpg` });
  }
  const byName = (a, b) => a.name.localeCompare(b.name);
  const allHeroes = [...heroesMap.values()].sort(byName);
  return { heroes: allHeroes.filter((hero) => !hero.parent), allHeroes, matchups: rows };
}

/*
 * Overall win rates. Rows of hero variants carry "Parent Hero" / "Parent Slug"; the parent gets the sum of its variants
 * (unless the file has a row for the parent itself).
 */
export function parseOverallWinRatesCsv(csvText) {
  const rows = readRows(csvText, [
    "Hero",
    "Hero Slug",
    "Games Played",
    "Wins",
    "Losses",
    "Win Rate %",
  ]);
  const result = new Map();
  const parentNames = new Map();
  for (const row of rows) {
    const slug = clean(row["Hero Slug"]);
    const parent = clean(row["Parent Slug"]);
    const games = Number(row["Games Played"]);
    const wins = Number(row.Wins);
    if (
      !slug ||
      !Number.isFinite(games) ||
      !Number.isFinite(wins) ||
      games < 0 ||
      wins < 0 ||
      wins > games
    )
      continue;
    result.set(slug, {
      name: row.Hero,
      slug,
      ...(parent && parent !== slug ? { parent } : {}),
      games,
      wins,
      losses: games - wins,
      winRate: games ? (wins / games) * 100 : null,
    });
    if (parent && parent !== slug && row["Parent Hero"]?.trim()) parentNames.set(parent, row["Parent Hero"].trim());
  }
  if (!result.size) throw new Error("Overall CSV nema validnih statistika.");
  const sums = new Map();
  for (const item of [...result.values()]) {
    if (!item.parent) continue;
    const sum = sums.get(item.parent) || { games: 0, wins: 0, variants: [] };
    sum.games += item.games;
    sum.wins += item.wins;
    sum.variants.push(item.slug);
    sums.set(item.parent, sum);
  }
  for (const [slug, sum] of sums) {
    if (result.has(slug)) continue;
    result.set(slug, {
      name: parentNames.get(slug) || titleCase(slug),
      slug,
      variants: sum.variants.sort(),
      games: sum.games,
      wins: sum.wins,
      losses: sum.games - sum.wins,
      winRate: sum.games ? (sum.wins / sum.games) * 100 : null,
    });
  }
  return result;
}
