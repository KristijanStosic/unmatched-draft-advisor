import { useEffect, useState } from "react";
import { cardBackThumb } from "@/lib/thumbs";
import { parseMatchupCsv, parseOverallWinRatesCsv } from "@/lib/csvParser";

// The "variant" files (from the data source) win when both are in public/data; the old names still work.
const MATCHUPS_FILES = ["hero-variant-matchups-unmatched.csv", "hero-matchups-unmatched.csv"];
const OVERALL_FILES = ["hero-variant-win-rates-unmatched.csv", "hero-win-rates-unmatched.csv"];

/* The first file that exists. A missing file can come back as the app's index.html, which is not a CSV. */
async function fetchFirstCsv(names) {
  for (const name of names) {
    const response = await fetch(`${import.meta.env.BASE_URL}data/${name}`, { cache: "no-cache" });
    if (!response.ok) continue;
    const text = await response.text();
    if (!/^\s*</.test(text)) return text;
  }
  throw new Error(`Nedostaje CSV fajl u public/data (${names[names.length - 1]}).`);
}

/* Lists and grids get the small copy of the card art (`image`); `imageFull` keeps the original for large displays. */
const withThumb = (hero) => {
  const slug = hero.image?.split("/").pop()?.replace(/\.jpg$/, "");
  return slug ? { ...hero, imageFull: hero.image, image: cardBackThumb(slug) } : hero;
};

/* Loads the two CSV files from public/data once, when the app starts. */
export function useHeroData() {
  const [state, setState] = useState({ heroes: [], allHeroes: [], matchups: [], overall: new Map(), isLoading: true, error: "" });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [matchText, overallText] = await Promise.all([fetchFirstCsv(MATCHUPS_FILES), fetchFirstCsv(OVERALL_FILES)]);
        const overall = parseOverallWinRatesCsv(overallText);
        const parentNames = Object.fromEntries([...overall.values()].filter((item) => item.variants).map((item) => [item.slug, item.name]));
        const parsed = parseMatchupCsv(matchText, parentNames);
        if (active) setState({ heroes: parsed.heroes.map(withThumb), allHeroes: parsed.allHeroes.map(withThumb), matchups: parsed.matchups, overall, isLoading: false, error: "" });
      } catch (e) {
        if (active) setState((old) => ({ ...old, isLoading: false, error: e.message }));
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return state;
}
