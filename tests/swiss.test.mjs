import test from "node:test";
import assert from "node:assert/strict";
import { BYE, BYE_PLAYOFF, byePlayers, byesSettled, canStartPlayoff, metPairs, pairRound, pairingProblems, placePlayer, playerStats, standings, suggestedRounds, maxRounds } from "../src/lib/swiss/engine.js";
import { DEFAULT_POINTS, DEFAULT_TIEBREAKERS, TIEBREAKERS } from "../src/lib/swiss/engine.js";
import { renamePlayer, playerGames, setPairingDetails, HP_MIN, HP_MAX, addMatch, updateMatch, deleteMatch, setMatchPoints, friendlyMatchesCsv, addTournament, addGroup, canFinish, isFinished, knownPlayers, checkRounds, cleanData, groupStandings, groupTiebreakers, groupColumns, DEFAULT_GROUP_COLUMNS, GROUP_COLUMNS, importJson, matchesCsv, parseNames, standingsCsv, statusOf, emptyData } from "../src/lib/swiss/store.js";

const seeded = (seed = 1) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
let n = 0;
const newId = () => `id${++n}`;
const make = (count) => ({
  id: "t", name: "T", players: Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `P${i}` })),
  roundsTotal: null, allowRematch: false, points: { win: 2, loss: 1, bye: 0.5 }, tiebreakers: ["buchholz", "sonneborn", "headToHead"], rounds: [],
});
/** Plays a tournament: the lower player number always wins. */
function play(t, rounds, random) {
  for (let r = 0; r < rounds; r++) {
    const pairings = pairRound(t, { random, newId });
    pairings.forEach((p) => { if (p.b !== BYE) { p.result = Number(p.a.slice(1)) < Number(p.b.slice(1)) ? "a" : "b"; p.hp = 3; } });
    t = { ...t, rounds: [...t.rounds, { id: `r${r}`, pairings }] };
    assert.deepEqual(pairingProblems(t, r), []);
  }
  return t;
}

test("round counts", () => {
  assert.deepEqual([2, 3, 4, 5, 8, 9, 16, 17].map(suggestedRounds), [1, 2, 2, 3, 3, 4, 4, 5]);
  assert.equal(suggestedRounds(1), 0);
  assert.equal(maxRounds(8), 7);
  assert.equal(maxRounds(7), 7);
  assert.deepEqual(checkRounds("", 8), { rounds: null });
  assert.deepEqual(checkRounds(" 3 ", 8), { rounds: 3 });
  assert.match(checkRounds("8", 8).error, /at most 7/);
  assert.match(checkRounds("x", 8).error, /whole number/);
});

test("nobody meets twice and every player plays, for even and odd fields", () => {
  for (const count of [4, 5, 8, 9, 12, 13, 16]) {
    const t = play(make(count), suggestedRounds(count) + 1 > maxRounds(count) ? suggestedRounds(count) : suggestedRounds(count) + 1, seeded(count));
    const met = metPairs(t.rounds);
    const games = t.rounds.flatMap((r) => r.pairings).filter((p) => p.b !== BYE).length;
    assert.equal(met.size, games, `${count} players: a rematch happened`);
    const byes = t.rounds.flatMap((r) => r.pairings).filter((p) => p.b === BYE).map((p) => p.a);
    assert.equal(new Set(byes).size, byes.length, `${count} players: somebody got two byes`);
  }
});

test("later rounds pair players with similar points", () => {
  const t = play(make(8), 2, seeded(3));
  const stats = playerStats({ ...t, rounds: t.rounds.slice(0, 1) });
  for (const p of t.rounds[1].pairings) assert.equal(stats.get(p.a).points, stats.get(p.b).points);
});

test("all rounds possible: 6 players play 5 rounds", () => {
  const t = play(make(6), 5, seeded(11));
  assert.equal(metPairs(t.rounds).size, 15);
});

test("standings: points, ranks and ties", () => {
  const t = play(make(4), 2, seeded(2));
  const rows = standings(t);
  assert.equal(rows[0].name, "P0");
  assert.equal(rows[0].points, 4); // two wins
  assert.equal(rows.at(-1).points, 2); // two losses
  assert.deepEqual(rows.map((r) => r.rank), [1, 2, 3, 4]);
  const tied = standings({ ...make(2), rounds: [] });
  assert.deepEqual(tied.map((r) => r.rank), [1, 1]);
  assert.ok(tied.every((r) => r.tied));
});

test("tie-breakers: buchholz and head-to-head split equal points", () => {
  // A beats B, B beats C, C beats A, all 1 point; D loses to everyone... A also beats D, B beats D, C beats D.
  const t = make(4);
  const ids = ["p0", "p1", "p2", "p3"];
  const g = (a, b, result, hp = 0) => ({ id: `${a}${b}`, a, b, result, heroA: "", heroB: "", map: "", hp });
  t.rounds = [
    { id: "r1", pairings: [g("p0", "p1", "a", 5), g("p2", "p3", "a")] },
    { id: "r2", pairings: [g("p1", "p2", "a"), g("p0", "p3", "a")] },
    { id: "r3", pairings: [g("p2", "p0", "a"), g("p1", "p3", "a")] },
  ];
  t.tiebreakers = ["headToHead"];
  const rows = standings(t);
  assert.ok(rows.slice(0, 3).every((r) => r.points === 5) && rows[3].name === "P3");
  assert.equal(rows[0].tied, true); // a 3-way cycle: head-to-head cannot split it
  t.tiebreakers = ["wins"];
  assert.equal(standings(t)[0].tied, true); // 2 wins each
  t.tiebreakers = [];
  assert.equal(standings(t)[0].tied, true);
  t.tiebreakers = ["buchholz"];
  assert.equal(standings(t).length, ids.length);
});

test("pairing problems and placing players", () => {
  let t = play(make(4), 1, seeded(4));
  const next = pairRound(t, { newId });
  t = { ...t, rounds: [...t.rounds, { id: "r2", pairings: next }] };
  assert.deepEqual(pairingProblems(t, 1), []);
  const me = next[0].a;
  const old = t.rounds[0].pairings.find((p) => p.a === me || p.b === me);
  const opponent = old.a === me ? old.b : old.a;
  const rematch = placePlayer(next, 0, "b", opponent);
  assert.ok(pairingProblems(t, 1, rematch).some((m) => /already played/.test(m)));
  // swapping keeps everybody seated exactly once and clears the results of the touched boards
  const swapped = placePlayer(next, 0, "a", next[1].a);
  assert.equal(new Set(swapped.flatMap((p) => [p.a, p.b])).size, 4);
  assert.equal(swapped[0].result, null);
  assert.equal(placePlayer(next, 0, "a", next[0].a), next);
});

test("odd field: bye moves by hand and counts as a win", () => {
  let t = make(3);
  const pairings = pairRound(t, { random: seeded(1), newId });
  assert.equal(pairings.filter((p) => p.b === BYE).length, 1);
  assert.equal(pairings.find((p) => p.b === BYE).result, "a");
  const swapped = placePlayer(pairings, 0, "a", BYE);
  assert.ok(swapped.some((p) => p.b === BYE));
  assert.equal(swapped.filter((p) => p.a === BYE).length, 0);
  assert.deepEqual(pairingProblems({ ...t, rounds: [{ id: "r", pairings: swapped }] }, 0), []);
  t = { ...t, rounds: [{ id: "r", pairings }] };
  assert.equal(standings(t).reduce((s, r) => s + r.points, 0), 0); // the bye adds nothing until the table is settled; the other game has no result yet
});

test("an impossible pairing says so", () => {
  const t = play(make(4), 3, seeded(8));
  assert.throws(() => pairRound(t, { newId }), /rematch/);
});

