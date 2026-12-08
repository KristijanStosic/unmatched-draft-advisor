// Swiss tournaments: the saved data (groups with tournaments), changes to it, group standings, import and CSV.
import { BYE_PLAYOFF, DEFAULT_POINTS, playerStats, DEFAULT_TIEBREAKERS, TIEBREAKERS, byesSettled, canStartPlayoff, isBye, isPlayoff, maxRounds, playoffRound, regularRounds, roundComplete, standings, suggestedRounds, totalRounds } from "./engine.js";

export const STORAGE_KEY = "unmatched-swiss-v1";
export const emptyData = () => ({ version: 1, groups: [] });
const newId = () => crypto.randomUUID();

// ── saving ──

const text = (v, fallback = "") => (typeof v === "string" ? v : fallback);
function cleanPairing(p) {
  if (typeof p?.id !== "string" || typeof p.a !== "string" || typeof p.b !== "string") return null;
  return { id: p.id, a: p.a, b: p.b, result: ["a", "b"].includes(p.result) ? p.result : null, heroA: text(p.heroA), heroB: text(p.heroB), map: text(p.map), hp: p.hp === "" || p.hp == null ? "" : Number(p.hp) || 0, loserHp: p.loserHp === "" || p.loserHp == null ? "" : Number(p.loserHp) || 0 };
}
function cleanTournament(t) {
  if (typeof t?.id !== "string" || !Array.isArray(t.players)) return null;
  const players = t.players.filter((p) => typeof p?.id === "string" && typeof p.name === "string");
  return {
    id: t.id, name: text(t.name, "Tournament"), createdAt: text(t.createdAt), players,
    roundsTotal: Number.isInteger(t.roundsTotal) && t.roundsTotal > 0 ? t.roundsTotal : null,
    allowRematch: t.allowRematch === true,
    finished: t.finished === true,
    points: Object.fromEntries(Object.keys(DEFAULT_POINTS).map((k) => [k, Number.isFinite(t.points?.[k]) ? t.points[k] : DEFAULT_POINTS[k]])),
    tiebreakers: Array.isArray(t.tiebreakers) ? t.tiebreakers.filter((k) => k in TIEBREAKERS) : DEFAULT_TIEBREAKERS,
    rounds: (Array.isArray(t.rounds) ? t.rounds : []).filter((r) => typeof r?.id === "string" && Array.isArray(r.pairings))
      .map((r) => ({ id: r.id, ...(r.kind === BYE_PLAYOFF ? { kind: BYE_PLAYOFF } : {}), pairings: r.pairings.map(cleanPairing).filter(Boolean) })),
  };
}
/** Accepts anything (a saved string or object) and returns clean data; invalid parts are dropped. */
export function cleanData(raw) {
  const groups = (Array.isArray(raw?.groups) ? raw.groups : [])
    .filter((g) => typeof g?.id === "string" && typeof g.name === "string")
    .map((g) => ({ id: g.id, name: g.name, tiebreakers: Array.isArray(g.tiebreakers) ? [...new Set(g.tiebreakers.map((k) => (k === "mwp" || k === "wins" ? "mpw" : k)).filter((k) => k in GROUP_TIEBREAKERS))] : DEFAULT_GROUP_TIEBREAKERS, tournaments: (Array.isArray(g.tournaments) ? g.tournaments : []).map(cleanTournament).filter(Boolean) }));
  return { version: 1, groups };
}
export function loadData() {
  try { return cleanData(JSON.parse(localStorage.getItem(STORAGE_KEY))); } catch { return emptyData(); }
}
export function saveData(data) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); return true; } catch { return false; }
}
/** Backup file contents. */
export const exportJson = (data) => JSON.stringify(data, null, 2);
/** Merges a backup into the data: groups with the same id are replaced, new ones added. Throws an Error for the user. */
export function importJson(data, source) {
  let raw;
  try { raw = JSON.parse(source); } catch { throw new Error("This is not a valid backup file."); }
  const incoming = cleanData(raw);
  if (!incoming.groups.length) throw new Error("The file has no groups.");
  const ids = new Set(incoming.groups.map((g) => g.id));
  return { ...data, groups: [...data.groups.filter((g) => !ids.has(g.id)), ...incoming.groups] };
}

// ── changes (each returns new data) ──

const mapGroup = (data, groupId, fn) => ({ ...data, groups: data.groups.map((g) => (g.id === groupId ? fn(g) : g)) });
export const addGroup = (data, name) => ({ ...data, groups: [...data.groups, { id: newId(), name: name.trim(), tiebreakers: [...DEFAULT_GROUP_TIEBREAKERS], tournaments: [] }] });
export const renameGroup = (data, groupId, name) => mapGroup(data, groupId, (g) => ({ ...g, name: name.trim() || g.name }));
export const deleteGroup = (data, groupId) => ({ ...data, groups: data.groups.filter((g) => g.id !== groupId) });
export const updateTournament = (data, groupId, tournamentId, fn) =>
  mapGroup(data, groupId, (g) => ({ ...g, tournaments: g.tournaments.map((t) => (t.id === tournamentId ? fn(t) : t)) }));
