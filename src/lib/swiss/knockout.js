/* Play-in and play-off between two groups, all of it adjustable (see the settings of an event).
   An event keeps its players (name, group, place), its settings and the two stages (play-in, play-off). A stage only stores its
   entrants and the games played; names, scores and winners are always worked out from that, so editing an earlier result moves the
   players on by itself. Nothing here touches the overall standings.

   Settings: bracketSize (4, 8, 16, 32 = players of the play-off, half from each group), playIn (on/off), win counts (play-in,
   play-off, final) and the layout of the first round: "cross" (every first-round match is group against group, mirrored like
   the printed bracket), "sides" (the left half is one group, the right half the other, the final is group against group) or
   "custom" (every first-round slot picked by hand).
   Play-in (per group, the 4 places before the end of the group's quota): first vs second, third vs fourth, the loser of the first
   match plays the winner of the second for the second spot; the loser of the second match is out.
   Heroes: before a match each player names up to 3 heroes. A hero that won a game can not be used again by that player
   in the same match; a hero that lost can. */

export const MAX_HEROES = 3;
export const maxGames = (win) => win * 2 - 1;
export const BRACKET_SIZES = [4, 8, 16, 32];
export const LAYOUTS = ["cross", "sides", "custom"];

const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`);
const text = (v) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
const numberOrEmpty = (v) => (v === "" || v == null || !Number.isFinite(Number(v)) ? "" : Math.trunc(Number(v)));
const clampInt = (v, min, max, fallback) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; };

// ── settings ──

export const defaultSettings = () => ({ bracketSize: 16, playIn: true, playInGroups: [true, true], playInWin: 2, playOffWin: 3, finalWin: 3, layout: "cross", custom: null });
export const quotaOf = (s) => s.bracketSize / 2; // play-off places of each group
export const playInFrom = (s) => quotaOf(s) - 1; // first place of a group that plays the play-in

const validCustom = (c, quota) => {
  if (!Array.isArray(c) || c.length !== quota) return false;
  const used = new Set();
  for (const pair of c) {
    if (!Array.isArray(pair) || pair.length !== 2) return false;
    for (const x of pair) {
      if (!x || (x.g !== 0 && x.g !== 1) || !Number.isInteger(x.seed) || x.seed < 1 || x.seed > quota || used.has(`${x.g}:${x.seed}`)) return false;
      used.add(`${x.g}:${x.seed}`);
    }
  }
  return true;
};

/** Does this group play the play-in? (the other one goes straight to the play-off with its first places) */
export const hasPlayIn = (s, gi) => !!s.playIn && !!s.playInGroups?.[gi];

export function cleanSettings(raw) {
  const d = defaultSettings(), r = raw && typeof raw === "object" ? raw : {};
  const bracketSize = BRACKET_SIZES.includes(Number(r.bracketSize)) ? Number(r.bracketSize) : d.bracketSize;
  const layout = LAYOUTS.includes(r.layout) ? r.layout : d.layout;
  const custom = validCustom(r.custom, bracketSize / 2) ? r.custom.map(([a, b]) => [{ g: a.g, seed: a.seed }, { g: b.g, seed: b.seed }]) : null;
  const groups = Array.isArray(r.playInGroups) && r.playInGroups.length === 2 ? r.playInGroups.map((x) => x !== false) : [true, true]; // which group plays the play-in
  return {
    bracketSize, playIn: bracketSize >= 8 && r.playIn !== false && (groups[0] || groups[1]), playInGroups: groups, // a 4 player play-off has no room for a play-in
    layout: layout === "custom" && !custom ? "cross" : layout, custom,
    playInWin: clampInt(r.playInWin, 1, 5, d.playInWin), playOffWin: clampInt(r.playOffWin, 1, 5, d.playOffWin), finalWin: clampInt(r.finalWin, 1, 5, d.finalWin),
  };
}

// ── games and heroes ──

/** Score of one series. Games after the deciding one are ignored. */
export function seriesScore(games = [], win = 3) {
  let a = 0, b = 0;
  for (const g of games) {
    if (a >= win || b >= win) break;
    if (g?.result === "a") a++; else if (g?.result === "b") b++;
  }
  const winner = a >= win ? "a" : b >= win ? "b" : null;
  return { a, b, winner, over: winner !== null };
}

/** Keeps the games that count (a winner is required, everything else is optional detail). */
export function cleanGames(games, win = 3) {
  const out = [];
  for (const g of Array.isArray(games) ? games : []) {
    if (out.length >= maxGames(win) || seriesScore(out, win).over) break;
    if (g?.result !== "a" && g?.result !== "b") continue;
    const pos = Number(g.posA);
    out.push({ result: g.result, heroA: text(g.heroA), heroB: text(g.heroB), posA: pos === 1 || pos === 2 ? pos : "", map: text(g.map), hp: numberOrEmpty(g.hp), loserHp: numberOrEmpty(g.loserHp) });
  }
  return out;
}

/** Up to 3 different heroes, in the order given. */
export const cleanHeroes = (list) => [...new Set((Array.isArray(list) ? list : []).map(text).filter(Boolean))].slice(0, MAX_HEROES);

// ── players and the event ──

const entry = (p, group, place) => ({ pid: p.id, name: p.name, group, place });
const match = (a, b, extra = {}) => ({ id: newId(), a, b, heroes: { a: [], b: [] }, games: [], snap: null, ...extra });

/** The players of one group (0 or 1), best place first. */
export const groupPlayers = (event, gi) => event.players.filter((p) => p.group === gi).sort((x, y) => x.place - y.place || x.name.localeCompare(y.name));

/** Renumbers the places of every group 1, 2, 3 … in the current order. */
function renumber(players) {
  const out = [];
  [0, 1].forEach((gi) => players.filter((p) => p.group === gi).sort((x, y) => x.place - y.place).forEach((p, i) => out.push({ ...p, place: i + 1 })));
  return out;
}

/** A new event. `groups` = [{ id, name }, { id, name }], `tables` = { groupId: [player names, best first] }. */
export function createEvent({ name, groups, tables, settings, communityId = "" }) {
  if (!Array.isArray(groups) || groups.length !== 2 || groups[0].id === groups[1].id) throw new Error("Pick two different groups.");
  for (const g of groups) if ((tables?.[g.id]?.length ?? 0) < 1) throw new Error(`The group "${g.name}" has no players in its table yet.`);
  const players = groups.flatMap((g, gi) => tables[g.id].map((n, i) => ({ id: newId(), name: text(n), group: gi, place: i + 1 })));
  return {
    id: newId(), communityId, name: text(name) || "Play-in and play-off", createdAt: new Date().toISOString(),
    groups: groups.map((g) => ({ id: g.id, name: g.name, tag: g.name })), settings: cleanSettings(settings), players, playin: null, playoff: null, confirmed: { lineup: false, playin: false },
  };
}

// ── building the stages ──

/** Play-in of both groups. */
export function createPlayIn(event) {
  const s = event.settings, from = playInFrom(s);
  const entries = [], first = [], second = [];
  [0, 1].filter((gi) => hasPlayIn(s, gi)).forEach((gi) => {
    const list = groupPlayers(event, gi);
    if (list.length < from + 3) throw new Error(`"${event.groups[gi].name}" needs at least ${from + 3} players for the play-in (places ${from}-${from + 3}).`);
    const base = entries.length;
    [0, 1, 2, 3].forEach((i) => entries.push(entry(list[from - 1 + i], gi, from + i)));
    const m1 = match({ entry: base }, { entry: base + 1 }, { group: gi, tag: "top" });
    const m2 = match({ entry: base + 2 }, { entry: base + 3 }, { group: gi, tag: "low" });
    const m3 = match({ lose: m1.id }, { win: m2.id }, { group: gi, tag: "decider" });
    first.push(m1, m2); second.push(m3);
  });
  return { id: newId(), kind: "playin", name: "Play-in", winGames: s.playInWin, from, createdAt: new Date().toISOString(), entries, rounds: [{ name: "Round 1", matches: first }, { name: `Decider for place ${from + 1}`, matches: second }] };
}

/** Final places `from` and `from`+1 of every group, null until decided: { 0: { [from]: entry|null, [from+1]: entry|null }, 1: … }. */
export function playInPlaces(stage) {
  const out = { 0: { [stage.from]: null, [stage.from + 1]: null }, 1: { [stage.from]: null, [stage.from + 1]: null } };
  for (const m of matchesOf(stage)) {
    if (m.tag === "top") out[m.group][stage.from] = m.winner;
    if (m.tag === "decider") out[m.group][stage.from + 1] = m.winner;
  }
  return out;
}

/** The play-off players of each group, seeds 1 … quota: [[entry|null …], [entry|null …]]. A null is a place that the play-in has not decided yet.
    Throws when a group has too few players. */
export function qualifiers(event) {
  const s = event.settings, quota = quotaOf(s), from = playInFrom(s);
  return [0, 1].map((gi) => {
    const list = groupPlayers(event, gi), direct = hasPlayIn(s, gi) ? from - 1 : quota;
    if (list.length < direct) throw new Error(`"${event.groups[gi].name}" needs at least ${direct} players.`);
    const out = list.slice(0, direct).map((p, i) => entry(p, gi, i + 1));
    if (hasPlayIn(s, gi)) {
      const places = event.playin ? playInPlaces(event.playin)[gi] : {};
      [from, from + 1].forEach((p) => out.push(places[p] ? { ...places[p], place: p } : null));
    }
    return out;
  });
}

/** Seeds in bracket order: neighbours meet first (1-8, 4-5, 3-6, 2-7 for 8 seeds, as in the printed bracket). */
export function seedOrder(n) {
  if (n <= 1) return [1];
  if (n === 2) return [1, 2];
  if (n === 4) return [1, 4, 3, 2];
  return seedOrder(n / 2).flatMap((s) => [s, n + 1 - s]);
}

/** First-round pairs [{ g, seed }, { g, seed }] in bracket order: the first half is the left side, the second half the right side. */
export function layoutPairs(settings) {
  const quota = quotaOf(settings), order = seedOrder(quota);
  if (settings.layout === "custom" && validCustom(settings.custom, quota)) return settings.custom;
  const out = [];
  [0, 1].forEach((side) => {
    for (let k = 0; k < order.length / 2; k++) {
      const s1 = order[2 * k], s2 = order[2 * k + 1];
      if (settings.layout === "sides") out.push([{ g: side, seed: s1 }, { g: side, seed: s2 }]);
      else { const owner = (k + side) % 2; out.push([{ g: owner, seed: s1 }, { g: 1 - owner, seed: s2 }]); }
    }
  });
  return out;
}

const roundName = (matches) => (matches === 1 ? "Final" : matches === 2 ? "Semifinals" : matches === 4 ? "Quarterfinals" : `Round of ${matches * 2}`);

/** The play-off bracket. With the play-in on it needs the play-in finished. */
export function createPlayOff(event) {
  const s = event.settings, quota = quotaOf(s);
  const q = qualifiers(event);
  if (q.some((list) => list.some((e) => !e))) throw new Error("Finish the play-in first: every play-off place must be decided.");
  const entries = [...q[0], ...q[1]];
  if (new Set(entries.map((e) => e.name.toLowerCase())).size !== entries.length) throw new Error("A player can only be in the play-off once.");
  const at = ({ g, seed }) => g * quota + seed - 1;
  let prev = layoutPairs(s).map(([x, y]) => match({ entry: at(x) }, { entry: at(y) }));
  const rounds = [{ name: roundName(prev.length), matches: prev }];
  while (prev.length > 1) {
    const next = [];
    for (let i = 0; i < prev.length; i += 2) next.push(match({ win: prev[i].id }, { win: prev[i + 1].id }));
    rounds.push({ name: roundName(next.length), matches: next });
    prev = next;
  }
  const semis = rounds.at(-2)?.matches;
  const last = rounds.at(-1);
  last.matches[0].tag = "final";
  // the two losers of the semifinals play for the 3rd place, next to the final
  if (semis?.length === 2) last.matches.push(match({ lose: semis[0].id }, { lose: semis[1].id }, { tag: "third" }));
  last.win = s.finalWin;
  return { id: newId(), kind: "playoff", name: "Play-off", winGames: s.playOffWin, createdAt: new Date().toISOString(), entries, rounds };
}

const winOf = (stage, round) => round.win ?? stage.winGames ?? 3;

/* Walks the rounds in order and works out who plays whom. `visit(match, playerA, playerB, win)` may change the match. */
function walk(stage, visit) {
  const outcome = new Map(); // match id -> { winner, loser }
  const who = (slot) => ("entry" in slot ? stage.entries[slot.entry] : "win" in slot ? outcome.get(slot.win)?.winner ?? null : outcome.get(slot.lose)?.loser ?? null);
  stage.rounds.forEach((round) => round.matches.forEach((m) => {
    const pa = who(m.a), pb = who(m.b), win = winOf(stage, round);
    visit(m, pa, pb, win);
    const s = seriesScore(m.games, win);
    if (s.winner && pa && pb) outcome.set(m.id, s.winner === "a" ? { winner: pa, loser: pb } : { winner: pb, loser: pa });
  }));
}

/** Heroes a player may still pick in game number `index` (0-based) of a match: his own heroes minus those that already won a game for him.
    `list` is null when he named no heroes (then any hero may be picked), `locked` are the heroes that can not be used again. */
export function heroChoices(match, side, index = match.games.length) {
  const locked = match.games.slice(0, index).filter((g) => g.result === side && g[side === "a" ? "heroA" : "heroB"]).map((g) => g[side === "a" ? "heroA" : "heroB"]);
  const own = match.heroes?.[side] ?? [];
  return { locked, list: own.length ? own.filter((h) => !locked.includes(h)) : null };
}

/** Games that break the hero rules (e.g. a hero used again after it won): [{ game, side, hero, why }]. */
export function heroProblems(match) {
  const out = [];
  match.games.forEach((g, i) => ["a", "b"].forEach((side) => {
    const hero = g[side === "a" ? "heroA" : "heroB"]; if (!hero) return;
    const { locked, list } = heroChoices(match, side, i);
    if (locked.includes(hero)) out.push({ game: i + 1, side, hero, why: "already won a game with this hero" });
    else if (list && !list.includes(hero)) out.push({ game: i + 1, side, hero, why: "is not one of the heroes named for this match" });
  }));
  return out;
}

/** Everything worked out from the stage: both players (null while an earlier match is open), score, winner, loser, hero problems and whether the entered data is out of date. */
export function resolve(stage) {
  const rounds = stage.rounds.map((r) => ({ name: r.name, date: r.date ?? "", dates: [r.dates?.[0] ?? "", r.dates?.[1] ?? ""], win: winOf(stage, r), matches: [] }));
  const index = new Map(stage.rounds.flatMap((r, ri) => r.matches.map((m) => [m.id, ri])));
  walk(stage, (m, pa, pb, win) => {
    const score = seriesScore(m.games, win);
    const decided = score.winner && pa && pb;
    const full = {
      ...m, win, playerA: pa, playerB: pb, score, ready: Boolean(pa && pb),
      winner: decided ? (score.winner === "a" ? pa : pb) : null, loser: decided ? (score.winner === "a" ? pb : pa) : null,
      stale: (m.games.length > 0 || m.heroes.a.length > 0 || m.heroes.b.length > 0) && !(pa && pb && m.snap && m.snap[0] === pa.name && m.snap[1] === pb.name),
    };
    full.problems = heroProblems(full);
    rounds[index.get(m.id)].matches.push(full);
  });
  return rounds;
}

/* Clears what was entered for a match whose players are no longer the ones it was entered for. Returns how many matches lost data. */
function reconcile(stage, keepId) {
  let cleared = 0;
  walk(stage, (m, pa, pb) => {
    const has = m.games.length > 0 || m.heroes.a.length > 0 || m.heroes.b.length > 0;
    if (has && (!pa || !pb || (m.id !== keepId && m.snap && (m.snap[0] !== pa.name || m.snap[1] !== pb.name)))) { m.games = []; m.heroes = { a: [], b: [] }; cleared++; }
    m.snap = m.games.length || m.heroes.a.length || m.heroes.b.length ? [pa.name, pb.name] : null;
  });
  return cleared;
}
const mapMatch = (stage, id, fn) => ({ ...stage, rounds: stage.rounds.map((r) => ({ ...r, matches: r.matches.map((m) => ({ ...m, heroes: { a: [...m.heroes.a], b: [...m.heroes.b] }, ...(m.id === id ? fn(m, winOf(stage, r)) : {}) })) })) });

/** Sets the games of one match. Returns { stage, cleared } where cleared = later matches that lost their data because their players changed. */
export function setGames(stage, matchId, games) {
  const next = mapMatch(stage, matchId, (m, win) => ({ games: cleanGames(games, win) }));
  return { stage: next, cleared: reconcile(next, matchId) };
}

/** Sets the (up to 3) heroes one player brings to a match: side is "a" or "b". */
export function setHeroes(stage, matchId, side, heroes) {
  const next = mapMatch(stage, matchId, (m) => ({ heroes: { ...m.heroes, [side]: cleanHeroes(heroes) } }));
  return { stage: next, cleared: reconcile(next, matchId) };
}

export const matchesOf = (stage) => resolve(stage).flatMap((r) => r.matches);
export const isComplete = (stage) => matchesOf(stage).every((m) => m.winner);
export const champion = (stage) => (stage.kind === "playoff" ? matchesOf(stage).find((m) => m.tag === "final")?.winner ?? null : null);
/** The winner of the match for the 3rd place, or null. */
export const thirdPlace = (stage) => (stage.kind === "playoff" ? matchesOf(stage).find((m) => m.tag === "third")?.winner ?? null : null);
export const gamesPlayed = (stage) => matchesOf(stage).reduce((n, m) => n + m.games.length, 0);

// ── changing an event ──

const keyOf = (a, b) => [a, b].map((n) => n.toLowerCase()).sort().join("\u0000");
const flipGame = (g) => ({ ...g, result: g.result === "a" ? "b" : "a", heroA: g.heroB, heroB: g.heroA, posA: g.posA === 1 ? 2 : g.posA === 2 ? 1 : "" });

/* Copies the games and heroes of `old` into the new stage `fresh` wherever the same two players meet again. */
function carryOver(old, fresh) {
  const prev = new Map();
  for (const m of matchesOf(old)) {
    if (m.playerA && m.playerB && (m.games.length || m.heroes.a.length || m.heroes.b.length)) prev.set(keyOf(m.playerA.name, m.playerB.name), m);
  }
  const next = JSON.parse(JSON.stringify(fresh));
  walk(next, (m, pa, pb, win) => {
    if (!pa || !pb) return;
    const hit = prev.get(keyOf(pa.name, pb.name));
    if (!hit) return;
    const same = hit.playerA.name.toLowerCase() === pa.name.toLowerCase();
    m.games = cleanGames(same ? hit.games : hit.games.map(flipGame), win);
    m.heroes = same ? { a: [...hit.heroes.a], b: [...hit.heroes.b] } : { a: [...hit.heroes.b], b: [...hit.heroes.a] };
  });
  next.rounds.forEach((r) => { const o = old.rounds.find((x) => x.name === r.name); if (o?.date) r.date = o.date; if (o?.dates) r.dates = [...o.dates]; }); // the dates of the rounds stay
  reconcile(next, null);
  return next;
}

/** Builds the stages again after players or settings changed; games between the same two players are kept.
    Returns { event, notes } where notes tell what could not be kept. */
export function rebuild(event) {
  const notes = [];
  let next = { ...event, players: renumber(event.players), settings: cleanSettings(event.settings) };
  if (!event.playin && !event.playoff) next.confirmed = { ...(event.confirmed ?? {}), lineup: false, playin: false }; // the line-up changed before anything started: it has to be confirmed again
  if (event.playin) {
    if (!next.settings.playIn) { next = { ...next, playin: null }; notes.push("The play-in was removed because it is switched off."); }
    else {
      try { next = { ...next, playin: carryOver(event.playin, createPlayIn(next)) }; } catch (e) { next = { ...next, playin: null }; notes.push(`The play-in was removed: ${e.message}`); }
    }
  }
  if (event.playoff) {
    try { next = { ...next, playoff: carryOver(event.playoff, createPlayOff(next)) }; } catch (e) { next = { ...next, playoff: null }; notes.push(`The play-off was removed: ${e.message}`); }
  }
  return { event: next, notes };
}

/** Changes settings (a new bracket size forgets a hand-made layout). */
export function updateSettings(event, patch) {
  const sizeChanged = patch.bracketSize != null && Number(patch.bracketSize) !== event.settings.bracketSize;
  const reopen = patch.playIn === true && !(patch.playInGroups ?? event.settings.playInGroups).some(Boolean);
  return rebuild({ ...event, settings: cleanSettings({ ...event.settings, ...patch, ...(reopen ? { playInGroups: [true, true] } : {}), ...(sizeChanged && !("custom" in patch) ? { custom: null } : {}) }) });
}
export const renameEvent = (event, name) => ({ ...event, name: text(name) || event.name });
export const setGroupTag = (event, gi, tag) => ({ ...event, groups: event.groups.map((g, i) => (i === gi ? { ...g, tag: text(tag) || g.name } : g)) });

export function addPlayer(event, { name, group }) {
  const n = text(name);
  if (!n) throw new Error("Type a name.");
  if (event.players.some((p) => p.name.toLowerCase() === n.toLowerCase())) throw new Error(`"${n}" is already in the list.`);
  const gi = group === 1 ? 1 : 0;
  return rebuild({ ...event, players: [...event.players, { id: newId(), name: n, group: gi, place: event.players.filter((p) => p.group === gi).length + 1 }] });
}
export function removePlayer(event, id) { return rebuild({ ...event, players: event.players.filter((p) => p.id !== id) }); }
export function renamePlayer(event, id, name) {
  const n = text(name);
  if (!n) throw new Error("Type a name.");
  if (event.players.some((p) => p.id !== id && p.name.toLowerCase() === n.toLowerCase())) throw new Error(`"${n}" is already in the list.`);
  const from = event.players.find((p) => p.id === id)?.name;
  const rename = (e) => (e.pid === id ? { ...e, name: n } : e);
  const stage = (st) => (st ? { ...st, entries: st.entries.map(rename), rounds: st.rounds.map((r) => ({ ...r, matches: r.matches.map((m) => ({ ...m, snap: m.snap?.map((x) => (x === from ? n : x)) ?? null })) })) } : st);
  return { ...event, players: event.players.map((p) => (p.id === id ? { ...p, name: n } : p)), playin: stage(event.playin), playoff: stage(event.playoff) };
}
/** Puts a player in `group` (0 or 1) at `place` (1 = best); the others close the gap and make room. */
export function movePlayer(event, id, group, place) {
  const me = event.players.find((p) => p.id === id);
  if (!me) return rebuild(event);
  const gi = group === 1 ? 1 : 0;
  const rest = event.players.filter((p) => p.id !== id);
  const target = rest.filter((p) => p.group === gi).sort((x, y) => x.place - y.place);
  target.splice(Math.min(target.length, Math.max(0, (Math.trunc(Number(place)) || 1) - 1)), 0, { ...me, group: gi });
  return rebuild({ ...event, players: [...rest.filter((p) => p.group !== gi), ...target.map((p, i) => ({ ...p, place: i + 1 }))] });
}
/** Replaces the players with the current tables of the two groups ({ groupId: [names] }). */
export function resetPlayers(event, tables) {
  const players = event.groups.flatMap((g, gi) => (tables[g.id] ?? []).map((n, i) => ({ id: newId(), name: text(n), group: gi, place: i + 1 })));
  return rebuild({ ...event, players });
}

export function startPlayIn(event) {
  if (!event.settings.playIn) throw new Error("The play-in is switched off in the settings.");
  return { ...event, playin: createPlayIn(event) };
}
/** Who goes where, per group: [{pid,name,place,status: "direct" | "playin" | "out"}]. Direct = straight into the play-off, playin = plays the play-in. */
export function lineup(event) {
  const s = event.settings, quota = quotaOf(s), from = playInFrom(s);
  return [0, 1].map((gi) => groupPlayers(event, gi).map((p, i) => {
    const place = i + 1;
    const status = hasPlayIn(s, gi) ? (place < from ? "direct" : place < from + 4 ? "playin" : "out") : (place <= quota ? "direct" : "out");
    return { pid: p.id, name: p.name, place, status };
  }));
}
/** Problems that stop the line-up from being confirmed (a group with too few players), or []. */
export function lineupProblems(event) {
  const s = event.settings;
  const needOf = (gi) => (hasPlayIn(s, gi) ? playInFrom(s) + 3 : quotaOf(s));
  return [0, 1].filter((gi) => groupPlayers(event, gi).length < needOf(gi)).map((gi) => `"${event.groups[gi].name}" needs at least ${needOf(gi)} players (it has ${groupPlayers(event, gi).length}).`);
}
export const confirmLineup = (event, on = true) => ({ ...event, confirmed: { ...(event.confirmed ?? {}), lineup: !!on } });
export const confirmPlayInResult = (event, on = true) => ({ ...event, confirmed: { ...(event.confirmed ?? {}), playin: !!on } });
/** The line-up counts as confirmed when the admin did it, or when a stage already exists (events made before this step). */
export const lineupConfirmed = (event) => !!event.confirmed?.lineup || !!event.playin || !!event.playoff;
export const playInConfirmed = (event) => !!event.playoff || (!!event.confirmed?.playin && !!event.playin && isComplete(event.playin));
export function startPlayOff(event) { return { ...event, playoff: createPlayOff(event) }; }
/** Deletes a stage; deleting the play-in also deletes the play-off, which is built from it. */
export function deleteStage(event, kind) { return kind === "playin" ? { ...event, playin: null, playoff: null, confirmed: { ...(event.confirmed ?? {}), playin: false } } : { ...event, playoff: null }; }
/** The day a round was played (yyyy-mm-dd, or "" to clear it). Every round can have its own date; with `group` (0 or 1) the date is only the one of that group's matches (the play-in of the two groups is played on different days). */
export function setRoundDate(stage, index, date, group = null) {
  if (!stage.rounds[index]) return stage;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(date || "") ? date : "";
  return { ...stage, rounds: stage.rounds.map((r, i) => {
    if (i !== index) return r;
    const next = { ...r };
    if (group === 0 || group === 1) {
      const dates = [r.dates?.[0] ?? "", r.dates?.[1] ?? ""];
      dates[group] = d;
      delete next.dates;
      if (dates.some(Boolean)) next.dates = dates;
      return next;
    }
    delete next.date; if (d) next.date = d; return next;
  }) };
}
/** The day of one match: the date of its group when the round has one, else the date of the round ("" when none). */
export const matchDate = (round, match) => ((match?.group === 0 || match?.group === 1) && round.dates?.[match.group]) || round.date || "";
export const eventStage = (event, kind) => (kind === "playin" ? event.playin : event.playoff);
export const withStage = (event, kind, stage) => ({ ...event, [kind === "playin" ? "playin" : "playoff"]: stage });
export const tagOf = (event, group) => event.groups[group]?.tag ?? "";

/** The heroes a player named in his latest earlier match of the stage (to fill in the next one), or []. side = "a" | "b". */
export function previousHeroes(stage, matchId, side) {
  const all = matchesOf(stage), at = all.findIndex((m) => m.id === matchId);
  const player = at < 0 ? null : all[at][side === "a" ? "playerA" : "playerB"];
  if (!player) return [];
  for (let i = at - 1; i >= 0; i--) {
    for (const s of ["a", "b"]) {
      const p = all[i][s === "a" ? "playerA" : "playerB"];
      if (p && p.name === player.name && all[i].heroes[s].length) return all[i].heroes[s];
    }
  }
  return [];
}

/** The final result of a finished play-off: { first, second, third, fourth, rest: [{ from, to, players: [entry] }] } (rest = the players knocked out earlier, best round first),
    or null while it is not finished. Players knocked out in the same round share a range of places (5-8, 9-16 …). */
export function finalResult(stage) {
  if (stage.kind !== "playoff" || !isComplete(stage)) return null;
  const rounds = resolve(stage), all = rounds.flatMap((r) => r.matches);
  const final = all.find((m) => m.tag === "final"), third = all.find((m) => m.tag === "third");
  const rest = [];
  for (let r = rounds.length - 3; r >= 0; r--) {
    const k = rounds[r].matches.length;
    const players = rounds[r].matches.map((m) => m.loser).sort((a, b) => a.place - b.place || a.group - b.group || a.name.localeCompare(b.name));
    rest.push({ from: k + 1, to: 2 * k, name: rounds[r].name, players });
  }
  return { first: final.winner, second: final.loser, third: third?.winner ?? null, fourth: third?.loser ?? null, rest };
}
