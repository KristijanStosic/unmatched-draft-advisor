// Swiss tournaments: the saved data (groups with tournaments), changes to it, group standings, import and CSV.
import { BYE_PLAYOFF, DEFAULT_POINTS, playerStats, DEFAULT_TIEBREAKERS, TIEBREAKERS, byesSettled, canStartPlayoff, isBye, isPlayoff, maxRounds, playoffRound, regularRounds, rankPlayers, roundComplete, standings, suggestedRounds, totalRounds } from "./engine.js";

export const STORAGE_KEY = "unmatched-swiss-v1";
export const DEFAULT_COMMUNITY_ID = "main";
export const emptyData = () => ({ version: 1, communities: [], groups: [], players: [], removedPlayers: [] });
const newId = () => crypto.randomUUID();

// ── saving ──

const text = (v, fallback = "") => (typeof v === "string" ? v : fallback);
/** Position (who plays first / second) of player `a`: 1, 2 or "" when unknown. Player `b` always has the other one. */
export const posValue = (v) => (Number(v) === 1 ? 1 : Number(v) === 2 ? 2 : "");
export const otherPos = (p) => (p === 1 || p === 2 ? 3 - p : "");
function cleanPairing(p) {
  if (typeof p?.id !== "string" || typeof p.a !== "string" || typeof p.b !== "string") return null;
  return { id: p.id, a: p.a, b: p.b, result: ["a", "b"].includes(p.result) ? p.result : null, heroA: text(p.heroA), heroB: text(p.heroB), posA: posValue(p.posA), map: text(p.map), hp: hpValue(p.hp), loserHp: hpValue(p.loserHp) };
}
export const HP_MIN = -15, HP_MAX = 20;
/** HP a player finished with: a whole number from HP_MIN to HP_MAX, or "" when not entered. */
export const hpValue = (v) => (v === "" || v == null ? "" : Math.min(HP_MAX, Math.max(HP_MIN, Math.trunc(Number(v)) || 0)));
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
/** A game played outside any tournament: two names, who won, and the usual details. */
function cleanMatch(m) {
  if (typeof m?.id !== "string" || typeof m.a !== "string" || typeof m.b !== "string") return null;
  const a = m.a.trim(), b = m.b.trim();
  if (!a || !b || a.toLowerCase() === b.toLowerCase() || !["a", "b"].includes(m.result)) return null;
  return { id: m.id, date: DATE_ONLY.test(m.date) ? m.date : "", createdAt: Number.isFinite(m.createdAt) ? m.createdAt : 0, a, b, result: m.result, heroA: text(m.heroA), heroB: text(m.heroB), posA: posValue(m.posA), map: text(m.map), hp: hpValue(m.hp), loserHp: hpValue(m.loserHp) };
}
/** Points of a game outside tournaments (the overall table adds them to the tournament points). */
const cleanMatchPoints = (p) => ({ win: Number.isFinite(p?.win) ? p.win : DEFAULT_POINTS.win, loss: Number.isFinite(p?.loss) ? p.loss : DEFAULT_POINTS.loss });
export function cleanTournament(t) {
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
/** Accepts anything (a saved string or object) and returns clean data; invalid parts are dropped.
    Data saved before communities existed (groups without a community) moves into one community, "Main community". */
export function cleanData(raw) {
  const groups = (Array.isArray(raw?.groups) ? raw.groups : [])
    .filter((g) => typeof g?.id === "string" && typeof g.name === "string")
    .map((g) => ({ id: g.id, communityId: text(g.communityId), name: g.name, skipDates: (Array.isArray(g.skipDates) ? g.skipDates : []).filter((d) => DATE_ONLY.test(d)), adjustments: cleanAdjustments(g.adjustments), matchPoints: cleanMatchPoints(g.matchPoints), matches: (Array.isArray(g.matches) ? g.matches : []).map(cleanMatch).filter(Boolean), usePoints: g.usePoints !== false, columns: Array.isArray(g.columns) ? GROUP_COLUMN_KEYS.filter((k) => g.columns.includes(k)) : DEFAULT_GROUP_COLUMNS, tiebreakers: cleanGroupTiebreakers(g.tiebreakers), tournaments: (Array.isArray(g.tournaments) ? g.tournaments : []).map(cleanTournament).filter(Boolean) }));
  const players = cleanPlayers(raw?.players);
  let communities = cleanCommunities(raw?.communities);
  if (!communities.length && (groups.length || players.length)) communities = [{ id: DEFAULT_COMMUNITY_ID, name: "Main community", createdAt: "" }];
  const ids = new Set(communities.map((c) => c.id)), first = communities[0]?.id ?? "";
  const stamp = (x) => ({ ...x, communityId: ids.has(x.communityId) ? x.communityId : first });
  const seen = new Set();
  const kept = players.map(stamp).filter((p) => { const k = `${p.communityId}|${nameKey(p.name)}`; return !seen.has(k) && seen.add(k); });
  return { version: 1, communities, groups: groups.map(stamp), players: kept, removedPlayers: cleanRemoved(raw?.removedPlayers) };
}
/** Communities: separate worlds, each with its own groups, players and play-in / play-off. [{ id, name, createdAt }] */
function cleanCommunities(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter((c) => typeof c?.id === "string" && c.id && typeof c.name === "string" && c.name.trim() && !seen.has(c.id) && seen.add(c.id))
    .map((c) => ({ id: c.id, name: c.name.trim(), createdAt: text(c.createdAt), minTournaments: Number.isInteger(c.minTournaments) && c.minTournaments > 0 ? Math.min(c.minTournaments, 99) : 0 }));
}
export const addCommunity = (data, name) => {
  const n = (name ?? "").trim().replace(/\s+/g, " ");
  if (!n) throw new Error("Enter a name.");
  if ((data.communities ?? []).some((c) => nameKey(c.name) === nameKey(n))) throw new Error(`There is already a community called "${n}".`);
  const community = { id: newId(), name: n, createdAt: new Date().toISOString(), minTournaments: 0 };
  return { data: { ...data, communities: [...(data.communities ?? []), community] }, community };
};
export function renameCommunity(data, id, name) {
  const n = (name ?? "").trim().replace(/\s+/g, " ");
  if (!n) throw new Error("Enter a name.");
  if (data.communities.some((c) => c.id !== id && nameKey(c.name) === nameKey(n))) throw new Error(`There is already a community called "${n}".`);
  return { ...data, communities: data.communities.map((c) => (c.id === id ? { ...c, name: n } : c)) };
}
/** Changes name, creation date (yyyy-mm-dd) and/or the least number of tournaments both groups need before a play-in can start. Throws an Error for the user. */
export function updateCommunity(data, id, patch) {
  let next = data;
  if (patch.name !== undefined) next = renameCommunity(next, id, patch.name);
  return { ...next, communities: next.communities.map((c) => (c.id !== id ? c : {
    ...c,
    ...(patch.createdAt !== undefined && DATE_ONLY.test(patch.createdAt) ? { createdAt: `${patch.createdAt}T12:00:00.000Z` } : {}),
    ...(patch.minTournaments !== undefined ? { minTournaments: Math.min(99, Math.max(0, Math.trunc(Number(patch.minTournaments)) || 0)) } : {}),
  })) };
}
/** Deletes a community with its groups and players. */
export const deleteCommunity = (data, id) => ({ ...data, communities: data.communities.filter((c) => c.id !== id), groups: data.groups.filter((g) => g.communityId !== id), players: data.players.filter((p) => p.communityId !== id) });
/** The data of one community in the shape every other function works on: { groups, players, removedPlayers }. */
export const communityView = (data, id) => ({ ...data, groups: data.groups.filter((g) => g.communityId === id), players: (data.players ?? []).filter((p) => p.communityId === id) });
/** Puts the changed view of a community back into the whole data. */
export const applyCommunity = (data, id, next) => ({
  ...data,
  groups: [...data.groups.filter((g) => g.communityId !== id), ...next.groups.map((g) => ({ ...g, communityId: id }))],
  players: [...(data.players ?? []).filter((p) => p.communityId !== id), ...(next.players ?? []).map((p) => ({ ...p, communityId: id }))],
  removedPlayers: next.removedPlayers ?? data.removedPlayers,
});
/** Points added to the overall standings of a group on purpose (e.g. the no-show bonus): [{ id, label, createdAt, entries: [{ name, points }] }]. Each one can be undone. */
function cleanAdjustments(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter((a) => typeof a?.id === "string" && !seen.has(a.id) && seen.add(a.id)).map((a) => ({
    id: a.id, label: text(a.label, "Bonus"), createdAt: typeof a.createdAt === "string" ? a.createdAt : "",
    entries: (Array.isArray(a.entries) ? a.entries : []).filter((e) => typeof e?.name === "string" && e.name.trim() && Number.isFinite(e.points) && e.points !== 0).map((e) => ({ name: e.name.trim(), points: e.points })),
  })).filter((a) => a.entries.length);
}
/** Adds points to the overall standings of a group: `entries` = [{ name, points }]. One call is one step that `undoAdjustment` takes back. */
export function addAdjustment(data, groupId, { label = "Bonus", entries }) {
  const clean = cleanAdjustments([{ id: "x", label, entries }])[0];
  if (!clean) return data;
  return mapGroup(data, groupId, (g) => ({ ...g, adjustments: [...(g.adjustments ?? []), { ...clean, id: newId(), createdAt: new Date().toISOString() }] }));
}
export const undoAdjustment = (data, groupId, id) => mapGroup(data, groupId, (g) => ({ ...g, adjustments: (g.adjustments ?? []).filter((a) => a.id !== id) }));
/** Points added by adjustments, per player (lower case name): Map. */
export function adjustmentTotals(group, label = null) {
  const out = new Map();
  for (const a of group.adjustments ?? []) {
    if (label && a.label !== label) continue;
    for (const e of a.entries) out.set(nameKey(e.name), (out.get(nameKey(e.name)) ?? 0) + e.points);
  }
  return out;
}
/** Names taken off the list of players on purpose (lower case). Their games stay; they are not put back on the list by themselves. */
const cleanRemoved = (list) => [...new Set((Array.isArray(list) ? list : []).filter((n) => typeof n === "string" && n.trim()).map((n) => n.trim().toLowerCase()))];
/** The saved list of players (no game needed): [{ id, name }], no empty or repeated names. */
function cleanPlayers(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter((p) => typeof p?.id === "string" && typeof p.name === "string" && p.name.trim())
    .map((p) => ({ id: p.id, communityId: text(p.communityId), name: p.name.trim() })).filter((p) => { const k = `${p.communityId}|${p.name.toLowerCase()}`; return !seen.has(k) && seen.add(k); });
}
export function loadData() {
  try { return cleanData(JSON.parse(localStorage.getItem(STORAGE_KEY))); } catch { return emptyData(); }
}
export function saveData(data) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); return true; } catch { return false; }
}
/** Backup file contents. */
export const exportJson = (data) => JSON.stringify(data, null, 2);
/** File contents for one tournament of a group (can be imported again with the usual Import: it is added to the same group, or replaces the tournament with the same id). */
export const exportTournamentJson = (group, t) => JSON.stringify({ version: 1, kind: "swiss-group-tournament", group: { id: group.id, name: group.name }, tournament: t }, null, 2);
/** Merges a backup into the data: groups with the same id are replaced, new ones added. Throws an Error for the user. */
export function importJson(data, source) {
  let raw;
  try { raw = JSON.parse(source); } catch { throw new Error("This is not a valid backup file."); }
  if (raw?.kind === "swiss-group-tournament") return importTournament(data, raw);
  if (raw?.kind === "swiss-players") return importPlayers(data, raw);
  const incoming = cleanData(raw);
  if (!incoming.groups.length && !incoming.players.length) throw new Error("The file has no groups or players.");
  const ids = new Set(incoming.groups.map((g) => g.id));
  const have = new Set((data.players ?? []).map((p) => p.name.toLowerCase()));
  return { ...data, groups: [...data.groups.filter((g) => !ids.has(g.id)), ...incoming.groups], players: [...(data.players ?? []), ...incoming.players.filter((p) => !have.has(p.name.toLowerCase()))] };
}

