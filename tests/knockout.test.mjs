import test from "node:test";
import assert from "node:assert/strict";
import * as K from "../src/lib/swiss/knockout.js";

const g = (...r) => r.map((result) => ({ result }));
const names = (p, n = 10) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);
const groups = [{ id: "A", name: "BG" }, { id: "B", name: "NS" }];
const mk = (settings, n = 10) => K.createEvent({ name: "T", groups, tables: { A: names("a", n), B: names("b", n) }, settings });
const sweep = (s, m, who = "a") => K.setGames(s, m.id, g(...Array(m.win).fill(who))).stage;
const finish = (s, who = "a") => { let cur = s; for (let i = 0; i < 80 && !K.isComplete(cur); i++) { const m = K.matchesOf(cur).find((x) => x.ready && !x.winner); cur = sweep(cur, m, who); } return cur; };
const byTag = (s, group, tag) => K.matchesOf(s).find((m) => m.group === group && m.tag === tag);

test("a series is first to N and ignores games after the decision", () => {
  assert.deepEqual(K.seriesScore(g("a", "b", "a")), { a: 2, b: 1, winner: null, over: false });
  assert.equal(K.seriesScore(g("a", "b", "b"), 2).winner, "b");
  assert.equal(K.cleanGames(g("a", "a", "a", "b", "b")).length, 3);
  assert.equal(K.cleanGames(g("a", "b", "a", "b"), 2).length, 3);
  assert.equal(K.cleanGames([{ result: "x" }, { result: "a", hp: "7", posA: 2, map: " Soho " }])[0].map, "Soho");
});

test("settings are cleaned and the play-in starts before the quota ends", () => {
  const s = K.cleanSettings({ bracketSize: 12, layout: "custom", playInWin: 9 });
  assert.equal(s.bracketSize, 16); assert.equal(s.layout, "cross"); assert.equal(s.playInWin, 5);
  assert.equal(K.playInFrom(K.cleanSettings({ bracketSize: 16 })), 7);
  assert.equal(K.playInFrom(K.cleanSettings({ bracketSize: 8 })), 3);
});

test("play-in: first vs second and third vs fourth of the four places, the loser meets the winner of the other", () => {
  const e = mk();
  const pin = K.createPlayIn(e);
  assert.ok(K.matchesOf(pin).every((m) => m.win === 2));
  assert.deepEqual(K.matchesOf(pin).filter((m) => m.group === 0).map((m) => m.playerA?.name ?? null), ["a7", "a9", null]);
  let s = sweep(pin, byTag(pin, 0, "top"), "b"); // a8 beats a7
  s = sweep(s, byTag(s, 0, "low"), "a"); // a9 beats a10
  const d = byTag(s, 0, "decider");
  assert.deepEqual([d.playerA.name, d.playerB.name], ["a7", "a9"]); // the loser of the top match vs the winner of the low match
  s = sweep(s, byTag(s, 0, "decider"), "b");
  const places = K.playInPlaces(s);
  assert.equal(places[0][7].name, "a8"); assert.equal(places[0][8].name, "a9");
});

test("play-in match can be 2-0 or 2-1 and never longer", () => {
  const pin = K.createPlayIn(mk());
  const m = K.matchesOf(pin)[0];
  assert.equal(K.setGames(pin, m.id, g("a", "b", "a")).stage.rounds[0].matches[0].games.length, 3);
  assert.equal(K.setGames(pin, m.id, g("a", "a", "b")).stage.rounds[0].matches[0].games.length, 2);
});