test("store: create, status, import, group standings and csv", () => {
  let data = addGroup(emptyData(), "League");
  const gid = data.groups[0].id;
  assert.throws(() => addTournament(data, gid, { name: "", playerNames: "a\nb", roundsInput: "" }), /name/);
  assert.throws(() => addTournament(data, gid, { name: "x", playerNames: "a", roundsInput: "" }), /2 players/);
  assert.throws(() => addTournament(data, gid, { name: "x", playerNames: "a\nb\nc", roundsInput: "9" }), /at most/);
  assert.deepEqual(parseNames("Ana\nana, Bob ;  Cy  Dee\n\n"), ["Ana", "Bob", "Cy Dee"]);
  let { data: d1, tournament } = addTournament(data, gid, { name: "Spring", playerNames: "Ana\nBob\nCy\nDee", roundsInput: "" });
  assert.equal(statusOf(tournament), "Not started");
  let t = play(tournament, 2, seeded(5));
  assert.equal(statusOf(t), "Ready to finish");
  assert.equal(canFinish(t), true);
  assert.equal(isFinished(t), false);
  t = { ...t, finished: true };
  assert.equal(statusOf(t), "Finished");
  d1 = { ...d1, groups: [{ ...d1.groups[0], tournaments: [t, { ...t, id: "t2", name: "Summer", players: t.players.map((p) => ({ ...p, id: p.id })) }] }] };
  const { rows } = groupStandings(d1.groups[0]);
  assert.equal(rows[0].points, 8);
  assert.equal(rows[0].games, 4);
  assert.equal(rows[0].wins, 4);
  assert.equal(rows[0].losses, 0);
  assert.equal(rows[0].rank, 1);
  assert.ok(rows.every((r, i) => i === 0 || r.rank >= rows[i - 1].rank));
  const back = importJson(emptyData(), JSON.stringify(d1));
  assert.equal(back.groups[0].tournaments.length, 2);
  assert.throws(() => importJson(d1, "nope"), /valid/);
  assert.deepEqual(cleanData({ groups: [{ id: 1 }] }).groups, []);
  const csv = matchesCsv(t);
  assert.match(csv, /^Round,Board,Player A/);
  assert.equal(csv.trim().split("\r\n").length, 1 + 4);
  assert.match(standingsCsv(t), /^Rank,Player,Points/);
});

test("bye players play each other at the end and bye points count only then", () => {
  let t = play(make(5), 3, seeded(21));
  assert.equal(byePlayers(t).length, 3);
  assert.equal(byesSettled(t), false);
  const gamePoints = 6 * 3; // six games, 2 + 1 points each
  assert.equal(standings(t).reduce((s, r) => s + r.points, 0), gamePoints);
  assert.equal(canStartPlayoff(t), true);
  const pairings = pairRound(t, { playoff: true, newId });
  const round = { id: "po", kind: BYE_PLAYOFF, pairings };
  t = { ...t, rounds: [...t.rounds, round] };
  assert.deepEqual(pairingProblems(t, 3), []);
  assert.equal(canStartPlayoff(t), false);
  assert.ok(pairings.every((p) => byePlayers(t).includes(p.a)));
  assert.equal(pairings.filter((p) => p.b === BYE).length, 1); // three bye players: one more bye
  assert.equal(byesSettled(t), false);
  const game = pairings.find((p) => p.b !== BYE);
  game.result = "a";
  assert.equal(byesSettled(t), true);
  // the playoff game (2 + 1) replaces two byes; the odd one out keeps a bye at 0.5
  assert.equal(standings(t).reduce((s, r) => s + r.points, 0), gamePoints + 3 + 0.5);
  const rows = standings(t);
  const odd = rows.find((r) => r.id === pairings.find((p) => p.b === BYE).a);
  assert.equal(odd.byes, 1);
  assert.equal(rows.filter((r) => r.byes > 0).length, 1);
  // a player outside the playoff cannot be placed in it
  const outsider = t.players.find((p) => !byePlayers(t).includes(p.id)).id;
  assert.ok(pairingProblems(t, 3, placePlayer(pairings, 0, "a", outsider)).some((m) => /has no game|two places/.test(m)));
});

test("no bye players means nothing extra; one bye player keeps the bye points", () => {
  const even = play(make(4), 2, seeded(1));
  assert.equal(canStartPlayoff(even), false);
  const three = play(make(3), 1, seeded(2)); // suggested rounds for 3 players is 2
  assert.equal(byesSettled(three), false);
  const two = play({ ...make(3), roundsTotal: 1 }, 1, seeded(2));
  two.rounds[0].pairings.forEach((p) => { p.result = p.result ?? "a"; });
  assert.equal(byePlayers(two).length, 1);
  assert.equal(canStartPlayoff(two), false);
  assert.equal(byesSettled(two), true);
  assert.equal(standings(two).reduce((s, r) => s + r.points, 0), 3 + 0.5);
});

test("allowing rematches lets old tournaments be entered", () => {
  const strict = { ...make(4), roundsTotal: 4 };
  assert.match(checkRounds("4", 4).error, /at most 3/);
  assert.deepEqual(checkRounds("4", 4, true), { rounds: 4 });
  const open = { ...strict, allowRematch: true };
  const t = play(open, 4, seeded(3));
  assert.equal(t.rounds.length, 4);
  // manual edits against other rounds: the same pair twice is a problem only when rematches are not allowed
  const again = { ...t, allowRematch: false };
  assert.ok([0, 1, 2, 3].some((i) => pairingProblems(again, i).some((m) => /already played/.test(m))));
  assert.deepEqual(pairingProblems(t, 0), []);
});

test("editing an earlier round checks the rounds after it too", () => {
  const t = play(make(4), 2, seeded(6));
  const [x, y] = [t.rounds[1].pairings[0].a, t.rounds[1].pairings[0].b]; // they meet in round 2
  const first = t.rounds[0].pairings;
  const board = first.findIndex((p) => p.a === x || p.b === x);
  const seat = first[board].a === x ? "b" : "a";
  const moved = placePlayer(first, board, seat, y); // now they would also meet in round 1
  assert.ok(pairingProblems(t, 0, moved).some((m) => /already played/.test(m)));
});

test("finishing by hand settles the table", () => {
  const t = play(make(5), 3, seeded(21)); // bye playoff not played yet
  const before = standings(t).reduce((s, r) => s + r.points, 0);
  const done = { ...t, finished: true };
  assert.equal(byesSettled(done), true);
  assert.equal(standings(done).reduce((s, r) => s + r.points, 0), before + 3 * 0.5);
  assert.equal(canFinish({ ...t, rounds: [] }), false);
  assert.equal(canFinish({ ...t, rounds: [{ id: "x", pairings: [{ ...t.rounds[0].pairings[0], result: null }] }] }), false);
});

test("players who played before are offered for a new tournament", () => {
  let data = addGroup(addGroup(emptyData(), "A"), "B");
  const [ga, gb] = data.groups.map((g) => g.id);
  const a = addTournament(data, ga, { name: "T1", playerNames: "Ana\nBob\nCy", roundsInput: "" });
  const t = play(a.tournament, 1, seeded(2)); // only round 1 played: one game and one bye
  data = { ...a.data, groups: a.data.groups.map((g) => (g.id === ga ? { ...g, tournaments: [t] } : g)) };
  const unplayed = addTournament(data, gb, { name: "T2", playerNames: "Zed\nYan", roundsInput: "" });
  data = unplayed.data;
  const known = knownPlayers(data, ga);
  assert.equal(known.length, 2); // the bye player has no game, Zed and Yan have not played
  assert.ok(known.every((k) => k.inGroup && k.games === 1 && k.tournaments === 1));
  assert.equal(knownPlayers(data, gb).some((k) => k.inGroup), false);
});

test("OMW%: average win rate of the opponents, at least 33% each", () => {
  const g = (a, b, result) => ({ id: `${a}${b}`, a, b, result, heroA: "", heroB: "", map: "", hp: "" });
  const t = { ...make(4), tiebreakers: ["omw"], rounds: [
    { id: "r1", pairings: [g("p0", "p1", "a"), g("p2", "p3", "a")] },
    { id: "r2", pairings: [g("p0", "p2", "a"), g("p1", "p3", "a")] },
  ] };
  const by = Object.fromEntries(standings(t).map((r) => [r.name, r.values.omw]));
  assert.ok(Math.abs(by.P0 - (0.5 + 0.5) / 2) < 1e-9); // beat P1 (1-1) and P2 (1-1)
  assert.ok(Math.abs(by.P1 - (1 + 1 / 3) / 2) < 1e-9); // opponents P0 (100%) and P3 (0%, counted as 33%)
  assert.equal(standings({ ...make(2), tiebreakers: ["omw"] })[0].values.omw, 0);
});