/** All tournaments of a group together as one file ("Import all tournaments" adds the ones that are not in the group yet). */
export const exportTournamentsJson = (group) => JSON.stringify({ version: 1, kind: "swiss-group-tournaments", group: { id: group.id, name: group.name }, tournaments: group.tournaments }, null, 2);

/** One whole group (its games, tournaments and settings) as a file, to be imported again into a group with "Import group data". */
export const exportGroupJson = (group) => JSON.stringify({ version: 1, kind: "swiss-group", group }, null, 2);

/**
 * Imports a file into ONE group without overwriting anything: games and tournaments of a group file are added only when their id
 * is not in the group yet (existing ones stay as they are), the group's settings are not touched. A tournament file is added the
 * same way. Throws an Error for the user.
 */
export function importIntoGroup(data, groupId, source) {
  let raw;
  try { raw = JSON.parse(source); } catch { throw new Error("This is not a valid file."); }
  if (!data.groups.some((g) => g.id === groupId)) throw new Error("The group was not found.");
  let matches = [], tournaments = [], skipDates = [];
  if (raw?.kind === "swiss-group") {
    const incoming = cleanData({ groups: [raw.group] }).groups[0];
    if (!incoming) throw new Error("The file has no group.");
    ({ matches, tournaments, skipDates } = incoming);
  } else if (raw?.kind === "swiss-group-tournament") {
    const t = cleanData({ groups: [{ ...raw.group, tournaments: [raw.tournament] }] }).groups[0]?.tournaments[0];
    if (!t) throw new Error("The file has no tournament.");
    tournaments = [t];
  } else if (raw?.kind === "swiss-group-tournaments") {
    tournaments = cleanData({ groups: [{ ...raw.group, tournaments: Array.isArray(raw.tournaments) ? raw.tournaments : [] }] }).groups[0]?.tournaments ?? [];
    if (!tournaments.length) throw new Error("The file has no tournaments.");
  } else throw new Error("This is not a group file (use Export group data in a group).");
  const out = mapGroup(data, groupId, (g) => {
    const haveM = new Set(g.matches.map((m) => m.id)), haveT = new Set(g.tournaments.map((x) => x.id));
    return { ...g, matches: [...g.matches, ...matches.filter((m) => !haveM.has(m.id))], tournaments: [...g.tournaments, ...tournaments.filter((x) => !haveT.has(x.id))], skipDates: [...new Set([...(g.skipDates ?? []), ...skipDates])].sort() };
  });
  const [before, after] = [data, out].map((d) => d.groups.find((g) => g.id === groupId));
  return { data: out, addedMatches: after.matches.length - before.matches.length, addedTournaments: after.tournaments.length - before.tournaments.length };
}