export const deleteTournament = (data, groupId, tournamentId) =>
  mapGroup(data, groupId, (g) => ({ ...g, tournaments: g.tournaments.filter((t) => t.id !== tournamentId) }));

/** Player names, one per line (or separated by commas / semicolons), without empty or repeated names. */
export function parseNames(source) {
  const seen = new Set();
  return source.split(/[\n\r;,]+/).map((n) => n.trim().replace(/\s+/g, " ")).filter((n) => n && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()));
}

/**
 * Checks a rounds entry: blank means automatic, otherwise a whole number from 1 to the most rounds the players allow.
 * Returns { rounds: number | null } or { error }.
 */
export function checkRounds(input, playerCount, allowRematch = false) {
  const raw = String(input ?? "").trim();
  if (!raw) return { rounds: null };
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return { error: "Rounds must be a whole number, 1 or more." };
  if (allowRematch ? n > 30 : n > maxRounds(playerCount)) return { error: allowRematch ? "At most 30 rounds." : `${playerCount} players can play at most ${maxRounds(playerCount)} rounds without meeting twice (allow rematches to play more).` };
  return { rounds: n };
}

export function addTournament(data, groupId, { name, playerNames, roundsInput, allowRematch = false }) {
  const names = Array.isArray(playerNames) ? playerNames : parseNames(playerNames);
  if (!name.trim()) throw new Error("Give the tournament a name.");
  if (names.length < 2) throw new Error("Add at least 2 players (one name per line).");
  const checked = checkRounds(roundsInput, names.length, allowRematch);
  if (checked.error) throw new Error(checked.error);
  const players = names.map((n) => ({ id: newId(), name: n }));
  const tournament = {
    id: newId(), name: name.trim(), createdAt: new Date().toISOString(),
    players, roundsTotal: checked.rounds, allowRematch: allowRematch === true,
    points: { ...DEFAULT_POINTS }, tiebreakers: [...DEFAULT_TIEBREAKERS], rounds: [],
  };
  return { data: mapGroup(data, groupId, (g) => ({ ...g, tournaments: [...g.tournaments, tournament] })), tournament };
}

/** Where a tournament stands: "Not started", "Round 2 of 4", "Bye playoff", "Ready to finish", "Finished". */
export function statusOf(t) {
  if (t.finished) return "Finished";
  const total = totalRounds(t);
  const regular = regularRounds(t);
  if (!t.rounds.length) return "Not started";
  if (regular.length >= total && regular.every(roundComplete)) return byesSettled(t) ? "Ready to finish" : "Bye playoff";
  return `Round ${regular.length} of ${total}`;
}
/** A tournament is finished when the organiser clicks Finish tournament. */
export const isFinished = (t) => t.finished === true;
/** Finishing is possible once there is a round and every game of every round has its result. */
export const canFinish = (t) => t.rounds.length > 0 && t.rounds.every(roundComplete);

/**
 * People who played before: everybody with at least one game (with a result) in any tournament, by name.
 * Returns [{ name, games, tournaments, inGroup }] sorted by name; inGroup = played in tournament of group `groupId`.
 */