test("the play-off needs the finished play-in, then builds the 16 player bracket of the printed picture", () => {
  const e = mk();
  assert.throws(() => K.createPlayOff(e), /Finish the play-in/);
  const withIn = K.startPlayIn(e);
  assert.throws(() => K.startPlayOff(withIn), /Finish the play-in/);
  const done = { ...withIn, playin: finish(withIn.playin) };
  const next = K.startPlayOff(done);
  const first = K.resolve(next.playoff)[0].matches.map((m) => `${m.playerA.name}-${m.playerB.name}`);
  // left half: g0#1-g1#8, g1#4-g0#5, g0#3-g1#6, g1#2-g0#7 ; right half: g1#1-g0#8, g0#4-g1#5, g1#3-g0#6, g0#2-g1#7 (play-in sweeps by the top player: 7 and 8 keep their seed)
  assert.deepEqual(first, ["a1-b8", "b4-a5", "a3-b6", "b2-a7", "b1-a8", "a4-b5", "b3-a6", "a2-b7"]);
  assert.deepEqual(K.resolve(next.playoff).map((r) => r.matches.length), [8, 4, 2, 2]);
  const all = K.resolve(next.playoff).flatMap((r) => r.matches);
  assert.ok(all.every((m) => m.win === 3));
  const fin = finish(next.playoff);
  assert.equal(K.champion(fin).name, K.matchesOf(fin).find((m) => m.tag === "final").winner.name);
  const third = K.matchesOf(fin).find((m) => m.tag === "third");
  const semis = K.resolve(fin).at(-2).matches;
  assert.deepEqual([third.playerA.name, third.playerB.name], semis.map((m) => m.loser.name)); // the losers of the semifinals
  assert.equal(K.thirdPlace(fin).name, third.winner.name);
});

test("the final may need another win count", () => {
  const e = K.updateSettings(mk(), { finalWin: 4 }).event;
  const s = K.startPlayIn(e);
  const ready = K.startPlayOff({ ...s, playin: finish(s.playin) });
  const rounds = K.resolve(ready.playoff);
  assert.equal(rounds.at(-1).matches[0].win, 4);
  assert.equal(rounds[0].matches[0].win, 3);
});

test("layout sides: the left half is one group, the right half the other, the final is group against group", () => {
  const e = K.updateSettings(mk(undefined), { layout: "sides", playIn: false }).event;
  const ev = K.startPlayOff(e);
  const r = K.resolve(ev.playoff);
  const left = r[0].matches.slice(0, 4), right = r[0].matches.slice(4);
  assert.ok(left.every((m) => m.playerA.group === 0 && m.playerB.group === 0));
  assert.ok(right.every((m) => m.playerA.group === 1 && m.playerB.group === 1));
  assert.deepEqual(left.map((m) => `${m.playerA.place}-${m.playerB.place}`), ["1-8", "4-5", "3-6", "2-7"]);
  const fin = finish(ev.playoff).rounds.at(-1).matches[0];
  const done = K.resolve(finish(ev.playoff)).at(-1).matches[0];
  assert.notEqual(done.playerA.group, done.playerB.group);
  assert.ok(fin);
});

test("bracket size 8 and 4 work, with the play-in starting at the right place", () => {
  const e8 = K.updateSettings(mk(), { bracketSize: 8 }).event;
  assert.equal(K.playInFrom(e8.settings), 3);
  const s8 = K.startPlayIn(e8);
  assert.deepEqual(s8.playin.entries.slice(0, 4).map((x) => x.name), ["a3", "a4", "a5", "a6"]);
  const p8 = K.startPlayOff({ ...s8, playin: finish(s8.playin) });
  assert.deepEqual(K.resolve(p8.playoff).map((r) => r.matches.length), [4, 2, 2]);
  const e4 = K.updateSettings(mk(), { bracketSize: 4, playIn: false }).event;
  assert.deepEqual(K.resolve(K.startPlayOff(e4).playoff).map((r) => r.matches.length), [2, 2]);
});

test("a hand made layout decides the first round pairs; a wrong one falls back", () => {
  const custom = [[{ g: 0, seed: 1 }, { g: 0, seed: 2 }], [{ g: 1, seed: 1 }, { g: 1, seed: 2 }]];
  const e = K.updateSettings(mk(), { bracketSize: 4, playIn: false, layout: "custom", custom }).event;
  const first = K.resolve(K.startPlayOff(e).playoff)[0].matches.map((m) => `${m.playerA.name}-${m.playerB.name}`);
  assert.deepEqual(first, ["a1-a2", "b1-b2"]);
  assert.equal(K.cleanSettings({ bracketSize: 4, layout: "custom", custom: [[{ g: 0, seed: 1 }, { g: 0, seed: 1 }], []] }).layout, "cross");
});

