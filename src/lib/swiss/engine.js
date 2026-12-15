// Swiss tournament rules: points, tie-breakers, standings and pairing. Pure functions, no React.
//
// A tournament is { players: [{ id, name }], rounds: [{ id, pairings }], tiebreakers: [key] , roundsTotal: number | null }.
// A pairing is { id, a, b, result, heroA, heroB, map, hp }: `a` and `b` are player ids, `b` is BYE for a free round;
// result is null, "a" or "b" (a won / b won); hp is the HP the winner finished with, loserHp the loser's.

export const BYE = "bye";
export const BYE_PLAYOFF = "byePlayoff"; // kind of the extra round in which the players who had a bye play each other
export const DEFAULT_POINTS = { win: 2, loss: 1, bye: 0 };

export const TIEBREAKERS = {
  omw: { label: "Opponent Match Win % (OMW%)", help: "Average match-win percentage of your opponents, each counted as at least 33%. Rewards players who faced stronger opponents.", percent: true },
  buchholz: { label: "Buchholz", help: "Sum of the points of everyone you played." },
  sonneborn: { label: "Sonneborn-Berger", help: "Sum of the points of the opponents you beat." },
  buchholzCut1: { label: "Buchholz cut 1", help: "Buchholz without your weakest opponent." },
  medianBuchholz: { label: "Median Buchholz", help: "Buchholz without your best and your weakest opponent (with fewer than three opponents nothing is dropped)." },
  hp: { label: "HP left", help: "Total HP you finished with in your wins." },
  headToHead: { label: "Head-to-head", help: "Points in the games between the tied players." },
  wins: { label: "Wins", help: "Number of games won (a bye is not a win)." },
};
export const DEFAULT_TIEBREAKERS = ["wins", "buchholz", "headToHead"];

/** The usual number of Swiss rounds: enough for one player to stay unbeaten, ceil(log2(players)). */
export const suggestedRounds = (players) => (players < 2 ? 0 : Math.ceil(Math.log2(players)));
/** Most rounds in which nobody has to meet twice. */
export const maxRounds = (players) => Math.max(0, players % 2 ? players : players - 1);
/** Number of regular rounds (the bye playoff is extra). */
export const totalRounds = (t) => t.roundsTotal ?? suggestedRounds(t.players.length);
export const pointsOf = (t) => ({ ...DEFAULT_POINTS, ...t.points });
export const isPlayoff = (round) => round.kind === BYE_PLAYOFF;
export const regularRounds = (t) => t.rounds.filter((r) => !isPlayoff(r));
export const playoffRound = (t) => t.rounds.find(isPlayoff) ?? null;

/** Players who sat out a regular round with a bye. */
export const byePlayers = (t) => {
  const had = new Set(regularRounds(t).flatMap((r) => r.pairings.filter((p) => p.b === BYE).map((p) => p.a)));
  return t.players.filter((p) => had.has(p.id)).map((p) => p.id);
};
/** The players in a round: everybody, or only the bye players in the bye playoff. */
export const roundPlayers = (t, round) => (isPlayoff(round) ? byePlayers({ ...t, rounds: regularRounds(t) }) : t.players.map((p) => p.id));


export const isBye = (p) => p.b === BYE;
export const isPlayed = (p) => isBye(p) || p.result != null;
export const roundComplete = (round) => round.pairings.length > 0 && round.pairings.every(isPlayed);
export const pairKey = (x, y) => (x < y ? `${x}|${y}` : `${y}|${x}`);

/** Pairs (as keys) that played in the regular rounds, leaving out round `except` (an index, none by default). */
export function metPairs(rounds, except = -1) {
  const met = new Set();
  rounds.forEach((round, i) => { if (i !== except && !isPlayoff(round)) round.pairings.forEach((p) => { if (!isBye(p)) met.add(pairKey(p.a, p.b)); }); });
  return met;
}

