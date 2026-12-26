// Play-in / play-off events: kept in this browser and, when online storage is set up, in their own Firestore collection (swissPlayoff).
// They are separate from the groups: their games never count in any overall standings.
import { cleanGames, cleanHeroes, cleanSettings } from "./knockout.js";

export const PLAYOFF_KEY = "unmatched-swiss-playoff-v1";
export const PLAYOFF_DRAFT_KEY = "unmatched-swiss-playoff-draft-v1";

const text = (v) => (typeof v === "string" ? v.trim() : "");
export const emptyPlayoff = () => ({ version: 1, events: [] });

function cleanSlot(s) {
  if (s && Number.isInteger(s.entry) && s.entry >= 0) return { entry: s.entry };
  if (s && typeof s.win === "string") return { win: s.win };
  if (s && typeof s.lose === "string") return { lose: s.lose };
  return null;
}

export function cleanStage(raw, kind) {
  if (!raw || typeof raw !== "object" || raw.kind !== kind || !Array.isArray(raw.rounds) || !Array.isArray(raw.entries)) return null;
  const entries = raw.entries.map((e) => ({ pid: text(e?.pid), name: text(e?.name), group: e?.group === 1 ? 1 : 0, place: Math.trunc(Number(e?.place)) || 0 }));
  if (entries.some((e) => !e.name)) return null;
  const winGames = Math.min(5, Math.max(1, Math.trunc(Number(raw.winGames)) || (kind === "playin" ? 2 : 3)));
  const ids = new Set();
  const rounds = [];
  for (const r of raw.rounds) {
    const win = r?.win == null ? null : Math.min(5, Math.max(1, Math.trunc(Number(r.win)) || winGames));
    const matches = [];
    for (const m of Array.isArray(r?.matches) ? r.matches : []) {
      const a = cleanSlot(m?.a), b = cleanSlot(m?.b);
      if (!a || !b || typeof m.id !== "string" || ids.has(m.id)) return null;
      if ([a, b].some((s) => "entry" in s && s.entry >= entries.length)) return null;
      ids.add(m.id);
      const snap = Array.isArray(m.snap) && m.snap.length === 2 && m.snap.every((x) => typeof x === "string") ? m.snap : null;
      matches.push({
        id: m.id, a, b, heroes: { a: cleanHeroes(m.heroes?.a), b: cleanHeroes(m.heroes?.b) }, games: cleanGames(m.games, win ?? winGames), snap,
        ...(m.group === 0 || m.group === 1 ? { group: m.group } : {}), ...(typeof m.tag === "string" ? { tag: m.tag } : {}),
      });
    }
    if (!matches.length) return null;
    const dates = [0, 1].map((g) => (/^\d{4}-\d{2}-\d{2}$/.test(r.dates?.[g] || "") ? r.dates[g] : ""));
    rounds.push({ name: text(r.name) || "Round", ...(win ? { win } : {}), ...(/^\d{4}-\d{2}-\d{2}$/.test(r.date || "") ? { date: r.date } : {}), ...(dates.some(Boolean) ? { dates } : {}), matches });
  }
  if (!rounds.length) return null;
  return {
    id: text(raw.id) || "stage", kind, name: text(raw.name) || (kind === "playin" ? "Play-in" : "Play-off"), winGames, createdAt: text(raw.createdAt),
    ...(kind === "playin" ? { from: Math.max(1, Math.trunc(Number(raw.from)) || 1) } : {}), entries, rounds,
  };
}

export function cleanEvent(raw) {
  if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !raw.id) return null;
  const groups = Array.isArray(raw.groups) && raw.groups.length === 2 ? raw.groups.map((g) => ({ id: text(g?.id), name: text(g?.name) || "Group", tag: text(g?.tag) || text(g?.name) || "Group" })) : null;
  if (!groups) return null;
  const seen = new Set();
  const players = (Array.isArray(raw.players) ? raw.players : []).filter((p) => p && typeof p.id === "string" && text(p.name) && !seen.has(p.id) && seen.add(p.id))
    .map((p) => ({ id: p.id, name: text(p.name), group: p.group === 1 ? 1 : 0, place: Number.isFinite(Number(p.place)) ? Number(p.place) : 9999 }));
  return {
    id: raw.id, communityId: text(raw.communityId), name: text(raw.name) || "Play-in and play-off", createdAt: text(raw.createdAt), groups, settings: cleanSettings(raw.settings), players,
    playin: cleanStage(raw.playin, "playin"), playoff: cleanStage(raw.playoff, "playoff"),
    confirmed: { lineup: !!raw.confirmed?.lineup, playin: !!raw.confirmed?.playin },
  };
}

/** Accepts anything and returns { version, events } with only valid events. */
export function cleanPlayoff(raw) {
  const seen = new Set();
  const events = (Array.isArray(raw?.events) ? raw.events : []).map(cleanEvent).filter((e) => e && !seen.has(e.id) && seen.add(e.id));
  return { version: 1, events };
}

