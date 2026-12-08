// Swiss tournaments: the saved data (groups with tournaments), changes to it, group standings, import and CSV.
import { BYE_PLAYOFF, DEFAULT_POINTS, playerStats, DEFAULT_TIEBREAKERS, TIEBREAKERS, byesSettled, canStartPlayoff, isBye, isPlayoff, maxRounds, playoffRound, regularRounds, rankPlayers, roundComplete, standings, suggestedRounds, totalRounds } from "./engine.js";

export const STORAGE_KEY = "unmatched-swiss-v1";
export const emptyData = () => ({ version: 1, groups: [] });
const newId = () => crypto.randomUUID();

// ── saving ──

const text = (v, fallback = "") => (typeof v === "string" ? v : fallback);
function cleanPairing(p) {
  if (typeof p?.id !== "string" || typeof p.a !== "string" || typeof p.b !== "string") return null;
  return { id: p.id, a: p.a, b: p.b, result: ["a", "b"].includes(p.result) ? p.result : null, heroA: text(p.heroA), heroB: text(p.heroB), map: text(p.map), hp: p.hp === "" || p.hp == null ? "" : Number(p.hp) || 0, loserHp: p.loserHp === "" || p.loserHp == null ? "" : Number(p.loserHp) || 0 };
}
const hpValue = (v) => (v === "" || v == null ? "" : Math.max(0, Math.floor(Number(v)) || 0));
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
/** A game played outside any tournament: two names, who won, and the usual details. */
function cleanMatch(m) {
  if (typeof m?.id !== "string" || typeof m.a !== "string" || typeof m.b !== "string") return null;
  const a = m.a.trim(), b = m.b.trim();
  if (!a || !b || a.toLowerCase() === b.toLowerCase() || !["a", "b"].includes(m.result)) return null;
  return { id: m.id, date: DATE_ONLY.test(m.date) ? m.date : "", a, b, result: m.result, heroA: text(m.heroA), heroB: text(m.heroB), map: text(m.map), hp: hpValue(m.hp), loserHp: hpValue(m.loserHp) };
}
/** Points of a game outside tournaments (the overall table adds them to the tournament points). */
const cleanMatchPoints = (p) => ({ win: Number.isFinite(p?.win) ? p.win : DEFAULT_POINTS.win, loss: Number.isFinite(p?.loss) ? p.loss : DEFAULT_POINTS.loss });
function cleanTournament(t) {
  if (typeof t?.id !== "string" || !Array.isArray(t.players)) return null;
  const players = t.players.filter((p) => typeof p?.id === "string" && typeof p.name === "string");
  return {
    id: t.id, name: text(t.name, "Tournament"), createdAt: text(t.createdAt), players,
    roundsTotal: Number.isInteger(t.roundsTotal) && t.roundsTotal > 0 ? t.roundsTotal : null,
    allowRematch: t.allowRematch === true,
    usePlayoff: t.usePlayoff !== false,
    finished: t.finished === true,
    points: Object.fromEntries(Object.keys(DEFAULT_POINTS).map((k) => [k, Number.isFinite(t.points?.[k]) ? t.points[k] : DEFAULT_POINTS[k]])),
    usePoints: t.usePoints !== false,
    tiebreakers: Array.isArray(t.tiebreakers) ? t.tiebreakers.filter((k) => k in TIEBREAKERS) : DEFAULT_TIEBREAKERS,
    rounds: (Array.isArray(t.rounds) ? t.rounds : []).filter((r) => typeof r?.id === "string" && Array.isArray(r.pairings))
      .map((r) => ({ id: r.id, ...(r.kind === BYE_PLAYOFF ? { kind: BYE_PLAYOFF } : {}), pairings: r.pairings.map(cleanPairing).filter(Boolean) })),
  };
}
/** Accepts anything (a saved string or object) and returns clean data; invalid parts are dropped. */
export function cleanData(raw) {
  const groups = (Array.isArray(raw?.groups) ? raw.groups : [])
    .filter((g) => typeof g?.id === "string" && typeof g.name === "string")
    .map((g) => ({ id: g.id, name: g.name, matchPoints: cleanMatchPoints(g.matchPoints), matches: (Array.isArray(g.matches) ? g.matches : []).map(cleanMatch).filter(Boolean), usePoints: g.usePoints !== false, columns: Array.isArray(g.columns) ? GROUP_COLUMN_KEYS.filter((k) => g.columns.includes(k)) : DEFAULT_GROUP_COLUMNS, tiebreakers: cleanGroupTiebreakers(g.tiebreakers), tournaments: (Array.isArray(g.tournaments) ? g.tournaments : []).map(cleanTournament).filter(Boolean) }));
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
export const addGroup = (data, name) => ({ ...data, groups: [...data.groups, { id: newId(), name: name.trim(), matchPoints: cleanMatchPoints(), matches: [], usePoints: true, columns: [...DEFAULT_GROUP_COLUMNS], tiebreakers: [...DEFAULT_TIEBREAKERS], tournaments: [] }] });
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

export function addTournament(data, groupId, { name, playerNames, roundsInput, allowRematch = false, usePlayoff = true }) {
  const names = Array.isArray(playerNames) ? playerNames : parseNames(playerNames);
  if (!name.trim()) throw new Error("Give the tournament a name.");
  if (names.length < 2) throw new Error("Add at least 2 players (one name per line).");
  const checked = checkRounds(roundsInput, names.length, allowRematch);
  if (checked.error) throw new Error(checked.error);
  const players = names.map((n) => ({ id: newId(), name: n }));
  const tournament = {
    id: newId(), name: name.trim(), createdAt: new Date().toISOString(),
    players, roundsTotal: checked.rounds, allowRematch: allowRematch === true, usePlayoff: usePlayoff !== false,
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
  for (const g of data.groups) {
    for (const m of g.matches ?? []) {
      for (const name of [m.a, m.b]) {
        const key = name.trim().toLowerCase();
        const p = people.get(key) ?? { name, games: 0, tournaments: 0, inGroup: false };
        p.games += 1;
        if (g.id === groupId) p.inGroup = true;
        people.set(key, p);
      }
    }
  }
  return [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// ── group standings ──

const nameKey = (name) => name.trim().toLowerCase();

/** The overall table of a group uses the same tie-breakers as a tournament, in the group's own order. */
/** Columns of the overall table, in table order: shown or hidden independently of the tie-breakers (Points still ranks first when hidden). */
export const GROUP_COLUMNS = {
  wl: { label: "W-L", help: "Wins - losses." },
  points: { label: "Pts", help: "Total points." },
  games: { label: "Played", help: "Games played." },
  winPct: { label: "Win %", help: "Wins divided by games played (shown only, never used to rank)." },
  wins: { label: TIEBREAKERS.wins.label, help: TIEBREAKERS.wins.help },
  omw: { label: "OMW%", help: TIEBREAKERS.omw.help },
  buchholz: { label: TIEBREAKERS.buchholz.label, help: TIEBREAKERS.buchholz.help },
  buchholzCut1: { label: "Buchholz cut 1", help: TIEBREAKERS.buchholzCut1.help },
  sonneborn: { label: "Sonneborn-Berger", help: TIEBREAKERS.sonneborn.help },
  headToHead: { label: "H2H", help: TIEBREAKERS.headToHead.help },
  hp: { label: "HP left", help: TIEBREAKERS.hp.help },
};
export const DEFAULT_GROUP_COLUMNS = ["wl", "points", "games", "winPct", "wins", "buchholz", "headToHead"];
const GROUP_COLUMN_KEYS = Object.keys(GROUP_COLUMNS);
export const groupColumns = (group) => group.columns ?? DEFAULT_GROUP_COLUMNS;
export const setGroupColumns = (data, groupId, list) => mapGroup(data, groupId, (g) => ({ ...g, columns: list }));
export const groupTiebreakers = (group) => group.tiebreakers ?? DEFAULT_TIEBREAKERS;
/** Games outside tournaments. `match` is { date, a, b, result, heroA, heroB, map, hp, loserHp }; throws an Error for the user. */
export function addMatch(data, groupId, match) {
  const clean = cleanMatch({ ...match, id: newId() });
  if (!clean) throw new Error(checkMatch(match));
  return mapGroup(data, groupId, (g) => ({ ...g, matches: [...g.matches, clean] }));
}
export function updateMatch(data, groupId, matchId, match) {
  const clean = cleanMatch({ ...match, id: matchId });
  if (!clean) throw new Error(checkMatch(match));
  return mapGroup(data, groupId, (g) => ({ ...g, matches: g.matches.map((m) => (m.id === matchId ? clean : m)) }));
}
export const deleteMatch = (data, groupId, matchId) => mapGroup(data, groupId, (g) => ({ ...g, matches: g.matches.filter((m) => m.id !== matchId) }));
export const setMatchPoints = (data, groupId, points) => mapGroup(data, groupId, (g) => ({ ...g, matchPoints: cleanMatchPoints(points) }));
/** Why a game cannot be saved, in words. */
export function checkMatch(m) {
  const a = (m?.a ?? "").trim(), b = (m?.b ?? "").trim();
  if (!a || !b) return "Enter both players.";
  if (a.toLowerCase() === b.toLowerCase()) return "The two players must be different.";
  return "Pick who won.";
}
export const setGroupUsePoints = (data, groupId, on) => mapGroup(data, groupId, (g) => ({ ...g, usePoints: on }));
export const setGroupTiebreakers = (data, groupId, list) => mapGroup(data, groupId, (g) => ({ ...g, tiebreakers: list }));

/** Tie-breaker list of a saved group; keys of earlier versions (Win %, Played, MPW) are converted or dropped. */
function cleanGroupTiebreakers(list) {
  if (!Array.isArray(list)) return DEFAULT_TIEBREAKERS;
  const mapped = [...new Set(list.map((k) => (k === "mpw" ? "wins" : k)).filter((k) => k in TIEBREAKERS))];
  return mapped.length || !list.length ? mapped : DEFAULT_TIEBREAKERS;
}

/**
 * Standings over all tournaments of a group; players are the same person when their names match (ignoring case).
 * The games of every tournament are added up and ranked like one tournament: points first, then the group's
 * tie-breakers (each only between players still tied). Rows best first: { rank, name, points, games (a number),
 * wins, losses, tied, values }; players equal on everything share a rank and are listed by name.
 */
export function groupStandings(group) {
  const people = new Map();
  const person = (name) => {
    const key = nameKey(name);
    if (!people.has(key)) people.set(key, { id: key, name, points: 0, wins: 0, losses: 0, hp: 0, byes: 0, games: [] });
    return people.get(key);
  };
  for (const t of group.tournaments) {
    if (!t.rounds.length) continue;
    const stats = playerStats(t);
    for (const row of standings(t)) {
      const p = person(row.name);
      p.points += row.points; p.wins += row.wins; p.losses += row.losses; p.hp += row.hp; p.byes += row.byes;
      for (const g of stats.get(row.id).games) p.games.push({ opp: nameKey(stats.get(g.opp).name), score: g.score });
    }
  }
  const pts = cleanMatchPoints(group.matchPoints);
  for (const m of group.matches ?? []) {
    const winner = person(m.result === "a" ? m.a : m.b), loser = person(m.result === "a" ? m.b : m.a);
    winner.points += pts.win; winner.wins += 1; winner.hp += Number(m.hp) || 0; winner.games.push({ opp: loser.id, score: 1 });
    loser.points += pts.loss; loser.losses += 1; loser.games.push({ opp: winner.id, score: 0 });
  }
  const rows = rankPlayers(people, groupTiebreakers(group), Object.keys(TIEBREAKERS), group.usePoints !== false).map((r) => ({ ...r, games: r.wins + r.losses, values: { ...r.values, winPct: r.wins + r.losses ? r.wins / (r.wins + r.losses) : 0 } }));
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

/** The games outside tournaments of a group, one row each, oldest first. */
export function friendlyMatchesCsv(group, { heroName = (x) => x, mapName = (x) => x } = {}) {
  const rows = [["Date", "Player A", "Hero A", "Player B", "Hero B", "Winner", "Loser", "Map", "Winner HP left", "Loser HP left"]];
  for (const m of group.matches ?? []) {
    rows.push([m.date, m.a, heroName(m.heroA), m.b, heroName(m.heroB), m.result === "a" ? m.a : m.b, m.result === "a" ? m.b : m.a, mapName(m.map), m.hp, m.loserHp]);
  }
  return csv(rows);
}

export function standingsCsv(t) {
  const criteria = t.tiebreakers;
  const rows = [["Rank", "Player", "Points", "Wins", "Losses", "Byes", ...criteria.map((k) => TIEBREAKERS[k].label)]];
  standings(t).forEach((r) => rows.push([r.rank, r.name, r.points, r.wins, r.losses, r.byes, ...criteria.map((k) => r.values[k])]));
  return csv(rows);
}

export { canStartPlayoff, playoffRound, suggestedRounds };