/** True once the final table is known: all regular rounds are played and the bye playoff (if used and needed) is played. */
export function byesSettled(t, upTo = t.rounds.length) {
  if (t.finished && upTo >= t.rounds.length) return true; // finishing by hand settles the table
  const part = { ...t, rounds: t.rounds.slice(0, upTo) };
  const regular = regularRounds(part);
  if (regular.length < totalRounds(t) || !regular.every(roundComplete)) return false;
  if (t.usePlayoff === false) return true; // no bye playoff: the final table is known after the last round
  const playoff = playoffRound(part);
  return byePlayers(part).length < 2 || Boolean(playoff && roundComplete(playoff));
}

/** Whether the bye playoff can be created now: regular rounds done, two or more bye players, none created yet. */
export function canStartPlayoff(t) {
  const regular = regularRounds(t);
  return t.usePlayoff !== false && regular.length >= totalRounds(t) && regular.every(roundComplete) && byePlayers(t).length >= 2 && !playoffRound(t);
}

/**
 * Everything known about each player after the first `upTo` rounds (only games with a result count). A bye round
 * counts as nothing while the rounds are played; the player's game in the bye playoff replaces it. Only a bye that
 * is not replaced by such a game (a single bye player, or the odd one out of the playoff) is worth bye points, and
 * those are added once the final table is settled (see byesSettled). `byes` is the number of such byes.
 */
export function playerStats(t, upTo = t.rounds.length) {
  const pts = pointsOf(t);
  const countByes = byesSettled(t, upTo);
  const stats = new Map(t.players.map((p) => [p.id, { id: p.id, name: p.name, points: 0, wins: 0, losses: 0, byes: 0, playoffGames: 0, playoffBye: false, hp: 0, games: [] }]));
  for (const round of t.rounds.slice(0, upTo)) {
    for (const p of round.pairings) {
      if (isBye(p)) {
        const s = stats.get(p.a);
        if (s) { if (isPlayoff(round)) s.playoffBye = true; else s.byes += 1; }
        continue;
      }
      if (p.result == null) continue;
      const a = stats.get(p.a);
      const b = stats.get(p.b);
      if (!a || !b) continue;
      const score = p.result === "a" ? [1, 0] : [0, 1];
      for (const [me, opp, mine] of [[a, b, score[0]], [b, a, score[1]]]) {
        me.points += mine === 1 ? pts.win : pts.loss;
        if (mine === 1) { me.wins += 1; me.hp += Number(p.hp) || 0; } else me.losses += 1;
        me.games.push({ opp: opp.id, score: mine });
        if (isPlayoff(round)) me.playoffGames += 1;
      }
    }
  }
  for (const s of stats.values()) {
    s.byes = Math.max(0, s.byes - s.playoffGames); // each playoff game replaces one bye
    if (countByes) s.points += s.byes * pts.bye;
  }
  return stats;
}

function tiebreakValue(key, s, stats, group) {
  switch (key) {
    case "omw": {
      if (!s.games.length) return 0;
      const rate = (o) => { const n = o.wins + o.losses; return n ? Math.max(o.wins / n, 1 / 3) : 1 / 3; };
      return s.games.reduce((sum, g) => sum + rate(stats.get(g.opp)), 0) / s.games.length;
    }
    case "buchholz": return s.games.reduce((sum, g) => sum + stats.get(g.opp).points, 0);
    case "sonneborn": return s.games.reduce((sum, g) => sum + g.score * stats.get(g.opp).points, 0);
    case "headToHead": return s.games.filter((g) => group.some((o) => o.id === g.opp)).reduce((sum, g) => sum + g.score, 0);
    case "buchholzCut1": {
      const opp = s.games.map((g) => stats.get(g.opp).points).sort((a, b) => a - b);
      return opp.slice(opp.length > 1 ? 1 : 0).reduce((sum, v) => sum + v, 0);
    }
    case "medianBuchholz": {
      const opp = s.games.map((g) => stats.get(g.opp).points).sort((a, b) => a - b);
      return (opp.length > 2 ? opp.slice(1, -1) : opp).reduce((sum, v) => sum + v, 0);
    }
    case "hp": return s.hp;
    case "wins": return s.wins;
    default: return 0;
  }
}

