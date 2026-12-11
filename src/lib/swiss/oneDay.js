// One-day tournaments: tournaments that stand on their own (no group). Kept in this browser and, when online storage is set up,
// in their own Firestore collection (swissOneDay), separate from the groups.
import { addGroup, addTournament, cleanTournament, emptyData } from "./store.js";

export const ONE_DAY_KEY = "unmatched-swiss-oneday-v1";

/** Accepts anything and returns { tournaments: [...] } with only valid tournaments. */
export function cleanOneDay(raw) {
  const seen = new Set();
  const tournaments = (Array.isArray(raw?.tournaments) ? raw.tournaments : []).map(cleanTournament).filter((t) => t && !seen.has(t.id) && seen.add(t.id));
  return { version: 1, tournaments };
}
export function loadOneDay() {
  try { return cleanOneDay(JSON.parse(localStorage.getItem(ONE_DAY_KEY))); } catch { return cleanOneDay(null); }
}
export function saveOneDay(data) {
  try { localStorage.setItem(ONE_DAY_KEY, JSON.stringify(data)); return true; } catch { return false; }
}
/** Creates a one-day tournament from the same input as a group tournament; returns the new data and the tournament. */
export function addOneDay(data, input) {
  const base = addGroup(emptyData(), "One-day tournament");
  const { tournament } = addTournament(base, base.groups[0].id, input);
  return { data: { ...data, tournaments: [tournament, ...data.tournaments] }, tournament };
}
export const updateOneDay = (data, id, fn) => ({ ...data, tournaments: data.tournaments.map((t) => (t.id === id ? fn(t) : t)) });
export const deleteOneDay = (data, id) => ({ ...data, tournaments: data.tournaments.filter((t) => t.id !== id) });
/** Online and local lists together: a tournament in both keeps the local copy when `preferLocal`, else the online one. */
export function mergeOneDay(local, remote, preferLocal) {
  const byId = new Map(remote.tournaments.map((t) => [t.id, t]));
  const merged = [...remote.tournaments];
  for (const t of local.tournaments) {
    if (!byId.has(t.id)) merged.push(t);
    else if (preferLocal) merged[merged.findIndex((x) => x.id === t.id)] = t;
  }
  return { version: 1, tournaments: merged.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")) };
}

/** File contents for one one-day tournament (same shape as the saved data, so it can be imported again). */
export const exportOneDay = (t) => JSON.stringify({ version: 1, kind: "swiss-one-day", tournaments: [t] }, null, 2);
/** Adds the tournaments of a file; one with the same id is replaced. Throws an Error for the user. */
export function importOneDay(data, source) {
  let raw;
  try { raw = JSON.parse(source); } catch { throw new Error("This is not a valid one-day tournament file."); }
  const incoming = cleanOneDay(raw);
  if (!incoming.tournaments.length) throw new Error("The file has no tournament.");
  const ids = new Set(incoming.tournaments.map((t) => t.id));
  return { data: { ...data, tournaments: [...incoming.tournaments, ...data.tournaments.filter((t) => !ids.has(t.id))] }, imported: incoming.tournaments };
}

const key = (n) => String(n ?? "").trim().toLowerCase();
/** Renames a player in every one-day tournament. Returns the same object when nobody had that name (a tournament that already has the new name is left alone). */
export function renameInOneDay(data, oldName, newName) {
  const to = String(newName ?? "").trim().replace(/\s+/g, " ");
  let changed = false;
  const tournaments = data.tournaments.map((t) => {
    if (!t.players.some((p) => key(p.name) === key(oldName))) return t;
    if (key(oldName) !== key(to) && t.players.some((p) => key(p.name) === key(to))) return t;
    changed = true;
    return { ...t, players: t.players.map((p) => (key(p.name) === key(oldName) ? { ...p, name: to } : p)) };
  });
  return changed ? { ...data, tournaments } : data;
}