/** The saved players list as a file (can be imported again, also on another browser). */
export const exportPlayersJson = (data) => JSON.stringify({ version: 1, kind: "swiss-players", players: (data.players ?? []).map(({ id, name }) => ({ id, name })), removedPlayers: data.removedPlayers ?? [] }, null, 2);

/** Adds the players of a players file that are not on the list yet (names are compared without upper/lower case). Names that were removed on purpose come back when they are in the file. */
function importPlayers(data, raw) {
  const names = (Array.isArray(raw.players) ? raw.players : []).map((p) => (typeof p === "string" ? p : p?.name)).map((n) => (typeof n === "string" ? n.trim().replace(/\s+/g, " ") : "")).filter(Boolean);
  if (!names.length) throw new Error("The file has no players.");
  const have = new Set((data.players ?? []).map((p) => p.name.toLowerCase()));
  const added = [];
  for (const n of names) if (!have.has(n.toLowerCase())) { have.add(n.toLowerCase()); added.push({ id: newId(), name: n }); }
  const back = new Set(names.map((n) => n.toLowerCase()));
  return { ...data, players: [...(data.players ?? []), ...added], removedPlayers: (data.removedPlayers ?? []).filter((x) => !back.has(x)) };
}

/** Adds one exported tournament to its group (the group is created when it is missing); a tournament with the same id is replaced. */
function importTournament(data, raw) {
  const clean = cleanData({ groups: [{ ...raw.group, tournaments: [raw.tournament] }] });
  const incoming = clean.groups[0], t = incoming?.tournaments[0];
  if (!t) throw new Error("The file has no tournament.");
  const have = data.groups.find((g) => g.id === incoming.id);
  if (!have) return { ...data, groups: [...data.groups, incoming] };
  return { ...data, groups: data.groups.map((g) => (g.id !== have.id ? g : { ...g, tournaments: [t, ...g.tournaments.filter((x) => x.id !== t.id)] })) };
}