// Splits `group` (tied so far) by each tie-breaker in turn; returns the groups that stay tied, best first.
function breakTies(group, criteria, stats, shown) {
  if (group.length < 2 || !criteria.length) return [group];
  const [key, ...rest] = criteria;
  const valued = group.map((s) => ({ s, v: tiebreakValue(key, s, stats, group) })).sort((x, y) => y.v - x.v);
  if (key === "headToHead") valued.forEach(({ s, v }) => shown.set(s.id, v)); // remember the value that was actually compared, among the players tied at that step
  const parts = [];
  for (const item of valued) {
    const last = parts.at(-1);
    if (last && Math.abs(last.v - item.v) < 1e-9) last.items.push(item.s);
    else parts.push({ v: item.v, items: [item.s] });
  }
  return parts.flatMap((part) => breakTies(part.items, rest, stats, shown));
}

/**
 * Standings after the first `upTo` rounds: rows best first with rank (players equal on points and every tie-breaker
 * share a rank and have `tied: true`), points, record and the value of each tie-breaker in the tournament's order.
 */
export function standings(t, upTo = t.rounds.length) {
  return rankPlayers(playerStats(t, upTo), t.tiebreakers ?? DEFAULT_TIEBREAKERS, [], t.usePoints !== false);
}

/**
 * Ranks a Map of player stats (`usePoints` false skips the points step: only the tie-breakers rank) ({ id, name, points, wins, losses, hp, games: [{ opp, score }] }, `opp` being a key of the
 * same map): points first, then the tie-breakers in order. Used for a tournament and, with the games of all its
 * tournaments added up, for the overall table of a group.
 */
export function rankPlayers(stats, criteria, extra = [], usePoints = true) {
  const keys = [...criteria, ...extra.filter((k) => !criteria.includes(k))]; // extra: values only shown, not used to rank
  const byPoints = [...stats.values()].sort((a, b) => b.points - a.points);
  const groups = [];
  for (const s of byPoints) {
    const last = groups.at(-1);
    if (last && (!usePoints || last[0].points === s.points)) last.push(s); // without points everybody starts tied
    else groups.push([s]);
  }
  const rows = [];
  const h2h = new Map();
  for (const tied of groups.flatMap((g) => breakTies(g, criteria, stats, h2h))) {
    const rank = rows.length + 1;
    [...tied].sort((a, b) => a.name.localeCompare(b.name)).forEach((s) => {
      rows.push({
        ...s, rank, tied: tied.length > 1,
        values: Object.fromEntries(keys.map((key) => [key, key === "headToHead" && h2h.has(s.id) ? h2h.get(s.id) : tiebreakValue(key, s, stats, tied)])),
      });
    });
  }
  return rows;
}

// ── pairing ──

/** Builds a full pairing of `order` (best first) where nobody meets twice; null when impossible. */
function matchUp(order, points, met) {
  let budget = 200000;
  const walk = (rest) => {
    if (!rest.length) return [];
    if (--budget < 0) return null;
    const [p, ...others] = rest;
    const group = rest.filter((q) => points.get(q) === points.get(p)); // p first
    const target = Math.floor(group.length / 2);
    const candidates = others
      .map((q) => ({ q, diff: Math.abs(points.get(p) - points.get(q)), spot: group.indexOf(q) }))
      .sort((x, y) => x.diff - y.diff || (x.spot < 0 ? 1 : 0) - (y.spot < 0 ? 1 : 0) || Math.abs(x.spot - target) - Math.abs(y.spot - target));
    for (const { q } of candidates) {
      if (met.has(pairKey(p, q))) continue;
      const tail = walk(others.filter((o) => o !== q));
      if (tail) return [[p, q], ...tail];
    }
    return null;
  };
  return walk(order);
}

const shuffle = (list, random) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const newPairing = (a, b, id) => ({ id, a, b, result: b === BYE ? "a" : null, heroA: "", heroB: "", posA: "", map: "", hp: "", loserHp: "" });

/**
 * Pairings for the next round, or for round `roundIndex` again. Round 1 is random; later rounds pair players with
 * similar points who have not met yet (unless the tournament allows rematches, then they are only avoided when
 * possible). With an odd number of players the lowest ranked player without a bye sits out. `playoff: true` pairs the
 * bye players with each other. Throws an Error for the user when it cannot be done.
 */