test("cloud: sign in, save and load through the Firebase REST API", async () => {
  const { createCloud, cloudConfigured } = await import("../src/lib/swiss/cloud.js");
  assert.equal(cloudConfigured({ apiKey: "", projectId: "" }), false);
  const calls = [];
  let doc = null;
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const json = (status, body) => ({ status, ok: status < 400, json: async () => body });
  const fetchFn = async (url, init = {}) => {
    calls.push({ url, init });
    if (url.includes("signInWithPassword")) {
      const { password } = JSON.parse(init.body);
      return password === "pw" ? json(200, { idToken: "id1", refreshToken: "r1", expiresIn: "3600", email: "a@b.c" }) : json(400, { error: { message: "INVALID_LOGIN_CREDENTIALS" } });
    }
    if (url.includes("securetoken")) return json(200, { id_token: "id2", refresh_token: "r2", expires_in: "3600" });
    if (init.method === "PATCH") {
      if (init.headers.Authorization !== "Bearer id1" && init.headers.Authorization !== "Bearer id2") return json(403, {});
      doc = JSON.parse(init.body).fields;
      return json(200, {});
    }
    return doc ? json(200, { fields: doc }) : json(404, {});
  };
  let time = 1000;
  const cfg = { apiKey: "K", projectId: "P" };
  const cloud = createCloud({ config: cfg, fetchFn, storage, now: () => time });
  assert.equal(cloud.enabled, true);
  assert.equal(await cloud.load(), null);
  await assert.rejects(() => cloud.save("{}"), /Sign in/);
  await assert.rejects(() => cloud.signIn("a@b.c", "bad"), /Wrong e-mail or password/);
  assert.equal(await cloud.signIn("a@b.c", "pw"), "a@b.c");
  assert.equal(cloud.signedIn(), true);
  await cloud.save('{"version":1}');
  assert.equal((await cloud.load()).json, '{"version":1}');
  assert.match(calls.at(-2).url, /projects\/P\/databases\/\(default\)\/documents\/swiss\/main\?updateMask/);
  // a new page load keeps the session and refreshes the token once the old one has expired
  time += 4000 * 1000;
  const again = createCloud({ config: cfg, fetchFn, storage, now: () => time });
  assert.equal(again.email(), "a@b.c");
  await again.save('{"version":1,"groups":[]}');
  assert.ok(calls.some((c) => c.url.includes("securetoken")));
  again.signOut();
  assert.equal(again.signedIn(), false);
  assert.equal(mem.size, 0);
});

test("loser HP is kept, cleaned and exported", () => {
  const t = play(make(4), 1, seeded(2));
  const board = { ...t.rounds[0].pairings[0], result: "a", hp: 3, loserHp: 0 };
  const data = { groups: [{ id: "g", name: "G", tournaments: [{ ...t, rounds: [{ ...t.rounds[0], pairings: [board, ...t.rounds[0].pairings.slice(1)] }] }] }] };
  const back = cleanData(JSON.parse(JSON.stringify(data)));
  assert.equal(back.groups[0].tournaments[0].rounds[0].pairings[0].loserHp, 0);
  assert.equal(cleanData({ groups: [{ id: "g", name: "G", tournaments: [{ ...t, rounds: [{ ...t.rounds[0], pairings: [{ ...board, loserHp: "x" }] }] }] }] }).groups[0].tournaments[0].rounds[0].pairings[0].loserHp, 0);
  assert.match(matchesCsv(data.groups[0].tournaments[0]), /Loser HP left/);
});


test("group standings use the same tie-breakers as a tournament, added up over all tournaments", () => {
  const t = play(make(4), 3, seeded(8));
  const g = { id: "g", name: "G", tournaments: [t, { ...t, id: "t2" }] };
  assert.deepEqual(groupTiebreakers(g), DEFAULT_TIEBREAKERS);
  const one = groupStandings({ ...g, tournaments: [t] }).rows;
  const two = groupStandings(g).rows;
  for (const r of one) {
    const double = two.find((x) => x.name === r.name);
    assert.equal(double.games, r.games * 2);
    assert.equal(double.points, r.points * 2);
  }
  for (const key of Object.keys(TIEBREAKERS)) {
    const rows = groupStandings({ ...g, tiebreakers: [key] }).rows;
    assert.equal(rows.length, 4);
    for (const r of rows) assert.equal(typeof r.values[key], "number");
    assert.ok(rows.every((r, i) => i === 0 || rows[i - 1].points >= r.points));
  }
  const buchholz = groupStandings({ ...g, tiebreakers: ["buchholz"] }).rows;
  for (const r of buchholz) assert.ok(r.values.buchholz > 0);
  assert.equal(groupStandings({ ...g, tiebreakers: [] }).rows.length, 4);
  const clean = (list) => cleanData({ groups: [{ id: "x", name: "n", tournaments: [], tiebreakers: list }] }).groups[0].tiebreakers;
  assert.deepEqual(clean(["winPct", "games", "mpw", "buchholz", "headToHead"]), ["wins", "buchholz", "headToHead"]);
  assert.deepEqual(clean(["winPct", "games"]), DEFAULT_TIEBREAKERS);
  assert.deepEqual(clean([]), []);
  assert.deepEqual(clean(undefined), DEFAULT_TIEBREAKERS);
});

test("group columns are shown independently of the tie-breakers; Win % is display only", () => {
  const t = play(make(4), 3, seeded(8));
  const g = { id: "g", name: "G", tournaments: [t], tiebreakers: ["wins"] };
  assert.deepEqual(groupColumns(g), DEFAULT_GROUP_COLUMNS);
  const rows = groupStandings(g).rows;
  for (const r of rows) {
    assert.equal(r.values.winPct, r.games ? r.wins / r.games : 0);
    for (const key of ["omw", "buchholz", "sonneborn", "buchholzCut1", "medianBuchholz", "headToHead", "hp", "wins"]) assert.equal(typeof r.values[key], "number");
  }
  // the order does not depend on the columns, Win % never ranks, points always come first
  assert.ok(rows.every((r, i) => i === 0 || rows[i - 1].points >= r.points));
  assert.deepEqual(groupStandings({ ...g, columns: [] }).rows.map((r) => r.name), rows.map((r) => r.name));
  const clean = (columns) => cleanData({ groups: [{ id: "x", name: "n", tournaments: [], columns }] }).groups[0].columns;
  assert.deepEqual(clean(["buchholz", "points", "bogus", "winPct"]), ["points", "winPct", "buchholz"]);
  assert.deepEqual(clean([]), []);
  assert.deepEqual(clean(undefined), DEFAULT_GROUP_COLUMNS);
  assert.ok(Object.keys(GROUP_COLUMNS).includes("winPct"));
});

test("points can be switched off as the first criterion, and a bye is worth 0 by default", () => {
  assert.equal(DEFAULT_POINTS.bye, 0);
  const t = play(make(4), 3, seeded(8));
  const withPoints = standings({ ...t, tiebreakers: ["wins"] });
  assert.ok(withPoints.every((r, i) => i === 0 || withPoints[i - 1].points >= r.points));
  const without = standings({ ...t, tiebreakers: ["buchholz"], usePoints: false });
  assert.ok(without.every((r, i) => i === 0 || without[i - 1].values.buchholz >= r.values.buchholz));
  assert.equal(standings({ ...t, tiebreakers: [], usePoints: false }).every((r) => r.rank === 1), true);
  const g = { id: "g", name: "G", tournaments: [t], tiebreakers: ["buchholz"], usePoints: false };
  const rows = groupStandings(g).rows;
  assert.ok(rows.every((r, i) => i === 0 || rows[i - 1].values.buchholz >= r.values.buchholz));
  const clean = (usePoints) => cleanData({ groups: [{ id: "x", name: "n", tournaments: [], usePoints }] }).groups[0].usePoints;
  assert.deepEqual([clean(false), clean(true), clean(undefined)], [false, true, true]);
});

