import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BYE, byePlayers, canStartPlayoff, isBye, isPlayoff, pairRound, pointsOf, pairingProblems, placePlayer, playoffRound, regularRounds, roundComplete, roundPlayers, totalRounds } from "@/lib/swiss/engine";
import { ConfirmButton, Message, SELECT } from "./ui";

const RESULTS = [["a", "◀ Won"], ["b", "Won ▶"]];

function Board({ board, number, players, bye: byePoints, edit, onChange, onPlace, heroOptions, mapOptions, nameOf, heroName, mapName }) {
  const [open, setOpen] = useState(false);
  const bye = isBye(board);
  const byeValue = byePoints;
  const winnerHp = board.result === "a" || board.result === "b";
  const summary = [board.heroA && `${heroName(board.heroA)}${board.heroB ? ` vs ${heroName(board.heroB)}` : ""}`, board.map && mapName(board.map), winnerHp && board.hp !== "" && `${board.hp} HP left`].filter(Boolean).join(" · ");
  const seat = (side) => (
    <select aria-label={`Board ${number} ${side === "a" ? "first" : "second"} player`} className={SELECT} value={board[side]} onChange={(e) => onPlace(side, e.target.value)}>
      {side === "b" && <option value={BYE}>— Bye —</option>}
      {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );
  const name = (side) => (
    <span className={`min-w-0 truncate font-semibold ${board.result === side ? "text-emerald-300" : ""}`}>{nameOf(board[side])}</span>
  );

  return (
    <li className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
      <div className="grid items-center gap-2 sm:grid-cols-[2.5rem_1fr_auto_1fr]">
        <span className="text-sm text-zinc-500">#{number}</span>
        <div className="min-w-0 sm:text-right">{edit ? seat("a") : name("a")}</div>
        {bye ? (
          <span title={`Counts as nothing in the regular rounds. Worth ${byeValue} only if the player gets no game in the bye playoff.`} className="rounded-md bg-zinc-800 px-3 py-1 text-center text-sm text-zinc-300">Bye</span>
        ) : (
          <div role="group" aria-label={`Result of board ${number}`} className="flex justify-center gap-1">
            {RESULTS.map(([value, label]) => (
              <Button key={value} type="button" size="sm" variant={board.result === value ? "outline" : "default"} aria-pressed={board.result === value}
                className={`cursor-pointer ${board.result === value ? "border-emerald-400 text-emerald-300" : ""}`}
                onClick={() => onChange({ result: board.result === value ? null : value })}>
                {label}
              </Button>
            ))}
          </div>
        )}
        <div className="min-w-0">{edit ? seat("b") : bye ? <span className="text-zinc-500">—</span> : name("b")}</div>
      </div>
      {!bye && (
        <div className="mt-2 pl-0 sm:pl-10">
          <button type="button" className="cursor-pointer text-sm text-amber-300 hover:underline" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Hide game details" : summary || "Add heroes, map and HP"}
          </button>
          {open && (
            <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="grid gap-1 text-xs text-zinc-400">Hero of {nameOf(board.a)}
                <select className={SELECT} value={board.heroA} onChange={(e) => onChange({ heroA: e.target.value })}>{heroOptions}</select></label>
              <label className="grid gap-1 text-xs text-zinc-400">Hero of {nameOf(board.b)}
                <select className={SELECT} value={board.heroB} onChange={(e) => onChange({ heroB: e.target.value })}>{heroOptions}</select></label>
              <label className="grid gap-1 text-xs text-zinc-400">Map
                <select className={SELECT} value={board.map} onChange={(e) => onChange({ map: e.target.value })}>{mapOptions}</select></label>
              <label className="grid gap-1 text-xs text-zinc-400">Winner&apos;s HP left
                <Input type="number" min={0} disabled={!winnerHp} value={board.hp} placeholder={winnerHp ? "HP" : "Pick a winner first"}
                  onChange={(e) => onChange({ hp: e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value)) || 0) })} className="border-zinc-700 bg-zinc-950" /></label>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export default function RoundsTab({ t, onChange, heroes, maps }) {
  const [selected, setSelected] = useState(null);
  const [edit, setEdit] = useState(false);
  const [message, setMessage] = useState({ kind: "error", text: "" });
  const total = totalRounds(t);
  const regular = regularRounds(t);
  const index = Math.min(selected ?? t.rounds.length - 1, t.rounds.length - 1);
  const round = t.rounds[index];
  const playoff = Boolean(round && isPlayoff(round));
  const last = index === t.rounds.length - 1;
  const hasResults = round?.pairings.some((p) => !isBye(p) && p.result != null);
  const nextBlocked = t.finished ? "The tournament is finished. Reopen it to add rounds." : !t.rounds.length ? "" : regular.length < total ? (roundComplete(t.rounds.at(-1)) ? "" : "Enter every result of this round first.")
    : !regular.every(roundComplete) ? "Enter every result of the last round first." : canStartPlayoff(t) ? "" : "All rounds have been created.";
  const startingPlayoff = regular.length >= total && canStartPlayoff(t);
  const roundTitle = (i) => (isPlayoff(t.rounds[i]) ? "Bye playoff" : `Round ${regularRounds({ rounds: t.rounds.slice(0, i + 1) }).length}`);
  const members = useMemo(() => (round ? t.players.filter((p) => roundPlayers(t, round).includes(p.id)) : []), [t, round]);
  const playoffStale = playoff && [...byePlayers({ ...t, rounds: regular })].sort().join() !== members.map((p) => p.id).sort().join();
  const playerName = useMemo(() => new Map(t.players.map((p) => [p.id, p.name])), [t.players]);
  const nameOf = (id) => (id === BYE ? "Bye" : playerName.get(id) ?? "?");
  const heroName = (slug) => heroes.find((h) => h.slug === slug)?.name ?? slug;
  const mapName = (id) => maps.find((m) => m.id === id)?.name ?? id;
  const heroOptions = useMemo(() => [<option key="" value="">— hero —</option>, ...heroes.map((h) => <option key={h.slug} value={h.slug}>{h.parent ? `↳ ${h.name}` : h.name}</option>)], [heroes]);
  const mapOptions = useMemo(() => [<option key="" value="">— map —</option>, ...maps.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)], [maps]);

  const fail = (text) => setMessage({ kind: "error", text });
  const setRound = (pairings, extra = {}) => onChange((tour) => ({ ...tour, rounds: tour.rounds.map((r, i) => (i === index ? { ...r, pairings } : r)), ...extra }));

  const addRound = () => {
    try {
      const pairings = pairRound(t, { playoff: startingPlayoff });
      onChange((tour) => ({ ...tour, rounds: [...tour.rounds, { id: crypto.randomUUID(), ...(startingPlayoff ? { kind: "byePlayoff" } : {}), pairings }] }));
      setSelected(null);
      setEdit(false);
      setMessage({ kind: "ok", text: "" });
    } catch (e) { fail(e.message); }
  };
  const repair = () => {
    try {
      setRound(pairRound(t, { roundIndex: index, playoff }));
      setMessage({ kind: "ok", text: "Round paired again." });
    } catch (e) { fail(e.message); }
  };
  const place = (boardIndex, side, id) => {
    const next = placePlayer(round.pairings, boardIndex, side, id);
    const problems = pairingProblems(t, index, next).filter((p) => !/has no game/.test(p));
    if (problems.length) return fail(`Not changed: ${problems[0]}`);
    setMessage({ kind: "ok", text: "" });
    setRound(next);
  };
  const patch = (boardIndex, changes) => setRound(round.pairings.map((p, i) => {
    if (i !== boardIndex) return p;
    const next = { ...p, ...changes };
    if ("result" in changes && changes.result !== "a" && changes.result !== "b") next.hp = "";
    return next;
  }));
  const removeLast = () => {
    onChange((tour) => ({ ...tour, rounds: tour.rounds.slice(0, -1) }));
    setSelected(null);
    setEdit(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {t.rounds.map((r, i) => (
          <Button key={r.id} type="button" size="sm" aria-pressed={i === index} variant={i === index ? "outline" : "default"} className="cursor-pointer" onClick={() => { setSelected(i); setEdit(false); setMessage({ kind: "ok", text: "" }); }}>
            {roundTitle(i)}{roundComplete(r) ? " ✓" : ""}
          </Button>
        ))}
        <Button type="button" size="sm" className="cursor-pointer bg-amber-500 text-zinc-950 hover:bg-amber-400" disabled={Boolean(nextBlocked)} onClick={addRound}>
          {!t.rounds.length ? "Start round 1" : startingPlayoff ? "Start bye playoff" : "Next round"}
        </Button>
        <span className="text-sm text-zinc-400">{regular.length} of {total} rounds</span>
      </div>
      {nextBlocked && <p className="text-sm text-zinc-400">{nextBlocked}</p>}
      <Message kind={message.kind}>{message.text}</Message>

      {!round && <p className="text-zinc-400">No rounds yet. Start round 1 to pair the {t.players.length} players at random.</p>}
      {round && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-2 text-lg font-bold">{roundTitle(index)}</h3>
            <Button type="button" size="sm" variant={edit ? "outline" : "default"} aria-pressed={edit} className="cursor-pointer" onClick={() => setEdit(!edit)}>{edit ? "Done editing pairings" : "Edit pairings"}</Button>
            <Button type="button" size="sm" className="cursor-pointer" disabled={hasResults} title={hasResults ? "Clear the results of this round first" : ""} onClick={repair}>Pair again</Button>
            <ConfirmButton label="Delete round" disabled={!last} title={last ? "" : "Only the last round can be deleted"} onConfirm={removeLast} />
          </div>
          {edit && <p className="text-sm text-zinc-400">Pick a player in a seat: whoever sat there takes the picked player&apos;s old seat. Players who already met cannot be paired again. Changed boards lose their result.</p>}
          {playoff && <p className="text-sm text-zinc-400">The players who had a bye play each other, so everybody ends with the same number of games. Their bye rounds count as nothing: the result of this round replaces them, and the final table is calculated once it is played.</p>}
          {playoffStale && <p className="text-sm text-amber-300/90">Results changed after this round was paired, so the bye players are different now. Delete this round and start it again.</p>}
          {!last && <p className="text-sm text-amber-300/90">Later rounds were paired with the results as they were; changing results here does not re-pair them.</p>}
          <ol className="space-y-2">
            {round.pairings.map((board, i) => (
              <Board key={board.id} board={board} number={i + 1} players={members} bye={pointsOf(t).bye} edit={edit} onChange={(c) => patch(i, c)} onPlace={(side, id) => place(i, side, id)}
                heroOptions={heroOptions} mapOptions={mapOptions} nameOf={nameOf} heroName={heroName} mapName={mapName} />
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