test("changing an earlier result clears later games when the players change", () => {
  const e = mk({ playIn: false, bracketSize: 4 });
  let s = K.startPlayOff(e).playoff;
  s = sweep(s, K.matchesOf(s)[0], "a");
  s = sweep(s, K.matchesOf(s)[1], "a");
  s = sweep(s, K.matchesOf(s)[2], "a");
  assert.ok(!K.isComplete(s)); // the match for the 3rd place is still open
  s = sweep(s, K.matchesOf(s)[3], "a");
  assert.ok(K.isComplete(s));
  const flipped = K.setGames(s, K.matchesOf(s)[0].id, g("b", "b", "b"));
  assert.equal(flipped.cleared, 2); // the final and the 3rd place match
  assert.equal(K.matchesOf(flipped.stage)[2].games.length, 0);
});

test("hero rule: a hero that won a game can not be used again, a hero that lost can", () => {
  const s = K.startPlayOff(mk({ playIn: false, bracketSize: 4 })).playoff;
  const m = K.matchesOf(s)[0];
  let cur = K.setHeroes(s, m.id, "a", ["ingen", "raptors", "bat", "extra"]).stage;
  assert.deepEqual(K.matchesOf(cur)[0].heroes.a, ["ingen", "raptors", "bat"]);
  cur = K.setHeroes(cur, m.id, "b", ["yen", "tesla"]).stage;
  cur = K.setGames(cur, m.id, [{ result: "a", heroA: "ingen", heroB: "tesla" }]).stage;
  const mm = K.matchesOf(cur)[0];
  assert.deepEqual(K.heroChoices(mm, "a").list, ["raptors", "bat"]);
  assert.deepEqual(K.heroChoices(mm, "b").list, ["yen", "tesla"]);
  assert.deepEqual(K.heroChoices({ games: [], heroes: { a: [], b: [] } }, "a"), { locked: [], list: null });
  cur = K.setGames(cur, m.id, [{ result: "a", heroA: "ingen", heroB: "tesla" }, { result: "b", heroA: "ingen", heroB: "yen" }]).stage;
  assert.equal(K.matchesOf(cur)[0].problems.length, 1);
});

test("changing players or settings keeps the games of the same pairs and tells what was removed", () => {
  const e = K.startPlayIn(mk());
  const m = K.matchesOf(e.playin)[0];
  const played = { ...e, playin: K.setGames(e.playin, m.id, [{ result: "a", map: "soho" }, { result: "a" }]).stage };
  const moved = K.movePlayer(played, played.players.find((p) => p.name === "a1").id, 0, 3);
  assert.deepEqual(K.groupPlayers(moved.event, 0).slice(0, 4).map((p) => p.name), ["a2", "a3", "a1", "a4"]);
  assert.equal(K.matchesOf(moved.event.playin).find((x) => x.tag === "top" && x.group === 0).games.length, 2);
  const off = K.updateSettings(played, { playIn: false });
  assert.equal(off.event.playin, null);
  assert.equal(off.notes.length, 1);
  const small = K.removePlayer(played, played.players.find((p) => p.name === "a10").id);
  assert.equal(small.event.playin, null);
  assert.match(small.notes[0], /needs at least/);
});

test("renaming a player keeps his games", () => {
  const e = K.startPlayIn(mk());
  const m = K.matchesOf(e.playin)[0];
  const played = { ...e, playin: K.setGames(e.playin, m.id, g("a", "a")).stage };
  const r = K.renamePlayer(played, played.players.find((p) => p.name === "a7").id, "Dusan");
  const top = K.matchesOf(r.playin).find((x) => x.group === 0 && x.tag === "top");
  assert.equal(top.playerA.name, "Dusan"); assert.equal(top.games.length, 2); assert.equal(top.stale, false);
  assert.throws(() => K.renamePlayer(played, played.players[0].id, "b1"), /already/);
});

test("a group with too few players can not start the play-in", () => {
  assert.throws(() => K.startPlayIn(mk(undefined, 9)), /needs at least 10/);
});

test("heroes of the previous match are offered for the next one", () => {
  const s = K.startPlayOff(mk({ playIn: false, bracketSize: 4 })).playoff;
  const [m1, m2] = K.matchesOf(s);
  let cur = K.setHeroes(s, m1.id, "a", ["ingen", "bat"]).stage;
  cur = K.setGames(cur, m1.id, g("a", "a", "a")).stage;
  cur = K.setGames(cur, m2.id, g("a", "a", "a")).stage;
  const fin = K.matchesOf(cur)[2];
  assert.deepEqual(K.previousHeroes(cur, fin.id, "a"), ["ingen", "bat"]);
  assert.deepEqual(K.previousHeroes(cur, fin.id, "b"), []);
});