test("the bye playoff can be switched off: the table is final after the last round and byes get their points", () => {
  const base = { ...make(5), roundsTotal: 3, points: { win: 2, loss: 1, bye: 0.5 } };
  const t = play(base, 3, seeded(21));
  assert.equal(byePlayers(t).length, 3);
  assert.equal(canStartPlayoff(t), true);
  assert.equal(byesSettled(t), false);
  const off = { ...t, usePlayoff: false };
  assert.equal(canStartPlayoff(off), false);
  assert.equal(byesSettled(off), true);
  assert.equal(byesSettled({ ...off, rounds: off.rounds.slice(0, 2) }), false);
  const stats = playerStats(off);
  for (const s of stats.values()) assert.equal(s.points, s.wins * 2 + s.losses + s.byes * 0.5);
  assert.equal([...stats.values()].reduce((sum, s) => sum + s.byes, 0), 3);
  assert.equal(statusOf(off), "Ready to finish");
  assert.equal(statusOf(t), "Bye playoff");
  assert.equal(cleanData({ groups: [{ id: "g", name: "G", tournaments: [{ ...off }] }] }).groups[0].tournaments[0].usePlayoff, false);
  const data = addGroup(emptyData(), "G");
  assert.equal(addTournament(data, data.groups[0].id, { name: "n", playerNames: "a\nb\nc", roundsInput: "", usePlayoff: false }).tournament.usePlayoff, false);
  assert.equal(addTournament(data, data.groups[0].id, { name: "n", playerNames: "a\nb\nc", roundsInput: "" }).tournament.usePlayoff, true);
});

test("games outside tournaments count in the overall standings", () => {
  let data = addGroup(emptyData(), "G");
  const gid = data.groups[0].id;
  assert.deepEqual(groupStandings(data.groups[0]).rows, []);
  const game = (a, b, result, extra = {}) => ({ date: "2026-12-08", a, b, result, heroA: "h1", heroB: "h2", map: "m1", hp: 5, loserHp: 0, ...extra });
  data = addMatch(data, gid, game("Ana", "Bob", "a"));
  data = addMatch(data, gid, game("Ana", "Cy", "b", { hp: 3, loserHp: 2 }));
  data = addMatch(data, gid, game("bob", "CY", "a"));
  const rows = groupStandings(data.groups[0]).rows;
  const by = Object.fromEntries(rows.map((r) => [r.name, r]));
  assert.deepEqual([by.Ana, by.Bob, by.Cy].map((r) => [r.points, r.wins, r.losses, r.games]), [[3, 1, 1, 2], [3, 1, 1, 2], [3, 1, 1, 2]]);
  assert.equal(by.Ana.values.hp + by.Bob.values.hp + by.Cy.values.hp, 13);
  assert.equal(rows.length, 3);
  // custom points
  data = setMatchPoints(data, gid, { win: 3, loss: 0 });
  assert.deepEqual(groupStandings(data.groups[0]).rows.find((r) => r.name === "Ana").points, 3);
  // validation
  assert.throws(() => addMatch(data, gid, game("Ana", "ana", "a")), /different/);
  assert.throws(() => addMatch(data, gid, game("Ana", "", "a")), /both players/);
  assert.throws(() => addMatch(data, gid, game("Ana", "Bob", null)), /who won/);
  // edit, delete, clean, known players, csv
  const id = data.groups[0].matches[0].id;
  data = updateMatch(data, gid, id, game("Ana", "Bob", "b"));
  assert.equal(data.groups[0].matches[0].result, "b");
  assert.deepEqual(knownPlayers(data, gid).map((k) => k.name), ["Ana", "Bob", "Cy"]);
  assert.equal(cleanData(JSON.parse(JSON.stringify(data))).groups[0].matches.length, 3);
  assert.equal(cleanData({ groups: [{ id: "x", name: "n", tournaments: [], matches: [{ id: "m", a: "A", b: "A", result: "a" }, { id: "n", a: "A", b: "B", result: "a", hp: "x" }] }] }).groups[0].matches.length, 1);
  assert.equal(cleanData({ groups: [{ id: "x", name: "n", tournaments: [] }] }).groups[0].matches.length, 0);
  assert.match(friendlyMatchesCsv(data.groups[0]), /Winner HP left/);
  data = deleteMatch(data, gid, id);
  assert.equal(data.groups[0].matches.length, 2);
});

test("a game outside tournaments adds to tournament points of the same player", () => {
  const t = play(make(4), 2, seeded(5));
  let data = { ...emptyData(), groups: [{ id: "g", name: "G", tournaments: [t] }] };
  data = cleanData(data);
  const before = groupStandings(data.groups[0]).rows.find((r) => r.name === "P0");
  data = addMatch(data, "g", { date: "", a: "P0", b: "P1", result: "a", heroA: "", heroB: "", map: "", hp: "", loserHp: "" });
  const after = groupStandings(data.groups[0]).rows.find((r) => r.name === "P0");
  assert.equal(after.points, before.points + 2);
  assert.equal(after.games, before.games + 1);
  assert.equal(after.wins, before.wins + 1);
});

test("HP of a game goes from -15 to +20", () => {
  let data = addGroup(emptyData(), "G");
  const gid = data.groups[0].id;
  const game = (hp, loserHp) => ({ date: "2026-12-08", a: "Ana", b: "Bob", result: "a", heroA: "", heroB: "", map: "", hp, loserHp });
  data = addMatch(data, gid, game(99, -99));
  assert.deepEqual([data.groups[0].matches[0].hp, data.groups[0].matches[0].loserHp], [HP_MAX, HP_MIN]);
  data = addMatch(data, gid, game(-4, ""));
  assert.equal(data.groups[0].matches[1].hp, -4);
  assert.equal(data.groups[0].matches[1].loserHp, "");
  const by = Object.fromEntries(groupStandings(data.groups[0]).rows.map((r) => [r.name, r]));
  assert.equal(by.Ana.values.hp, 16);
});

test("renaming a player changes every tournament and game of the group", () => {
  let data = addGroup(emptyData(), "G");
  const gid = data.groups[0].id;
  data = addMatch(data, gid, { date: "2026-12-08", a: "Ana", b: "Bob", result: "a", heroA: "", heroB: "", map: "", hp: 3, loserHp: 1 });
  data = addMatch(data, gid, { date: "2026-12-09", a: "Cy", b: "ana", result: "b", heroA: "", heroB: "", map: "", hp: 2, loserHp: 0 });
  data = renamePlayer(data, gid, "ANA", "Anna");
  assert.deepEqual(data.groups[0].matches.map((m) => [m.a, m.b]), [["Anna", "Bob"], ["Cy", "Anna"]]);
  assert.throws(() => renamePlayer(data, gid, "Anna", "bob"), /already has a game/);
  assert.throws(() => renamePlayer(data, gid, "Anna", "  "), /name/);
  // joining with another player of the group
  const joined = renamePlayer(data, gid, "Cy", "Bob");
  assert.equal(groupStandings(joined.groups[0]).rows.find((r) => r.name === "Bob").games, 2);
});

test("a player's games and tournament details", () => {
  let data = addGroup(emptyData(), "G");
  const gid = data.groups[0].id;
  data = addMatch(data, gid, { date: "2026-12-08", a: "Ana", b: "Bob", result: "b", heroA: "h1", heroB: "h2", posA: 2, map: "", hp: 5, loserHp: -2 });
  const games = playerGames(data.groups[0], "ana");
  assert.equal(games.length, 1);
  assert.deepEqual([games[0].opponent, games[0].won, games[0].own, games[0].other], ["Bob", false, { hero: "h1", pos: 2, hp: -2 }, { hero: "h2", pos: 1, hp: 5 }]);
  const t = { id: "t1", name: "Cup", createdAt: "2026-12-01T10:00:00Z", players: [{ id: "x", name: "Ana" }, { id: "y", name: "Dee" }], roundsTotal: 1, allowRematch: false, points: { win: 2, loss: 1, bye: 0 }, tiebreakers: [], usePlayoff: false, rounds: [{ id: "r1", pairings: [{ id: "g1", a: "x", b: "y", result: "a", heroA: "", heroB: "", map: "", hp: 4, loserHp: 1 }] }] };
  data = { ...data, groups: [{ ...data.groups[0], tournaments: [t] }] };
  const all = playerGames(data.groups[0], "Ana");
  assert.equal(all.length, 2);
  assert.equal(all.find((g) => g.kind === "tournament").round, "Round 1");
  data = setPairingDetails(data, gid, "t1", "g1", { heroA: "h9", posA: "1", hp: 30, loserHp: -3 });
  const p = data.groups[0].tournaments[0].rounds[0].pairings[0];
  assert.deepEqual([p.heroA, p.hp, p.loserHp, p.result, p.posA], ["h9", 20, -3, "a", 1]);
  const mine = playerGames(data.groups[0], "Dee").find((g) => g.kind === "tournament");
  assert.deepEqual([mine.own.pos, mine.other.pos], [2, 1]); // Dee is player b: the other position than Ana
});

