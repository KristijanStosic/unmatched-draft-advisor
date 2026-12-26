import { playerStats } from "./engine.js";
import { adjustmentTotals, groupStandings } from "./store.js";

/* Extra overviews for the admin. They only read a group; the no-show bonus reaches the overall standings only when the admin confirms it (an adjustment of the group, which can be undone). */
export const BONUS_LABEL = "No-show bonus";

export const BONUS_WINS = 4; // every 4 wins of a player who missed a tournament give 1 extra point
export const RECORDS = ["4-0", "3-1", "2-2", "1-3", "0-4"];
const keyOf = (name) => name.trim().toLowerCase();

/**
 * Tournament days that exist only as games outside tournaments: all such games with the same date are one tournament
 * (one tournament is played on one day). Dates the admin marked as "not a tournament" (group.skipDates) and games without a date are left out.
 * Returns [{ date, name, players: Set(keys), names, games, skipped }] by date; `skipped` ones are listed but not counted.
 */
export function gameDays(group) {
  const skip = new Set(group.skipDates ?? []);
  const days = new Map();
  for (const m of group.matches ?? []) {
    if (!m.date) continue;
    if (!days.has(m.date)) days.set(m.date, { date: m.date, name: m.date.split("-").reverse().join("/"), players: new Set(), names: new Map(), games: [], skipped: skip.has(m.date) });
    const day = days.get(m.date);
    day.games.push(m);
    for (const n of [m.a, m.b]) { day.players.add(keyOf(n)); day.names.set(keyOf(n), n); }
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Every tournament of the group in date order: real tournaments (with a round) and game days. { kind, name, date, players: Set(keys), stats: [{ name, wins, losses }] } */
export function tournamentList(group) {
  const out = [];
  for (const t of group.tournaments.filter((x) => x.rounds.length)) {
    out.push({
      kind: "tournament", name: t.name, date: t.createdAt ? new Date(t.createdAt).toISOString().slice(0, 10) : "", players: new Set(t.players.map((p) => keyOf(p.name))),
      stats: [...playerStats(t).values()].map((s) => ({ name: s.name, wins: s.wins, losses: s.losses })),
    });
  }
  for (const day of gameDays(group).filter((d) => !d.skipped)) {
    const stats = new Map();
    for (const m of day.games) for (const [n, won] of [[m.a, m.result === "a"], [m.b, m.result === "b"]]) {
      const e = stats.get(keyOf(n)) ?? { name: n, wins: 0, losses: 0 };
      if (won) e.wins += 1; else e.losses += 1;
      stats.set(keyOf(n), e);
    }
    out.push({ kind: "day", name: day.name, date: day.date, players: day.players, stats: [...stats.values()] });
  }
  return out.sort((a, b) => (a.date || "9").localeCompare(b.date || "9") || a.name.localeCompare(b.name));
}

/**
 * Per player of a group: the points of the overall standings, and the "no-show" bonus.
 * A player missed a tournament when he is not on its player list, or did not play any game on that tournament day (only tournaments that have a round count; games outside tournaments with the same date are one tournament).
 * Someone who missed at least one gets floor(wins / 4) extra points (wins = all his wins in the group, tournaments and games outside them).
 * Returns { tournaments, names, rows: [{ name, rank, tied, points, wins, played, missed, present (one true/false per tournament), bonus, total }] } in the order of the overall standings.
 */
export function bonusOverview(group) {
  const counted = tournamentList(group);
  const played = new Map();
  const there = counted.map((t) => t.players); // who played in each tournament
  for (const t of counted) for (const key of t.players) played.set(key, (played.get(key) ?? 0) + 1);
  const given = adjustmentTotals(group, BONUS_LABEL);
  const rows = groupStandings(group).rows.map((r) => {
    const n = played.get(keyOf(r.name)) ?? 0;
    const missed = counted.length - n;
    const bonus = missed > 0 ? Math.floor(r.wins / BONUS_WINS) : 0; // what he is entitled to
    const applied = given.get(keyOf(r.name)) ?? 0; // already added to the overall standings (so `points` includes it)
    const pending = Math.max(0, bonus - applied);
    return { name: r.name, rank: r.rank, tied: r.tied, points: r.points, wins: r.wins, played: n, missed, present: there.map((set) => set.has(keyOf(r.name))), bonus, applied, pending, total: r.points + pending };
  });
  return { tournaments: counted.length, names: counted.map((t) => t.name), kinds: counted.map((t) => t.kind), rows };
}

/** The rows ordered by points with the bonus added (ties keep the order of the overall standings, equal totals share a rank). */
export function withBonusRanking(rows) {
  const sorted = rows.map((r, i) => ({ r, i })).sort((a, b) => b.r.total - a.r.total || a.i - b.i).map(({ r }) => r);
  return sorted.map((r, i) => {
    const first = sorted.findIndex((x) => x.total === r.total);
    return { ...r, rank: first + 1, tied: sorted.filter((x) => x.total === r.total).length > 1 };
  });
}

/**
 * How many tournaments each player finished with 4-0, 3-1, 2-2, 1-3 and 0-4 (wins-losses; byes are neither).
 * Other results (another number of rounds, a playoff) are counted in `other`. Best results first.
 */
export function recordOverview(group) {
  const people = new Map();
  for (const t of tournamentList(group)) {
    for (const s of t.stats) {
      if (s.wins + s.losses === 0) continue;
      const key = keyOf(s.name);
      if (!people.has(key)) people.set(key, { name: s.name, counts: Object.fromEntries(RECORDS.map((k) => [k, 0])), other: 0, others: [], tournaments: 0 });
      const p = people.get(key);
      const rec = `${s.wins}-${s.losses}`;
      p.tournaments += 1;
      if (rec in p.counts) p.counts[rec] += 1;
      else { p.other += 1; p.others.push(`${rec} (${t.name})`); }
    }
  }
  return [...people.values()].sort((a, b) => RECORDS.reduce((d, k) => d || b.counts[k] - a.counts[k], 0) || a.name.localeCompare(b.name));
}