export function knownPlayers(data, groupId) {
  const people = new Map();
  for (const g of data.groups) {
    for (const t of g.tournaments) {
      for (const s of playerStats(t).values()) {
        if (!s.games.length) continue;
        const key = s.name.trim().toLowerCase();
        const p = people.get(key) ?? { name: s.name, games: 0, tournaments: 0, inGroup: false };
        p.games += s.games.length;
        p.tournaments += 1;
        if (g.id === groupId) p.inGroup = true;
        people.set(key, p);
      }
    }
  }
  return [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// ── group standings ──

const nameKey = (name) => name.trim().toLowerCase();

/** Tie-breakers of the overall standings (after points), in the group's order. */
export const GROUP_TIEBREAKERS = {
  winPct: { label: "Win %", help: "Wins divided by games played." },
  games: { label: "Played", help: "More games played ranks higher." },
  mpw: { label: "Wins (MPW)", help: "Number of match series won, excluding forfeit wins and byes. Rewards wins from matches actually played at the table." },
  buchholz: { label: "Buchholz", help: "Sum of the total points of everyone you played." },
  headToHead: { label: "H2H", help: "Wins in the games between the tied players." },
};
/** Tie-breakers that get a column in the table when they are switched on, in this order. */
export const GROUP_COLUMNS = ["games", "winPct", "mpw", "buchholz", "headToHead"];
export const DEFAULT_GROUP_TIEBREAKERS = ["winPct", "games", "mpw", "buchholz", "headToHead"];
export const groupTiebreakers = (group) => group.tiebreakers ?? DEFAULT_GROUP_TIEBREAKERS;
export const setGroupTiebreakers = (data, groupId, list) => mapGroup(data, groupId, (g) => ({ ...g, tiebreakers: list }));

/**
 * Standings over all tournaments of a group; players are the same person when their names match (ignoring case).
 * Rows best first: { rank, name, points, games, wins, losses, values }. Points decide first, then the group's
 * tie-breakers in order (each only between players still tied); players equal on all of them share a rank
 * (tied: true) and are listed by name. `values` holds every tie-breaker, H2H measured among the players tied at that step.
 */
export function groupStandings(group) {
  const criteria = groupTiebreakers(group);
  const people = new Map();
  const person = (name) => {
    const key = nameKey(name);
    if (!people.has(key)) people.set(key, { key, name, points: 0, games: 0, wins: 0, losses: 0, opps: [] });
    return people.get(key);
  };
  for (const t of group.tournaments) {
    if (!t.rounds.length) continue;
    const stats = playerStats(t);
    for (const row of standings(t)) {
      const p = person(row.name);
      p.points += row.points; p.wins += row.wins; p.losses += row.losses; p.games += row.wins + row.losses;
      for (const g of stats.get(row.id).games) p.opps.push({ key: nameKey(stats.get(g.opp).name), score: g.score });
    }
  }
  const all = [...people.values()];
  const value = (k, p, tied) => {
    switch (k) {
      case "winPct": return p.games ? p.wins / p.games : 0;
      case "games": return p.games;
      case "mpw": return p.wins;
      case "buchholz": return p.opps.reduce((sum, g) => sum + (people.get(g.key)?.points ?? 0), 0);
      case "headToHead": return p.opps.filter((g) => tied.some((o) => o.key === g.key)).reduce((sum, g) => sum + g.score, 0);
      default: return 0;
    }
  };
  const split = (tied, keys) => {
    if (tied.length < 2 || !keys.length) return [tied];
    const [k, ...rest] = keys;
    const valued = tied.map((p) => ({ p, v: value(k, p, tied) })).sort((x, y) => y.v - x.v);
    const parts = [];
    for (const item of valued) {
      const last = parts.at(-1);
      if (last && Math.abs(last.v - item.v) < 1e-9) last.items.push(item.p);
      else parts.push({ v: item.v, items: [item.p] });
    }
    return parts.flatMap((part) => split(part.items, rest));
  };
  const byPoints = [];
  for (const p of [...all].sort((a, b) => b.points - a.points)) {
    const last = byPoints.at(-1);
    if (last && last[0].points === p.points) last.push(p); else byPoints.push([p]);
  }
  const rows = [];
  for (const tied of byPoints.flatMap((g) => split(g, criteria))) {
    const rank = rows.length + 1;
    [...tied].sort((a, b) => a.name.localeCompare(b.name)).forEach((p) => {
      const { opps, key, ...rest } = p;
      rows.push({ ...rest, rank, tied: tied.length > 1, values: Object.fromEntries(Object.keys(GROUP_TIEBREAKERS).map((k) => [k, value(k, p, tied)])) });
    });
  }
  return { rows };
}

// ── CSV ──

const csvCell = (v) => { const s = String(v ?? ""); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (rows) => `${rows.map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`;

/** Every game of a tournament: round, board, players, heroes, result, map and the HP both players finished with. `labels` = { heroName, mapName }. */
export function matchesCsv(t, { heroName = (x) => x, mapName = (x) => x } = {}) {
  const nameOf = (id) => (id === "bye" ? "BYE" : t.players.find((p) => p.id === id)?.name ?? "?");
  const rows = [["Round", "Board", "Player A", "Hero A", "Player B", "Hero B", "Result", "Winner", "Map", "Winner HP left", "Loser HP left"]];
  t.rounds.forEach((r, ri) => r.pairings.forEach((p, i) => {
    const roundLabel = isPlayoff(r) ? "Bye playoff" : ri + 1;
    const winner = isBye(p) ? nameOf(p.a) : p.result === "a" ? nameOf(p.a) : p.result === "b" ? nameOf(p.b) : "";
    rows.push([roundLabel, i + 1, nameOf(p.a), heroName(p.heroA), nameOf(p.b), heroName(p.heroB), isBye(p) ? "Bye" : p.result ?? "", winner, mapName(p.map), p.hp, p.loserHp ?? ""]);
  }));
  return csv(rows);
}

export function standingsCsv(t) {
  const criteria = t.tiebreakers;
  const rows = [["Rank", "Player", "Points", "Wins", "Losses", "Byes", ...criteria.map((k) => TIEBREAKERS[k].label)]];
  standings(t).forEach((r) => rows.push([r.rank, r.name, r.points, r.wins, r.losses, r.byes, ...criteria.map((k) => r.values[k])]));
  return csv(rows);
}

export { canStartPlayoff, playoffRound, suggestedRounds };
