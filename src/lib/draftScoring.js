// Matchup scoring for the tier draft (ported from unmatched-draft-scorer: model.py and criteria.py).
// Sale's scoring turns a win rate into points with fixed tiers; Komarica's (linear) scoring is
// (win rate - 50) / 10 points, trusted by games / (games + 5).

export const DEFAULT_SETTINGS = {
  criteria: [
    { threshold: 60, pts: 1, color: "#57DB1C" },
    { threshold: 45, pts: 0.5, color: "#3020B7" },
    { threshold: 0, pts: -1, color: "#D20707" },
  ],
  confMinGames: 5, // Sale's: matchups under this many games are multiplied by confCoeff
  confCoeff: 0,
  linearPpPerPoint: 10,
  priorGames: 5,
  salesAttempts: 1000,
  komaricaAttempts: 10,
  fairPercent: 80,
  fairMaxAttempts: 1000,
  mbmpAttempts: 200,
  mbmpRange: [40, 60],
  mbmpCore: [45, 55],
  mbmpCoreBonus: 1.25,
  unknownAttempts: 200,
};

export const MAX_TIERS = 8;
export const TIER_COLORS = [
  ["Bright Red", "#D20707"], ["Dark Red", "#7E1414"], ["Light Red", "#F85A5A"], ["Bright Purple", "#5C4AF1"],
  ["Deep Blue", "#3020B7"], ["Dark Blue", "#251A8A"], ["Light Blue", "#4FABF8"], ["Light Green", "#91F877"],
  ["Dark Green", "#199A17"], ["Bright Green", "#57DB1C"],
];

/** Fresh copy of the default settings (the criteria list is editable). */
export const defaultSettings = () => ({ ...DEFAULT_SETTINGS, criteria: DEFAULT_SETTINGS.criteria.map((c) => ({ ...c })) });

/**
 * `index` is the app's matchup index (buildMatchupIndex): "a|b" -> { games, wins } for hero a against b.
 * `custom` (math mode) is a Map "a|b" -> { wr, games|null } that replaces the loaded data for that pair, both directions.
 * Returns the scoring functions for those matchups.
 */
export function createScorer(index, settings = DEFAULT_SETTINGS, custom = null) {
  const s = settings;
  const criteria = [...s.criteria].sort((a, b) => b.threshold - a.threshold);

  /** { wr, games } of a against b (win rate in %), or null when the heroes never met. */
  function getWr(a, b) {
    const own = custom?.get(`${a}|${b}`);
    if (own) return { wr: own.wr, games: own.games };
    const data = index.get(`${a}|${b}`);
    return data?.games ? { wr: (data.wins / data.games) * 100, games: data.games } : null;
  }

  function salePoints(wr, games) {
    for (const c of criteria) {
      if (wr >= c.threshold) return games != null && games < s.confMinGames ? c.pts * s.confCoeff : c.pts;
    }
    return 0;
  }

  const linearWeight = (games) => {
    if (games == null) return 1;
    const g = Math.max(games, 0);
    return g + s.priorGames > 0 ? g / (g + s.priorGames) : 1;
  };

  /** Points of one matchup. scoring: 'tiers' (Sale's) or 'linear' (Komarica's). */
  function matchupPoints(wr, games, scoring = "tiers") {
    return scoring === "linear" ? ((wr - 50) / s.linearPpPerPoint) * linearWeight(games) : salePoints(wr, games);
  }

  /** MBMP: log(1 + games) for win rates inside mbmpRange, times the bonus inside mbmpCore. */
  function mbmpValue(wr, games) {
    if (wr < s.mbmpRange[0] || wr > s.mbmpRange[1]) return 0;
    const value = Math.log1p(Math.max(games || 0, 0));
    return wr >= s.mbmpCore[0] && wr <= s.mbmpCore[1] ? value * s.mbmpCoreBonus : value;
  }

  /** A hero's points against everyone else in the roster, with the details of every matchup. */
  function scoreHero(hero, roster, scoring = "tiers") {
    let points = 0;
    const matchups = [];
    for (const opp of roster) {
      if (opp === hero) continue;
      const found = getWr(hero, opp);
      if (!found) {
        matchups.push({ opp, wr: null, pts: 0, games: null });
        continue;
      }
      const pts = matchupPoints(found.wr, found.games, scoring);
      points += pts;
      matchups.push({ opp, wr: found.wr, pts, games: found.games });
    }
    return { hero, points, matchups };
  }

  /** Every hero scored against the rest of the roster, best first. */
  const scoreRoster = (roster, scoring = "tiers") =>
    roster.map((hero) => scoreHero(hero, roster, scoring)).sort((a, b) => b.points - a.points);

  /** Same as getWr but from the loaded data only. */
  function loadedWr(a, b) {
    const data = index.get(`${a}|${b}`);
    return data?.games ? { wr: (data.wins / data.games) * 100, games: data.games } : null;
  }

  return { settings: s, getWr, loadedWr, matchupPoints, mbmpValue, scoreHero, scoreRoster };
}

/** Custom matchups as a list [{ a, b, wr, games|null }] (a wins wr % of games) -> the Map createScorer expects. */
export function customMap(list) {
  const map = new Map();
  for (const { a, b, wr, games } of list) {
    map.set(`${a}|${b}`, { wr, games });
    map.set(`${b}|${a}`, { wr: 100 - wr, games });
  }
  return map;
}

/** Adds or replaces a custom matchup (a replaces any b vs a). Throws an Error for the user on bad input. */
export function withCustomMatchup(list, { a, b, wr, games }) {
  if (!a || !b) throw new Error("Pick both heroes.");
  if (a === b) throw new Error("Pick two different heroes.");
  if (!Number.isFinite(wr) || wr < 0 || wr > 100) throw new Error("Win rate must be between 0 and 100.");
  if (games != null && (!Number.isInteger(games) || games < 0)) throw new Error("Games must be a whole number, 0 or more.");
  return [...list.filter((m) => !(m.a === a && m.b === b) && !(m.a === b && m.b === a)), { a, b, wr, games }];
}