test("groupGames lists standalone and tournament games, newest first", async () => {
  const s = await import("../src/lib/swiss/store.js");
  let d = s.addGroup(s.emptyData(), "G");
  const gid = d.groups[0].id;
  d = s.addMatch(d, gid, { date: "2026-01-01", a: "Ana", b: "Bo", result: "a", heroA: "", heroB: "", map: "", hp: 1, loserHp: 0 });
  const r = s.addTournament(d, gid, { name: "T", playerNames: ["Ana", "Bo", "Cy", "Di"], roundsInput: "1" });
  const g = r.data.groups[0];
  const games = s.groupGames(g);
  assert.equal(games.filter((x) => x.kind === "match").length, 1);
  assert.ok(Array.isArray(games));
});

test("saved players: add, rename everywhere, delete; known players include them", async () => {
  const s = await import("../src/lib/swiss/store.js");
  let d = s.addGroup(s.emptyData(), "G");
  const gid = d.groups[0].id;
  d = s.addPlayer(d, "  Zed ");
  assert.throws(() => s.addPlayer(d, "zed"), /already/);
  assert.ok(s.knownPlayers(d, gid).some((k) => k.name === "Zed" && k.games === 0));
  d = s.addMatch(d, gid, { date: "2026-01-01", a: "Zed", b: "Bo", result: "a" });
  d = s.renameSavedPlayer(d, d.players[0].id, "Zack");
  assert.equal(d.groups[0].matches[0].a, "Zack");
  assert.equal(s.cleanData(JSON.parse(JSON.stringify(d))).players[0].name, "Zack");
  d = s.deleteSavedPlayer(d, d.players[0].id);
  assert.equal(d.players.length, 0);
  assert.equal(d.groups[0].matches[0].a, "Zack");
});

test("games are listed by when they were entered, not by the game date", async () => {
  const s = await import("../src/lib/swiss/store.js");
  let d = s.addGroup(s.emptyData(), "G");
  const gid = d.groups[0].id;
  d = s.addMatch(d, gid, { date: "2026-12-08", a: "A", b: "B", result: "a" });
  await new Promise((r) => setTimeout(r, 5));
  d = s.addMatch(d, gid, { date: "2026-01-01", a: "C", b: "D", result: "a" });
  const games = s.groupGames(d.groups[0]);
  assert.equal(games[0].m.a, "C");
  assert.equal(s.playerGames(d.groups[0], "C")[0].id, games[0].id);
  const edited = s.updateMatch(d, gid, d.groups[0].matches[0].id, { ...d.groups[0].matches[0], date: "2026-12-09" });
  assert.equal(edited.groups[0].matches[0].createdAt, d.groups[0].matches[0].createdAt);
});

test("one-day tournaments: create, clean, merge", async () => {
  const o = await import("../src/lib/swiss/oneDay.js");
  let data = o.cleanOneDay(null);
  const r = o.addOneDay(data, { name: "Sat", playerNames: ["A", "B", "C", "D"], roundsInput: "" });
  data = r.data;
  assert.equal(data.tournaments.length, 1);
  assert.equal(o.cleanOneDay(JSON.parse(JSON.stringify(data))).tournaments[0].name, "Sat");
  const merged = o.mergeOneDay(data, { tournaments: [] }, true);
  assert.equal(merged.tournaments.length, 1);
  assert.equal(o.deleteOneDay(data, r.tournament.id).tournaments.length, 0);
});

test("one-day tournament export and import", async () => {
  const o = await import("../src/lib/swiss/oneDay.js");
  const r = o.addOneDay(o.cleanOneDay(null), { name: "Sat", playerNames: ["A", "B", "C", "D"], roundsInput: "" });
  const file = o.exportOneDay(r.tournament);
  const back = o.importOneDay(o.cleanOneDay(null), file);
  assert.equal(back.data.tournaments[0].id, r.tournament.id);
  assert.equal(o.importOneDay(back.data, file).data.tournaments.length, 1);
  assert.throws(() => o.importOneDay(back.data, "{}"), /no tournament/);
  assert.throws(() => o.importOneDay(back.data, "x"), /not a valid/);
});

test("syncPlayers puts everybody who played on the saved list once", async () => {
  const s = await import("../src/lib/swiss/store.js");
  let d = s.addGroup(s.emptyData(), "G");
  d = s.addMatch(d, d.groups[0].id, { date: "2026-01-01", a: "Ana", b: "Bo", result: "a" });
  d = s.addPlayer(d, "ana");
  d = s.syncPlayers(d);
  assert.deepEqual(d.players.map((p) => p.name).sort(), ["Bo", "ana"]);
  assert.equal(s.syncPlayers(d).players.length, 2);
});

test("renaming a player changes every group, the saved list and one-day tournaments", async () => {
  const s = await import("../src/lib/swiss/store.js");
  const o = await import("../src/lib/swiss/oneDay.js");
  let d = s.addGroup(s.emptyData(), "G1");
  d = s.addGroup(d, "G2");
  d = s.addMatch(d, d.groups[0].id, { date: "2026-01-01", a: "Mare", b: "Bo", result: "a" });
  d = s.addMatch(d, d.groups[1].id, { date: "2026-01-02", a: "Cy", b: "Mare", result: "b" });
  d = s.addPlayer(d, "Mare");
  d = s.renameEverywhere(d, "Mare", "Marko");
  assert.equal(d.groups[0].matches[0].a, "Marko");
  assert.equal(d.groups[1].matches[0].b, "Marko");
  assert.equal(d.players[0].name, "Marko");
  d = s.renameSavedPlayer(d, d.players[0].id, "Mare2");
  assert.equal(d.groups[1].matches[0].b, "Mare2");
  const r = o.addOneDay(o.cleanOneDay(null), { name: "T", playerNames: ["Mare2", "B", "C", "D"], roundsInput: "" });
  const next = o.renameInOneDay(r.data, "Mare2", "Mare3");
  assert.ok(next.tournaments[0].players.some((p) => p.name === "Mare3"));
  assert.equal(o.renameInOneDay(r.data, "Nobody", "X"), r.data);
});

test("ensurePlayers adds only new names to the saved list", async () => {
  const s = await import("../src/lib/swiss/store.js");
  let d = s.addPlayer(s.emptyData(), "Ana");
  d = s.ensurePlayers(d, ["ana", " Bo ", "Bo", "Cy"]);
  assert.deepEqual(d.players.map((p) => p.name), ["Ana", "Bo", "Cy"]);
  assert.equal(s.ensurePlayers(d, ["Bo"]), d);
});

test("removing a player from the list keeps all games and does not bring the name back by itself", async () => {
  const s = await import("../src/lib/swiss/store.js");
  let d = s.addGroup(s.emptyData(), "G");
  d = s.addMatch(d, d.groups[0].id, { date: "2026-01-01", a: "Ana", b: "Bo", result: "a" });
  d = s.syncPlayers(d);
  assert.equal(d.players.length, 2);
  d = s.deleteSavedPlayer(d, d.players.find((p) => p.name === "Ana").id);
  assert.equal(d.groups[0].matches.length, 1);
  assert.equal(d.groups[0].matches[0].a, "Ana");
  assert.equal(s.syncPlayers(d).players.length, 1);
  assert.equal(s.cleanData(JSON.parse(JSON.stringify(d))).removedPlayers[0], "ana");
  d = s.ensurePlayers(d, ["Ana"]); // plays again
  assert.equal(d.players.length, 2);
  assert.equal(d.removedPlayers.length, 0);
});

test("one tournament can be exported and imported again, also after it was deleted", async () => {
  const s = await import("../src/lib/swiss/store.js");
  let d = s.addGroup(s.emptyData(), "G");
  const gid = d.groups[0].id;
  const r = s.addTournament(d, gid, { name: "Winter", playerNames: ["Ana", "Bo", "Cy", "Di"], roundsInput: "1" });
  d = r.data;
  const file = s.exportTournamentJson(d.groups[0], r.tournament);
  d = s.deleteTournament(d, gid, r.tournament.id);
  assert.equal(d.groups[0].tournaments.length, 0);
  d = s.importJson(d, file);
  assert.equal(d.groups[0].tournaments.length, 1);
  assert.equal(d.groups[0].tournaments[0].name, "Winter");
  d = s.importJson(d, file); // same id: replaced, not doubled
  assert.equal(d.groups[0].tournaments.length, 1);
  const lost = s.importJson(s.emptyData(), file); // the group is gone too: created again
  assert.equal(lost.groups[0].tournaments.length, 1);
});