test("a 4 player play-off has no play-in", () => {
  assert.equal(K.cleanSettings({ bracketSize: 4, playIn: true }).playIn, false);
  assert.equal(K.updateSettings(mk(), { bracketSize: 4 }).event.settings.playIn, false);
});

test("final result: 1st, 2nd, 3rd, 4th and the rest by the round they went out in", () => {
  const e = K.updateSettings(mk(), { playIn: false }).event;
  const st = K.startPlayOff(e).playoff;
  assert.equal(K.finalResult(st), null); // not finished
  const fin = finish(st);
  const r = K.finalResult(fin);
  assert.equal(r.first.name, K.champion(fin).name);
  assert.notEqual(r.second.name, r.first.name);
  assert.equal(r.third.name, K.thirdPlace(fin).name);
  assert.deepEqual(r.rest.map((x) => [x.from, x.to, x.players.length]), [[5, 8, 4], [9, 16, 8]]);
  const names = [r.first, r.second, r.third, r.fourth, ...r.rest.flatMap((x) => x.players)].map((x) => x.name);
  assert.equal(new Set(names).size, 16); // everybody appears once
});

test("line-up overview and the confirmation steps", () => {
  let e = mk({ bracketSize: 8, playIn: true });
  const l = K.lineup(e);
  assert.equal(l[0].filter((p) => p.status === "direct").length, K.playInFrom(e.settings) - 1);
  assert.equal(l[0].filter((p) => p.status === "playin").length, 4);
  assert.equal(l[0].at(-1).status, "out");
  assert.deepEqual(K.lineupProblems(e), []);
  assert.equal(K.lineupConfirmed(e), false);
  e = K.confirmLineup(e);
  assert.equal(K.lineupConfirmed(e), true);
  e = K.updateSettings(e, { playInWin: 3 }).event; // changing something before the start asks for a new confirmation
  assert.equal(K.lineupConfirmed(e), false);
  e = K.confirmLineup(e);
  e = K.startPlayIn(e);
  e = { ...e, playin: finish(e.playin) };
  assert.equal(K.playInConfirmed(e), false);
  e = K.confirmPlayInResult(e);
  assert.equal(K.playInConfirmed(e), true);
  assert.equal(K.lineupProblems(mk({ bracketSize: 8, playIn: true }, 3)).length, 2);
  // no play-in: first quota go direct
  const n = K.lineup(mk({ bracketSize: 8, playIn: false }))[0];
  assert.equal(n.filter((p) => p.status === "direct").length, 4);
});

test("play-in for one group only", () => {
  let e = mk({ bracketSize: 8, playIn: true, playInGroups: [true, false] }, 10);
  const l = K.lineup(e), from = K.playInFrom(e.settings);
  assert.equal(l[0].filter((p) => p.status === "playin").length, 4);
  assert.equal(l[1].filter((p) => p.status === "playin").length, 0);
  assert.equal(l[1].filter((p) => p.status === "direct").length, K.quotaOf(e.settings));
  e = K.startPlayIn(e);
  assert.ok(K.matchesOf(e.playin).every((m) => m.group === 0));
  assert.equal(e.playin.entries.length, 4);
  e = { ...e, playin: finish(e.playin) };
  const q = K.qualifiers(e);
  assert.equal(q[0].length, K.quotaOf(e.settings)); assert.equal(q[1].length, K.quotaOf(e.settings));
  assert.ok(q.flat().every(Boolean));
  const po = K.createPlayOff(e);
  assert.equal(po.entries.length, 8);
  // both off → the play-in is off
  const off = K.updateSettings(mk({ bracketSize: 8 }), { playInGroups: [false, false] }).event;
  assert.equal(off.settings.playIn, false);
  assert.equal(K.updateSettings(off, { playIn: true }).event.settings.playInGroups.every(Boolean), true);
  assert.equal(K.createPlayOff(K.confirmLineup(off)).entries.length, 8);
});