export function pairRound(t, { roundIndex = t.rounds.length, playoff = false, random = Math.random, newId = () => crypto.randomUUID() } = {}) {
  const earlier = { ...t, rounds: t.rounds.slice(0, roundIndex) };
  const regular = { ...t, rounds: regularRounds(t) };
  const rows = standings(earlier);
  const points = new Map(rows.map((r) => [r.id, r.points]));
  const ids = playoff ? byePlayers(regular) : t.players.map((p) => p.id);
  if (ids.length < 2) throw new Error(playoff ? "Fewer than 2 players had a bye." : "Add at least 2 players.");
  let order = roundIndex === 0 && !playoff ? shuffle(ids, random) : rows.map((r) => r.id).filter((id) => ids.includes(id));
  let bye = null;
  if (order.length % 2) {
    const hadBye = new Set(playoff ? [] : earlier.rounds.flatMap((r) => r.pairings.filter(isBye).map((p) => p.a)));
    bye = [...order].reverse().find((id) => !hadBye.has(id)) ?? order.at(-1);
    order = order.filter((id) => id !== bye);
  }
  const met = metPairs(t.rounds, roundIndex);
  const pairs = matchUp(order, points, met) ?? (t.allowRematch || playoff ? matchUp(order, points, new Set()) : null);
  if (!pairs) throw new Error("No pairing is possible without a rematch. Allow rematches in the settings, or edit the pairings by hand.");
  const pairings = pairs.map(([a, b]) => newPairing(a, b, newId()));
  if (bye) pairings.push(newPairing(bye, BYE, newId()));
  return pairings;
}

/** Problems with a round's pairings (empty when fine): missing or doubled players, rematches, extra byes. */
export function pairingProblems(t, roundIndex, pairings = t.rounds[roundIndex].pairings) {
  const nameOf = (id) => t.players.find((p) => p.id === id)?.name ?? "?";
  const round = t.rounds[roundIndex];
  const members = round ? roundPlayers(t, round) : t.players.map((p) => p.id);
  const playoff = Boolean(round && isPlayoff(round));
  const problems = [];
  const seen = new Set();
  const met = t.allowRematch || playoff ? new Set() : metPairs(t.rounds, roundIndex);
  let byes = 0;
  for (const p of pairings) {
    for (const id of [p.a, p.b]) {
      if (id === BYE) { byes += 1; continue; }
      if (seen.has(id)) problems.push(`${nameOf(id)} is in two places.`);
      seen.add(id);
    }
    if (p.a === p.b) problems.push(`${nameOf(p.a)} cannot play themselves.`);
    else if (!isBye(p) && met.has(pairKey(p.a, p.b))) problems.push(`${nameOf(p.a)} and ${nameOf(p.b)} already played each other.`);
  }
  for (const id of members) if (!seen.has(id)) problems.push(`${nameOf(id)} has no game.`);
  if (byes > 1 || (byes === 1 && members.length % 2 === 0)) problems.push("Too many byes.");
  return problems;
}

/**
 * Puts `playerId` (a player id or BYE) in a seat (`index`, side "a" or "b") and moves whoever sat there to the
 * seat the player left. Boards that change lose their result and game details. Returns new pairings.
 */
export function placePlayer(pairings, index, side, playerId) {
  const next = pairings.map((p) => ({ ...p }));
  const holder = next[index][side];
  if (holder === playerId) return pairings;
  const from = next.find((p) => p.a === playerId || p.b === playerId);
  const changed = new Set([next[index]]);
  if (from) {
    const fromSide = from.a === playerId ? "a" : "b";
    from[fromSide] = holder;
    changed.add(from);
  }
  next[index][side] = playerId;
  for (const p of changed) {
    if (p.b === BYE) Object.assign(p, { result: "a", heroA: "", heroB: "", posA: "", map: "", hp: "", loserHp: "" });
    else if (p.a === BYE) Object.assign(p, { a: p.b, b: BYE, result: "a", heroA: "", heroB: "", posA: "", map: "", hp: "", loserHp: "" });
    else Object.assign(p, { result: null, heroA: "", heroB: "", posA: "", map: "", hp: "", loserHp: "" });
  }
  return next;
}