test("online split: groups, tournaments and players live in separate documents and join back", async () => {
  const s = await import("../src/lib/swiss/store.js");
  const { splitData, joinData, COLLECTIONS } = await import("../src/lib/swiss/splitStore.js");
  let d = s.addGroup(s.emptyData(), "G");
  const gid = d.groups[0].id;
  d = s.addTournament(d, gid, { name: "A", playerNames: ["Ana", "Bo", "Cy", "Di"], roundsInput: "1" }).data;
  d = s.addTournament(d, gid, { name: "B", playerNames: ["Ana", "Bo", "Cy", "Di"], roundsInput: "1" }).data;
  d = s.addPlayer(d, "Zed");
  const docs = splitData(d);
  const by = (c) => docs.filter((x) => x.path.startsWith(`${c}/`));
  assert.equal(by(COLLECTIONS.groups).length, 1);
  assert.equal(by(COLLECTIONS.tournaments).length, 2);
  assert.ok(by(COLLECTIONS.players).length >= 1);
  assert.equal(JSON.parse(by(COLLECTIONS.groups)[0].json).tournaments, undefined); // the group only points to its tournaments
  assert.equal(JSON.parse(by(COLLECTIONS.tournaments)[0].json).groupId, gid);
  const list = (c) => by(c).map((x) => ({ id: x.path.split("/")[1], json: x.json }));
  const back = joinData({ groups: list(COLLECTIONS.groups), tournaments: list(COLLECTIONS.tournaments).reverse(), players: list(COLLECTIONS.players), meta: list(COLLECTIONS.meta) });
  assert.deepEqual(s.cleanData(back), s.cleanData(d)); // same data, same tournament order
});

test("importing one tournament updates the overall standings of its group", async () => {
  const s = await import("../src/lib/swiss/store.js");
  let d = s.addGroup(s.emptyData(), "G");
  const gid = d.groups[0].id;
  const r = s.addTournament(d, gid, { name: "Winter", playerNames: ["Ana", "Bo", "Cy", "Di"], roundsInput: "1" });
  const ids = r.tournament.players.map((p) => p.id);
  const played = s.updateTournament(r.data, gid, r.tournament.id, (t) => ({ ...t, rounds: [{ id: "r1", pairings: [{ id: "p1", a: ids[0], b: ids[1], result: "a" }, { id: "p2", a: ids[2], b: ids[3], result: "b" }] }] }));
  r.data = played;
  const file = s.exportTournamentJson(played.groups[0], played.groups[0].tournaments[0]);
  const empty = s.importJson(s.emptyData(), file);
  const names = (g) => s.groupStandings(g).rows.map((x) => x.name).sort();
  assert.equal(names(s.deleteTournament(empty, gid, r.tournament.id).groups[0]).length, 0);
  assert.deepEqual(names(empty.groups[0]), names(r.data.groups[0]));
  assert.ok(names(empty.groups[0]).length >= 4);
});

test("online split: saveAll writes only changed documents, deletes removed ones, loadAll joins them", async () => {
  const s = await import("../src/lib/swiss/store.js");
  const { createCloud } = await import("../src/lib/swiss/cloud.js");
  const db = new Map(), calls = [];
  const fetchFn = async (url, opts = {}) => {
    if (url.includes("signInWithPassword")) return { ok: true, status: 200, json: async () => ({ idToken: "t", expiresIn: "3600", refreshToken: "r", email: "a@b.c" }) };
    const path = decodeURIComponent(url.split("/documents/")[1].split("?")[0]);
    const method = opts.method ?? "GET";
    calls.push(`${method} ${path}`);
    if (method === "PATCH") { db.set(path, JSON.parse(opts.body).fields); return { ok: true, status: 200, json: async () => ({}) }; }
    if (method === "DELETE") { db.delete(path); return { ok: true, status: 200, json: async () => ({}) }; }
    if (!path.includes("/")) return { ok: true, status: 200, json: async () => ({ documents: [...db].filter(([k]) => k.startsWith(`${path}/`)).map(([k, fields]) => ({ name: `x/${k}`, fields })) }) };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const store = new Map();
  const cloud = createCloud({ config: { apiKey: "k", projectId: "p" }, fetchFn, storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } });
  await cloud.signIn("a@b.c", "x");
  let d = s.addGroup(s.emptyData(), "G");
  const gid = d.groups[0].id;
  const r = s.addTournament(d, gid, { name: "A", playerNames: ["Ana", "Bo", "Cy", "Di"], roundsInput: "1" });
  d = r.data;
  await cloud.saveAll(d);
  assert.ok([...db.keys()].some((k) => k.startsWith("swissTournaments/")));
  const before = calls.filter((c) => c.startsWith("PATCH")).length;
  await cloud.saveAll(d); // nothing changed: nothing written
  assert.equal(calls.filter((c) => c.startsWith("PATCH")).length, before);
  const loaded = await cloud.loadAll();
  assert.equal(s.cleanData(JSON.parse(loaded.json)).groups[0].tournaments.length, 1);
  d = s.deleteTournament(d, gid, r.tournament.id);
  await cloud.saveAll(d);
  assert.ok(![...db.keys()].some((k) => k.startsWith("swissTournaments/")));
});

test("the players list can be exported and imported again", async () => {
  const s = await import("../src/lib/swiss/store.js");
  let d = s.addPlayer(s.addPlayer(s.emptyData(), "Ana"), "Bo");
  const file = s.exportPlayersJson(d);
  const fresh = s.addPlayer(s.emptyData(), "ana"); // same name in other case is not doubled
  const merged = s.importJson(fresh, file);
  assert.deepEqual(merged.players.map((p) => p.name).sort(), ["Bo", "ana"]);
  d = s.deleteSavedPlayer(d, d.players[0].id);
  assert.throws(() => s.importJson(s.emptyData(), JSON.stringify({ kind: "swiss-players", players: [] })));
});

test("awards: no-show bonus and tournament results, without touching the overall standings", async () => {
  const s = await import("../src/lib/swiss/store.js");
  const { bonusOverview, withBonusRanking, recordOverview } = await import("../src/lib/swiss/awards.js");
  const names = ["Ana", "Bo", "Cy", "Di"];
  let d = s.addGroup(s.emptyData(), "G");
  const gid = d.groups[0].id;
  const t1 = s.addTournament(d, gid, { name: "T1", playerNames: names, roundsInput: "1" });
  const t2 = s.addTournament(t1.data, gid, { name: "T2", playerNames: ["Ana", "Bo", "Cy"], roundsInput: "1" }); // Di misses T2
  d = t2.data;
  const win = (t, a, b, n) => Array.from({ length: n }, (_, i) => ({ id: `${t.id}-${a}-${b}-${i}`, a: t.players.find((p) => p.name === a).id, b: t.players.find((p) => p.name === b).id, result: "a" }));
  // Di (missed T2) wins 4 games in T1; Ana (missed nothing) wins 4 too
  d = s.updateTournament(d, gid, t1.tournament.id, (t) => ({ ...t, rounds: [{ id: "r1", pairings: win(t, "Di", "Bo", 4) }, { id: "r2", pairings: win(t, "Ana", "Cy", 4) }] }));
  d = s.updateTournament(d, gid, t2.tournament.id, (t) => ({ ...t, rounds: [{ id: "r1", pairings: win(t, "Ana", "Bo", 1) }] }));
  const group = d.groups[0];
  const before = JSON.stringify(s.groupStandings(group));
  const o = bonusOverview(group);
  const by = Object.fromEntries(o.rows.map((r) => [r.name, r]));
  assert.equal(by.Di.missed, 1);
  assert.equal(by.Di.bonus, 1); // 4 wins, missed a tournament
  assert.equal(by.Ana.missed, 0);
  assert.equal(by.Ana.bonus, 0); // 5 wins but never missed
  assert.equal(by.Di.total, by.Di.points + 1);
  assert.equal(withBonusRanking(o.rows).find((r) => r.name === "Di").total, by.Di.total);
  assert.equal(JSON.stringify(s.groupStandings(group)), before); // nothing in the overall standings changed
  const rec = Object.fromEntries(recordOverview(group).map((r) => [r.name, r]));
  assert.equal(rec.Di.counts["4-0"] + rec.Di.other, 1);
  assert.ok(rec.Ana.tournaments === 2);
});