test("every round has its own date and keeps it when the stage is rebuilt", () => {
  let e = K.confirmLineup(mk({ bracketSize: 8, playIn: true }));
  e = K.startPlayIn(e);
  e = { ...e, playin: K.setRoundDate(e.playin, 0, "2026-03-01") };
  assert.equal(K.resolve(e.playin)[0].date, "2026-03-01");
  assert.equal(K.resolve(e.playin)[1].date, "");
  assert.equal(K.setRoundDate(e.playin, 0, "nonsense").rounds[0].date, undefined);
  e = { ...e, playin: finish(e.playin) };
  e = K.startPlayOff(e);
  e = { ...e, playoff: K.setRoundDate(K.setRoundDate(e.playoff, 0, "2026-03-08"), 1, "2026-03-15") };
  const r = K.resolve(e.playoff);
  assert.deepEqual(r.map((x) => x.date), ["2026-03-08", "2026-03-15", ""]);
  const again = K.updateSettings(e, { playOffWin: 2 }).event; // rebuilds the stages
  assert.equal(K.resolve(again.playoff)[0].date, "2026-03-08");
  assert.equal(K.resolve(again.playin)[0].date, "2026-03-01");
});

test("play-in and play-off files: export, import into the same event and into a copy with other ids", async () => {
  const { exportStage, importStage } = await import("../src/lib/swiss/playoffStore.js");
  let e = K.startPlayIn(mk({ bracketSize: 16 })).event ?? K.startPlayIn(mk({ bracketSize: 16 }));
  assert.equal(exportStage(mk({}), "playin"), null);
  const file = exportStage(e, "playin");
  assert.equal(JSON.parse(file).kind, "swiss-playin");
  const back = importStage(K.deleteStage(e, "playin"), file, "playin");
  assert.deepEqual(back.playin.rounds.map((r) => r.matches.length), e.playin.rounds.map((r) => r.matches.length));
  assert.equal(back.confirmed.playin, false);
  // another event with the same player names but other ids
  const other = { ...e, playin: null, players: e.players.map((p) => ({ ...p, id: `x${p.id}` })) };
  const moved = importStage(other, file, "playin");
  assert.ok(moved.playin.entries.every((x) => other.players.some((p) => p.id === x.pid)));
  // wrong kind / missing players / garbage
  assert.throws(() => importStage(e, file, "playoff"), /not a play-off file/);
  assert.throws(() => importStage({ ...e, players: e.players.slice(0, 3) }, file, "playin"), /not in this event/);
  assert.throws(() => importStage(e, "nope", "playin"), /valid play-in file/);
});

test("play-in dates are per group (four dates for two rounds), play-off dates stay per round", () => {
  let e = K.startPlayIn(mk({ bracketSize: 16 }));
  let st = K.setRoundDate(e.playin, 0, "2026-12-26", 0);
  st = K.setRoundDate(st, 0, "2026-12-27", 1);
  st = K.setRoundDate(st, 1, "2026-12-28", 0);
  const r = { rounds: K.resolve(st) };
  const m0 = r.rounds[0].matches.find((m) => m.group === 0), m1 = r.rounds[0].matches.find((m) => m.group === 1);
  assert.equal(K.matchDate(r.rounds[0], m0), "2026-12-26");
  assert.equal(K.matchDate(r.rounds[0], m1), "2026-12-27");
  const dec = r.rounds[1].matches.find((m) => m.group === 1);
  assert.equal(K.matchDate(r.rounds[1], dec), ""); // group 1 has no date for the decider
  const back = K.setRoundDate(st, 0, "", 0);
  assert.equal(back.rounds[0].dates[0], ""); assert.equal(back.rounds[0].dates[1], "2026-12-27");
  const plain = K.setRoundDate(st, 1, "2026-12-30");
  assert.equal(K.matchDate(K.resolve(plain)[1], dec), "2026-12-30"); // the round date is the fallback
});

test("a whole event file replaces an event but keeps its id and community", async () => {
  const { exportPlayoff, importEventInto } = await import("../src/lib/swiss/playoffStore.js");
  const e = { ...K.startPlayIn(mk({ bracketSize: 16 })), id: "src", communityId: "c1" };
  const file = exportPlayoff({ events: [e] }, "src");
  const target = { ...mk({ bracketSize: 8 }), id: "dst", communityId: "c2" };
  const r = importEventInto(target, file);
  assert.equal(r.id, "dst"); assert.equal(r.communityId, "c2");
  assert.equal(r.settings.bracketSize, 16); assert.ok(r.playin); assert.equal(r.players.length, e.players.length);
  assert.throws(() => importEventInto(target, "[]"), /no play-in/);
  assert.throws(() => importEventInto(target, "x"), /valid/);
});