// ── changes (each returns new data) ──

const mapGroup = (data, groupId, fn) => ({ ...data, groups: data.groups.map((g) => (g.id === groupId ? fn(g) : g)) });
export const addGroup = (data, name, communityId) => ({ ...data, groups: [...data.groups, { id: newId(), ...(communityId ? { communityId } : {}), name: name.trim(), matchPoints: cleanMatchPoints(), matches: [], usePoints: true, columns: [...DEFAULT_GROUP_COLUMNS], tiebreakers: [...DEFAULT_TIEBREAKERS], skipDates: [], adjustments: [], tournaments: [] }] });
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

export function addTournament(data, groupId, { name, playerNames, roundsInput, allowRematch = false, usePlayoff = true, date }) {
  const names = Array.isArray(playerNames) ? playerNames : parseNames(playerNames);
  if (!name.trim()) throw new Error("Give the tournament a name.");
  if (names.length < 2) throw new Error("Add at least 2 players (one name per line).");
  const checked = checkRounds(roundsInput, names.length, allowRematch);
  if (checked.error) throw new Error(checked.error);
  const players = names.map((n) => ({ id: newId(), name: n }));
  const tournament = {
    id: newId(), name: name.trim(), createdAt: DATE_ONLY.test(date ?? "") ? `${date}T12:00:00.000Z` : new Date().toISOString(), // the day the tournament was played (noon, so every time zone shows the same day)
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
  for (const p of data.players ?? []) {
    if (!people.has(p.name.trim().toLowerCase())) people.set(p.name.trim().toLowerCase(), { name: p.name, games: 0, tournaments: 0, inGroup: false });
  }
  return [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// ── saved list of players (works without any tournament) ──

export function addPlayer(data, name) {
  const n = (name ?? "").trim().replace(/\s+/g, " ");
  if (!n) throw new Error("Enter a name.");
  if ((data.players ?? []).some((p) => p.name.toLowerCase() === n.toLowerCase())) throw new Error(`"${n}" is already in the list.`);
  return { ...data, players: [...(data.players ?? []), { id: newId(), name: n }], removedPlayers: (data.removedPlayers ?? []).filter((x) => x !== n.toLowerCase()) };
}
/** Puts everybody who played (and is not on the list yet) on the saved list. */
export function syncPlayers(data) {
  const have = new Set((data.players ?? []).map((p) => p.name.trim().toLowerCase()));
  const removed = new Set(data.removedPlayers ?? []);
  const fresh = knownPlayers(data, null).filter((k) => !have.has(k.name.trim().toLowerCase()) && !removed.has(k.name.trim().toLowerCase()));
  return { ...data, players: [...(data.players ?? []), ...fresh.map((k) => ({ id: newId(), name: k.name.trim() }))] };
}
/** Puts these names on the saved list when they are not there yet, so a player typed anywhere shows up in Players too. */
export function ensurePlayers(data, names) {
  const have = new Set((data.players ?? []).map((p) => nameKey(p.name)));
  const fresh = [];
  for (const raw of names ?? []) {
    const n = String(raw ?? "").trim().replace(/\s+/g, " ");
    if (n && !have.has(nameKey(n)) && !fresh.some((x) => nameKey(x) === nameKey(n))) fresh.push(n);
  }
  const used = new Set([...(names ?? [])].map((n) => nameKey(String(n ?? ""))));
  const removed = (data.removedPlayers ?? []).filter((x) => !used.has(x)); // somebody who plays again is back on the list
  if (!fresh.length && removed.length === (data.removedPlayers ?? []).length) return data;
  return { ...data, players: [...(data.players ?? []), ...fresh.map((name) => ({ id: newId(), name }))], removedPlayers: removed };
}
/**
 * Renames one player everywhere in the data: every group (games and tournaments) and the saved list of players.
 * A player is one person, so a name never differs between places. Throws an Error for the user.
 */
export function renameEverywhere(data, oldName, newName) {
  const to = (newName ?? "").trim().replace(/\s+/g, " ");
  if (!to) throw new Error("Enter a name.");
  let next = data;
  for (const g of data.groups) next = renamePlayer(next, g.id, oldName, to);
  const list = next.players ?? [];
  const mine = list.find((p) => nameKey(p.name) === nameKey(oldName));
  const other = list.find((p) => nameKey(p.name) === nameKey(to) && p !== mine);
  if (mine && other && nameKey(oldName) !== nameKey(to)) throw new Error(`"${to}" is already in the list of players.`);
  return { ...next, players: list.map((p) => (p === mine ? { ...p, name: to } : p)) };
}
/** Renames a player of the saved list (and, through it, everywhere). */
export function renameSavedPlayer(data, playerId, newName) {
  const p = (data.players ?? []).find((x) => x.id === playerId);
  return p ? renameEverywhere(data, p.name, newName) : data;
}
/** Removes the name from the list only; games and tournaments that already use it stay as they are. */
export function deleteSavedPlayer(data, playerId) {
  const p = (data.players ?? []).find((x) => x.id === playerId);
  if (!p) return data;
  return { ...data, players: data.players.filter((x) => x.id !== playerId), removedPlayers: [...new Set([...(data.removedPlayers ?? []), p.name.trim().toLowerCase()])] };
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
  medianBuchholz: { label: "Median Buchholz", help: TIEBREAKERS.medianBuchholz.help },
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
  const clean = cleanMatch({ ...match, id: newId(), createdAt: Date.now() });
  if (!clean) throw new Error(checkMatch(match));
  return mapGroup(data, groupId, (g) => ({ ...g, matches: [...g.matches, clean] }));
}
export function updateMatch(data, groupId, matchId, match) {
  const old = data.groups.find((g) => g.id === groupId)?.matches.find((m) => m.id === matchId);
  const clean = cleanMatch({ ...match, id: matchId, createdAt: old?.createdAt });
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
/**
 * Renames a player everywhere in a group: in every tournament and in the games outside tournaments.
 * Renaming to a name another player of the group already has joins the two (names are what identify a player),
 * unless they would end up in the same tournament or the same game. Throws an Error for the user.
 */
export function renamePlayer(data, groupId, oldName, newName) {
  const to = (newName ?? "").trim(), from = nameKey(oldName ?? "");
  if (!to) throw new Error("Enter a name.");
  const same = nameKey(to) === from;
  const group = data.groups.find((g) => g.id === groupId);
  if (!group) return data;
  if (!same) {
    for (const t of group.tournaments) {
      if (t.players.some((p) => nameKey(p.name) === from) && t.players.some((p) => nameKey(p.name) === nameKey(to))) throw new Error(`"${to}" already plays in ${t.name}.`);
    }
    for (const m of group.matches) {
      const pair = [nameKey(m.a), nameKey(m.b)];
      if (pair.includes(from) && pair.includes(nameKey(to))) throw new Error(`"${to}" already has a game against this player; a player cannot play themselves.`);
    }
  }
  const rename = (n) => (nameKey(n) === from ? to : n);
  return mapGroup(data, groupId, (g) => ({
    ...g,
    matches: g.matches.map((m) => ({ ...m, a: rename(m.a), b: rename(m.b) })),
    adjustments: (g.adjustments ?? []).map((a) => ({ ...a, entries: a.entries.map((e) => ({ ...e, name: rename(e.name) })) })),
    tournaments: g.tournaments.map((t) => ({ ...t, players: t.players.map((p) => ({ ...p, name: rename(p.name) })) })),
  }));
}

/** Changes the heroes, map and HP of one tournament game, and, with details.result "a" or "b", who won a game that is already decided (the pairing stays as it is). */
export function setPairingDetails(data, groupId, tournamentId, pairingId, details) {
  const pick = (k) => (k in details ? details[k] : undefined);
  return updateTournament(data, groupId, tournamentId, (t) => ({
    ...t,
    rounds: t.rounds.map((r) => ({
      ...r,
      pairings: r.pairings.map((p) => {
        if (p.id !== pairingId) return p;
        const next = { ...p };
        for (const k of ["heroA", "heroB", "map"]) if (pick(k) !== undefined) next[k] = text(details[k]);
        if (pick("posA") !== undefined) next.posA = posValue(details.posA);
        for (const k of ["hp", "loserHp"]) if (pick(k) !== undefined) next[k] = hpValue(details[k]);
        if ((details.result === "a" || details.result === "b") && (p.result === "a" || p.result === "b")) next.result = details.result;
        return next;
      }),
    })),
  }));
}

/** When a game outside tournaments was entered (older saves have no time: the game date is used). */
const entryTime = (m) => m.createdAt || Date.parse(m.date) || 0;
/** Newest entered first: by entry time, then the later one added (or the later round) first. */
const newestEntered = (list) => list.map((g, i) => [g, i]).sort(([x, i], [y, j]) => (y.at ?? 0) - (x.at ?? 0) || j - i).map(([g]) => g);

/**
 * Every game of one player in a group, newest first: games outside tournaments and games of tournaments (byes and
 * unplayed boards left out). { kind: "match" | "tournament", id, date, opponent, won, own: {hero, hp}, other: {hero, hp}, map, ... }.
 */
export function playerGames(group, name) {
  const me = nameKey(name), out = [];
  for (const m of group.matches ?? []) {
    const isA = nameKey(m.a) === me;
    if (!isA && nameKey(m.b) !== me) continue;
    const won = (m.result === "a") === isA;
    const posA = posValue(m.posA);
    const mine = isA ? { hero: m.heroA, pos: posA } : { hero: m.heroB, pos: otherPos(posA) }, theirs = isA ? { hero: m.heroB, pos: otherPos(posA) } : { hero: m.heroA, pos: posA };
    mine.hp = won ? m.hp : m.loserHp; theirs.hp = won ? m.loserHp : m.hp;
    out.push({ kind: "match", id: m.id, at: entryTime(m), date: m.date, opponent: isA ? m.b : m.a, won, own: mine, other: theirs, map: m.map, match: m });
  }
  for (const t of group.tournaments) {
    const mePlayer = t.players.find((p) => nameKey(p.name) === me);
    if (!mePlayer) continue;
    t.rounds.forEach((r, ri) => r.pairings.forEach((p) => {
      if (isBye(p) || (p.a !== mePlayer.id && p.b !== mePlayer.id) || !["a", "b"].includes(p.result)) return;
      const isA = p.a === mePlayer.id, won = (p.result === "a") === isA;
      const opp = t.players.find((x) => x.id === (isA ? p.b : p.a));
      const posA = posValue(p.posA);
      const mine = { hero: isA ? p.heroA : p.heroB, pos: isA ? posA : otherPos(posA), hp: won ? p.hp : p.loserHp }, theirs = { hero: isA ? p.heroB : p.heroA, pos: isA ? otherPos(posA) : posA, hp: won ? p.loserHp : p.hp };
      out.push({ kind: "tournament", id: p.id, at: Date.parse(t.createdAt) || 0, tournamentId: t.id, tournament: t.name, round: isPlayoff(r) ? "Bye playoff" : `Round ${ri + 1}`, date: (t.createdAt ?? "").slice(0, 10), order: ri, opponent: opp?.name ?? "?", won, isA, own: mine, other: theirs, map: p.map });
    }));
  }
  return newestEntered(out);
}

/**
 * Every game of a group in one list, newest first: games outside tournaments and the games with a result of all its tournaments.
 * { key, kind: "match" | "tournament", id, date, label (tournament and round), m: { a, b, result, heroA, heroB, map, hp, loserHp }, tournamentId }.
 */
export function groupGames(group) {
  const out = (group.matches ?? []).map((m) => ({ key: `m-${m.id}`, kind: "match", at: entryTime(m), id: m.id, date: m.date, label: "", order: 0, m }));
  for (const t of group.tournaments ?? []) {
    const name = (id) => t.players.find((p) => p.id === id)?.name ?? "?";
    t.rounds.forEach((r, ri) => r.pairings.forEach((p) => {
      if (isBye(p) || !["a", "b"].includes(p.result)) return;
      out.push({ key: `t-${p.id}`, kind: "tournament", at: Date.parse(t.createdAt) || 0, id: p.id, tournamentId: t.id, date: (t.createdAt ?? "").slice(0, 10), label: `${t.name} · ${isPlayoff(r) ? "Bye playoff" : `Round ${ri + 1}`}`, order: ri + 1,
        m: { a: name(p.a), b: name(p.b), result: p.result, heroA: p.heroA, heroB: p.heroB, posA: posValue(p.posA), map: p.map, hp: p.hp, loserHp: p.loserHp } });
    }));
  }
  return newestEntered(out);
}

/** Dates of games outside tournaments that are NOT a tournament day (casual games): the Awards tab leaves them out. */
export const setSkipDates = (data, groupId, list) => mapGroup(data, groupId, (g) => ({ ...g, skipDates: [...new Set(list)].filter((d) => DATE_ONLY.test(d)).sort() }));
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
  for (const a of group.adjustments ?? []) for (const e of a.entries) if (people.has(nameKey(e.name))) people.get(nameKey(e.name)).points += e.points; // added on purpose (bonus), only for players who exist
  const rows = rankPlayers(people, groupTiebreakers(group), Object.keys(TIEBREAKERS), group.usePoints !== false).map((r) => ({ ...r, games: r.wins + r.losses, values: { ...r.values, winPct: r.wins + r.losses ? r.wins / (r.wins + r.losses) : 0 } }));
  return { rows };
}

// ── CSV ──

const csvCell = (v) => { const s = String(v ?? ""); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (rows) => `${rows.map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`;

/** Every game of a tournament: round, board, players, heroes, result, map and the HP both players finished with. `labels` = { heroName, mapName }. */
export function matchesCsv(t, { heroName = (x) => x, mapName = (x) => x } = {}) {
  const nameOf = (id) => (id === "bye" ? "BYE" : t.players.find((p) => p.id === id)?.name ?? "?");
  const rows = [["Round", "Board", "Player A", "Hero A", "Position A", "Player B", "Hero B", "Position B", "Result", "Winner", "Map", "Winner HP left", "Loser HP left"]];
  t.rounds.forEach((r, ri) => r.pairings.forEach((p, i) => {
    const roundLabel = isPlayoff(r) ? "Bye playoff" : ri + 1;
    const winner = isBye(p) ? nameOf(p.a) : p.result === "a" ? nameOf(p.a) : p.result === "b" ? nameOf(p.b) : "";
    rows.push([roundLabel, i + 1, nameOf(p.a), heroName(p.heroA), posValue(p.posA), nameOf(p.b), heroName(p.heroB), otherPos(posValue(p.posA)), isBye(p) ? "Bye" : p.result ?? "", winner, mapName(p.map), p.hp, p.loserHp ?? ""]);
  }));
  return csv(rows);
}

/** The games outside tournaments of a group, one row each, oldest first. */
export function friendlyMatchesCsv(group, { heroName = (x) => x, mapName = (x) => x } = {}) {
  const rows = [["Date", "Player A", "Hero A", "Position A", "Player B", "Hero B", "Position B", "Winner", "Loser", "Map", "Winner HP left", "Loser HP left"]];
  for (const m of group.matches ?? []) {
    rows.push([m.date, m.a, heroName(m.heroA), posValue(m.posA), m.b, heroName(m.heroB), otherPos(posValue(m.posA)), m.result === "a" ? m.a : m.b, m.result === "a" ? m.b : m.a, mapName(m.map), m.hp, m.loserHp]);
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