test("awards: games outside tournaments count as one tournament per date", async () => {
  const s = await import("../src/lib/swiss/store.js");
  const { bonusOverview, recordOverview, gameDays } = await import("../src/lib/swiss/awards.js");
  let d = s.addGroup(s.emptyData(), "G");
  const gid = d.groups[0].id;
  const g = (date, a, b, hp = 5) => ({ date, a, b, result: "a", hp, loserHp: 0 });
  // day 1: Ana beats Bo and Cy (2-0), Bo beats Cy; day 2: only Ana and Bo play; day 3 (casual): Cy plays
  for (const m of [g("2026-01-10", "Ana", "Bo"), g("2026-01-10", "Ana", "Cy"), g("2026-01-10", "Bo", "Cy"), g("2026-01-17", "Ana", "Bo"), g("2026-01-17", "Ana", "Bo"), g("2026-01-24", "Cy", "Di")]) d = s.addMatch(d, gid, m);
  let group = d.groups[0];
  assert.deepEqual(gameDays(group).map((x) => x.date), ["2026-01-10", "2026-01-17", "2026-01-24"]);
  let by = Object.fromEntries(bonusOverview(group).rows.map((r) => [r.name, r]));
  assert.equal(by.Cy.missed, 1); // not there on 17 January
  assert.equal(by.Ana.missed, 1); // not there on 24 January
  d = s.setSkipDates(d, gid, ["2026-01-24"]); // that day was not a tournament
  group = d.groups[0];
  by = Object.fromEntries(bonusOverview(group).rows.map((r) => [r.name, r]));
  assert.equal(by.Ana.missed, 0);
  assert.equal(by.Cy.missed, 1);
  const rec = Object.fromEntries(recordOverview(group).map((r) => [r.name, r]));
  assert.equal(rec.Ana.counts["2-0"] ?? 0, 0); // only 4-game results have their own column
  assert.equal(rec.Ana.other, 2);
});

test("group export/import: adds only what is missing and never overwrites", async () => {
  const s = await import("../src/lib/swiss/store.js");
  let d = s.addGroup(s.emptyData(), "G");
  const gid = d.groups[0].id;
  d = s.addTournament(d, gid, { name: "Winter", playerNames: ["Ana", "Bo", "Cy", "Di"], roundsInput: "1" }).data;
  const file = s.exportGroupJson(d.groups[0]);
  // the same group again: nothing is added, nothing is doubled
  const same = s.importIntoGroup(d, gid, file);
  assert.equal(same.addedTournaments, 0);
  assert.equal(same.data.groups[0].tournaments.length, 1);
  // a tournament deleted meanwhile comes back, a renamed one stays as it is
  const gone = s.deleteTournament(d, gid, d.groups[0].tournaments[0].id);
  assert.equal(s.importIntoGroup(gone, gid, file).addedTournaments, 1);
  const renamed = s.updateTournament(d, gid, d.groups[0].tournaments[0].id, (t) => ({ ...t, name: "Changed" }));
  assert.equal(s.importIntoGroup(renamed, gid, file).data.groups[0].tournaments[0].name, "Changed");
  // other groups are untouched, wrong files are refused
  const two = s.addGroup(d, "H");
  assert.equal(s.importIntoGroup(two, gid, file).data.groups[1].tournaments.length, 0);
  assert.throws(() => s.importIntoGroup(d, gid, JSON.stringify({ groups: [] })), /not a group file/);
  assert.throws(() => s.importIntoGroup(d, gid, "nope"), /not a valid/);
});

test("a tournament gets the date it was played, today when none is given", async () => {
  const s = await import("../src/lib/swiss/store.js");
  const g = s.addGroup(s.emptyData(), "G");
  const mk = (extra) => s.addTournament(g, g.groups[0].id, { name: "T", playerNames: ["Ana", "Bo"], roundsInput: "1", ...extra }).tournament;
  assert.equal(mk({ date: "2026-10-03" }).createdAt.slice(0, 10), "2026-10-03");
  assert.equal(new Date(mk({ date: "2026-10-03" }).createdAt).toLocaleDateString("sv-SE"), "2026-10-03");
  assert.equal(mk({ date: "garbage" }).createdAt.slice(0, 10), new Date().toISOString().slice(0, 10));
});

test("changing the winner of a tournament game from the player's list updates that round", async () => {
  const s = await import("../src/lib/swiss/store.js");
  let d = s.addGroup(s.emptyData(), "G");
  const gid = d.groups[0].id;
  const made = s.addTournament(d, gid, { name: "T", playerNames: ["Ana", "Bo"], roundsInput: "1" });
  d = made.data;
  const tid0 = d.groups[0].tournaments[0].id;
  d = s.updateTournament(d, gid, tid0, (t) => ({ ...t, rounds: [{ id: "r1", pairings: [{ id: "p1", a: "Ana", b: "Bo", result: "" }] }] }));
  const t0 = d.groups[0].tournaments[0];
  const pid = "p1";
  const set = (data, patch) => s.updateTournament(data, gid, t0.id, (t) => ({ ...t, rounds: t.rounds.map((r) => ({ ...r, pairings: r.pairings.map((p) => (p.id === pid ? { ...p, ...patch } : p)) })) }));
  d = set(d, { result: "a", hp: 3, loserHp: 0 });
  const p = () => d.groups[0].tournaments[0].rounds[0].pairings[0];
  d = s.setPairingDetails(d, gid, t0.id, pid, { result: "b", hp: 3, loserHp: 0 });
  assert.equal(p().result, "b");
  assert.equal(p().hp, 3);
  // an undecided game is never given a winner this way
  d = set(d, { result: "" });
  d = s.setPairingDetails(d, gid, t0.id, pid, { result: "a" });
  assert.notEqual(p().result, "a");
});

test("awards: a confirmed bonus is added to the overall standings and can be undone", async () => {
  const s = await import("../src/lib/swiss/store.js");
  const { bonusOverview, BONUS_LABEL } = await import("../src/lib/swiss/awards.js");
  let d = s.addGroup(s.emptyData(), "G");
  const gid = d.groups[0].id;
  const g = (id, date, a, b) => ({ id, date, a, b, result: "a", heroA: "", heroB: "", posA: "", map: "", hp: "", loserHp: "" });
  const games = [];
  ["2026-01-01", "2026-01-02"].forEach((date, k) => { for (let i = 0; i < 4; i++) games.push(g(`${k}-${i}`, date, "Di", "Bo")); });
  d = { ...d, groups: [{ ...d.groups[0], matches: games.map((m) => s.cleanData({ groups: [{ id: "x", name: "x", matches: [m] }] }).groups[0].matches[0]) }] };
  d = s.cleanData(JSON.parse(JSON.stringify(d)));
  let group = d.groups[0];
  const rows = (gr) => Object.fromEntries(bonusOverview(gr).rows.map((r) => [r.name, r]));
  assert.equal(rows(group).Di.bonus, 0); // played both days: missed nothing
  const withGap = { ...group, matches: [...group.matches, { ...group.matches[0], id: "late", date: "2026-01-03", a: "Bo", b: "Cy" }] }; // Di misses day 3
  const before = s.groupStandings(withGap).rows.find((r) => r.name === "Di").points;
  assert.equal(rows(withGap).Di.pending, 2); // 8 wins, 1 point per 4
  const next = s.addAdjustment({ ...d, groups: [withGap] }, gid, { label: BONUS_LABEL, entries: [{ name: "Di", points: 2 }] });
  const after = next.groups[0];
  assert.equal(s.groupStandings(after).rows.find((r) => r.name === "Di").points, before + 2); // the overall standings changed
  assert.equal(rows(after).Di.pending, 0); // nothing left to add
  assert.equal(rows(after).Di.points, before + 2);
  const again = s.cleanData(JSON.parse(JSON.stringify(next)));
  assert.equal(again.groups[0].adjustments.length, 1); // survives saving
  const undone = s.undoAdjustment(next, gid, after.adjustments[0].id).groups[0];
  assert.equal(s.groupStandings(undone).rows.find((r) => r.name === "Di").points, before);
  assert.equal(rows(undone).Di.pending, 2);
  const renamed = s.renamePlayer(next, gid, "Di", "Dino").groups[0];
  assert.equal(s.groupStandings(renamed).rows.find((r) => r.name === "Dino").points, before + 2);
});

