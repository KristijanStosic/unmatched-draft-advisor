import { useEffect, useState } from "react";
import { parseMatchupCsv, parseOverallWinRatesCsv } from "@/lib/csvParser";

const MATCHUPS_FILE = "hero-matchups-unmatched.csv";
const OVERALL_FILE = "hero-win-rates-unmatched.csv";

/* Loads the two CSV files from public/data once, when the app starts. */
export function useHeroData() {
  const [state, setState] = useState({ heroes: [], matchups: [], overall: new Map(), isLoading: true, error: "" });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const paths = [MATCHUPS_FILE, OVERALL_FILE].map((name) => `${import.meta.env.BASE_URL}data/${name}`);
        const responses = await Promise.all(paths.map((path) => fetch(path, { cache: "no-store" })));
        if (!responses[0].ok || !responses[1].ok) throw new Error("Nedostaje jedan od CSV fajlova u public/data.");
        const [matchText, overallText] = await Promise.all(responses.map((response) => response.text()));
        const parsed = parseMatchupCsv(matchText);
        const overall = parseOverallWinRatesCsv(overallText);
        if (active) setState({ heroes: parsed.heroes, matchups: parsed.matchups, overall, isLoading: false, error: "" });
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