export function loadPlayoff() {
  try { return cleanPlayoff(JSON.parse(localStorage.getItem(PLAYOFF_KEY))); } catch { return emptyPlayoff(); }
}
export function savePlayoff(data) {
  try { localStorage.setItem(PLAYOFF_KEY, JSON.stringify(data)); return true; } catch { return false; }
}
/** The unsaved changes kept in this browser, or null. */
export function loadPlayoffDraft() {
  try { const raw = localStorage.getItem(PLAYOFF_DRAFT_KEY); return raw ? cleanPlayoff(JSON.parse(raw)) : null; } catch { return null; }
}
export function savePlayoffDraft(data) {
  try { if (data) localStorage.setItem(PLAYOFF_DRAFT_KEY, JSON.stringify(data)); else localStorage.removeItem(PLAYOFF_DRAFT_KEY); } catch { /* the draft lives in memory only */ }
}

export const updateEventIn = (data, id, fn) => ({ ...data, events: data.events.map((e) => (e.id === id ? fn(e) : e)) });
export const deleteEventIn = (data, id) => ({ ...data, events: data.events.filter((e) => e.id !== id) });
export const deleteCommunityEvents = (data, communityId) => ({ ...data, events: data.events.filter((e) => e.communityId !== communityId) });
export const eventsOf = (data, communityId) => data.events.filter((e) => e.communityId === communityId);
export const addEventTo = (data, event) => ({ ...data, events: [event, ...data.events] });

/** File contents for the whole data or one event (same shape as the saved data, so it can be imported again). */
export const exportPlayoff = (data, eventId = null) => JSON.stringify({ version: 1, kind: "swiss-playoff", events: eventId ? data.events.filter((e) => e.id === eventId) : data.events }, null, 2);
/** Adds the events of a file; one with the same id is replaced. Throws an Error for the user. */
export function importPlayoff(data, source, communityId = null) {
  let raw;
  try { raw = JSON.parse(source); } catch { throw new Error("This is not a valid play-in / play-off file."); }
  const incoming = cleanPlayoff(raw);
  if (communityId) incoming.events = incoming.events.map((e) => ({ ...e, communityId })); // an event always lands in the community it is imported into
  if (!incoming.events.length) throw new Error("The file has no play-in / play-off event.");
  const ids = new Set(incoming.events.map((e) => e.id));
  return { data: { ...data, events: [...incoming.events, ...data.events.filter((e) => !ids.has(e.id))] }, imported: incoming.events };
}

/** File contents for one stage ("playin" or "playoff") of an event, or null when the event has none yet. */
export function exportStage(event, kind) {
  const stage = event?.[kind];
  if (!stage) return null;
  return JSON.stringify({ version: 1, kind: `swiss-${kind}`, event: event.name, stage }, null, 2);
}
/** Puts the stage of a file into an event (replacing its own). Players are matched by id, then by name. Throws an Error for the user. */
export function importStage(event, source, kind) {
  const label = kind === "playin" ? "play-in" : "play-off";
  let raw;
  try { raw = JSON.parse(source); } catch { throw new Error(`This is not a valid ${label} file.`); }
  const wrapped = raw && raw.kind === `swiss-${kind}` ? raw.stage : raw?.events?.[0]?.[kind]; // a whole event file works too
  if (raw?.kind && raw.kind !== `swiss-${kind}` && raw.kind !== "swiss-playoff") throw new Error(`This file is not a ${label} file.`);
  const stage = cleanStage(wrapped, kind);
  if (!stage) throw new Error(`The file has no ${label}.`);
  const byId = new Map(event.players.map((p) => [p.id, p]));
  const byName = new Map(event.players.map((p) => [`${p.group}|${p.name.toLowerCase()}`, p]));
  const missing = [];
  const idMap = new Map();
  const entries = stage.entries.map((e) => {
    const p = byId.get(e.pid) && byId.get(e.pid).name.toLowerCase() === e.name.toLowerCase() ? byId.get(e.pid) : byName.get(`${e.group}|${e.name.toLowerCase()}`);
    if (!p) { missing.push(e.name); return e; }
    idMap.set(e.pid, p.id);
    return { ...e, pid: p.id, group: p.group };
  });
  if (missing.length) throw new Error(`These players are not in this event: ${missing.join(", ")}. Add them in Settings first.`);
  const rounds = stage.rounds.map((r) => ({ ...r, matches: r.matches.map((m) => (m.snap ? { ...m, snap: m.snap.map((x) => idMap.get(x) ?? x) } : m)) }));
  const next = { ...event, [kind]: { ...stage, entries, rounds } };
  return kind === "playin" ? { ...next, confirmed: { ...(event.confirmed ?? {}), playin: false } } : next;
}

/** Replaces everything of an event (settings, players, play-in, play-off) with the first event of a file; the event keeps its own id and community. Throws an Error for the user. */
export function importEventInto(event, source) {
  let raw;
  try { raw = JSON.parse(source); } catch { throw new Error("This is not a valid play-in / play-off file."); }
  const incoming = cleanPlayoff(raw).events[0];
  if (!incoming) throw new Error("The file has no play-in / play-off event.");
  return { ...incoming, id: event.id, communityId: event.communityId };
}