test("communities: old data moves into one community, each community has its own groups and players", async () => {
  const s = await import("../src/lib/swiss/store.js");
  const { splitData, joinData, COLLECTIONS } = await import("../src/lib/swiss/splitStore.js");
  // data saved before communities existed
  const legacy = s.cleanData({ groups: [{ id: "g1", name: "BG", matches: [] }], players: [{ id: "p1", name: "Ana" }] });
  assert.equal(legacy.communities.length, 1);
  assert.equal(legacy.groups[0].communityId, legacy.communities[0].id);
  assert.equal(legacy.players[0].communityId, legacy.communities[0].id);
  assert.equal(s.cleanData(legacy).communities.length, 1); // stays as it is
  // a second community
  let d = s.addCommunity(legacy, "Other").data;
  assert.throws(() => s.addCommunity(d, " other "), /already/);
  const other = d.communities[1].id;
  d = s.addGroup(d, "NS", other);
  const view = s.communityView(d, other);
  assert.deepEqual(view.groups.map((g) => g.name), ["NS"]);
  assert.equal(view.players.length, 0); // Ana belongs to the first community
  // a change made on the view goes back into that community only
  d = s.applyCommunity(d, other, s.addPlayer(view, "Ana"));
  assert.equal(s.communityView(d, other).players.length, 1);
  assert.equal(s.communityView(d, legacy.communities[0].id).players.length, 1);
  d = s.cleanData(JSON.parse(JSON.stringify(d)));
  assert.equal(d.players.length, 2); // the same name may live in two communities
  // online documents: split and join keep everything
  const docs = splitData(d);
  const list = (c) => docs.filter((x) => x.path.startsWith(`${c}/`)).map((x) => ({ id: x.path.split("/")[1], json: x.json }));
  const back = joinData({ groups: list(COLLECTIONS.groups), tournaments: list(COLLECTIONS.tournaments), players: list(COLLECTIONS.players), meta: list(COLLECTIONS.meta), communities: list(COLLECTIONS.communities) });
  assert.equal(s.cleanData(back).communities.length, 2);
  assert.equal(s.cleanData(back).groups.find((g) => g.name === "NS").communityId, other);
  // deleting a community takes its groups and players with it
  const gone = s.deleteCommunity(d, other);
  assert.equal(gone.communities.length, 1); assert.deepEqual(gone.groups.map((g) => g.name), ["BG"]); assert.equal(gone.players.length, 1);
  assert.equal(s.renameCommunity(d, other, "Renamed").communities[1].name, "Renamed");
});

test("communities: settings (name, creation date, least tournaments)", async () => {
  const s = await import("../src/lib/swiss/store.js");
  let d = s.addCommunity(s.emptyData(), "One").data;
  d = s.addCommunity(d, "Two").data;
  const id = d.communities[0].id;
  assert.equal(d.communities[0].minTournaments, 0);
  assert.ok(d.communities[0].createdAt);
  d = s.updateCommunity(d, id, { name: "Uno", createdAt: "2026-03-05", minTournaments: "8" });
  assert.equal(d.communities[0].name, "Uno");
  assert.equal(d.communities[0].createdAt.slice(0, 10), "2026-03-05");
  assert.equal(d.communities[0].minTournaments, 8);
  assert.throws(() => s.updateCommunity(d, id, { name: "two" }), /already/);
  assert.equal(s.updateCommunity(d, id, { minTournaments: -4 }).communities[0].minTournaments, 0);
  assert.equal(s.cleanData(JSON.parse(JSON.stringify(d))).communities[0].minTournaments, 8); // survives saving
});

test("community export / import round trip", async () => {
  const s = await import("../src/lib/swiss/store.js");
  const f = await import("../src/lib/swiss/communityFile.js");
  const k = await import("../src/lib/swiss/knockout.js");
  const po = await import("../src/lib/swiss/playoffStore.js");
  let d = s.addCommunity(s.emptyData(), "Srbija").data;
  const cid = d.communities[0].id;
  d = s.addGroup(d, "BG", cid); d = s.addGroup(d, "NS", cid);
  d = s.updateCommunity(d, cid, { minTournaments: 5 });
  const ev = k.createEvent({ name: "Final four", groups: d.groups.map((g) => ({ id: g.id, name: g.name })), tables: Object.fromEntries(d.groups.map((g) => [g.id, ["a", "b", "c", "d"]])), communityId: cid });
  let play = po.addEventTo(po.emptyPlayoff(), ev);
  const text = f.exportCommunity(d, cid, play);
  // into an empty app
  let read = f.readCommunity(s.emptyData(), text);
  assert.equal(read.replaces, false); assert.equal(read.groups.length, 2); assert.equal(read.community.minTournaments, 5); assert.equal(read.events.length, 1);
  let out = f.applyCommunityFile(s.emptyData(), po.emptyPlayoff(), read);
  assert.equal(out.data.communities.length, 1); assert.equal(out.data.groups.length, 2); assert.equal(out.playoff.events.length, 1);
  // over the same community: replaced, not doubled
  read = f.readCommunity(d, text);
  assert.equal(read.replaces, true);
  out = f.applyCommunityFile(d, play, read);
  assert.equal(out.data.communities.length, 1); assert.equal(out.data.groups.length, 2); assert.equal(out.playoff.events.length, 1);
  assert.throws(() => f.readCommunity(d, "{}"), /not a community file/);
  assert.throws(() => f.readCommunity(d, "nope"), /not a valid/);
});

test("all tournaments of a group as one file: added when missing, never overwritten, wrong files refused", async () => {
  const s = await import("../src/lib/swiss/store.js");
  let d = s.addGroup(s.emptyData(), "G");
  const gid = d.groups[0].id;
  d = s.addTournament(d, gid, { name: "One", playerNames: ["Ana", "Bo", "Cy", "Di"], roundsInput: "1", date: "2026-03-01" }).data;
  d = s.addTournament(d, gid, { name: "Two", playerNames: ["Ana", "Bo", "Cy", "Di"], roundsInput: "1", date: "2026-02-01" }).data;
  const file = s.exportTournamentsJson(d.groups[0]);
  assert.equal(JSON.parse(file).kind, "swiss-group-tournaments");
  assert.equal(s.importIntoGroup(d, gid, file).addedTournaments, 0);
  const empty = s.addGroup(s.emptyData(), "H");
  const r = s.importIntoGroup(empty, empty.groups[0].id, file);
  assert.equal(r.addedTournaments, 2); assert.equal(r.addedMatches, 0);
  const gone = s.deleteTournament(d, gid, d.groups[0].tournaments[0].id);
  assert.equal(s.importIntoGroup(gone, gid, file).addedTournaments, 1);
  assert.throws(() => s.importIntoGroup(d, gid, JSON.stringify({ kind: "swiss-group-tournaments", group: { id: gid, name: "G" }, tournaments: [] })), /no tournaments/);
});

test("community file imported INTO a community keeps its name, date and id", async () => {
  const s = await import("../src/lib/swiss/store.js");
  const f = await import("../src/lib/swiss/communityFile.js");
  let d = s.addCommunity(s.emptyData(), "Source").data;
  const src = d.communities[0];
  d = s.addGroup(d, "G", src.id);
  d = s.addTournament(d, d.groups[0].id, { name: "T", playerNames: ["Ana", "Bo", "Cy", "Di"], roundsInput: "1" }).data;
  const text = f.exportCommunity(d, src.id, { events: [] });
  const fresh = s.addCommunity(s.emptyData(), "Target").data;
  const target = fresh.communities[0];
  const read = f.readCommunityInto(fresh, target, text);
  assert.equal(read.community.id, target.id); assert.equal(read.community.name, "Target");
  assert.equal(read.groups.length, 1); assert.ok(read.groups.every((g) => g.communityId === target.id));
  const out = f.applyCommunityFile(fresh, { events: [] }, read).data;
  assert.equal(out.communities.length, 1); assert.equal(out.groups.filter((g) => g.communityId === target.id).length, 1);
  assert.throws(() => f.readCommunityInto(fresh, target, "{}"), /not a community file/);
});
