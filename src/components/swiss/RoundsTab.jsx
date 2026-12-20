import { heroPickerOptions, mapPickerOptions } from "@/lib/pickerOptions";
import ImagePicker from "@/components/ImagePicker";
import { HpSelect, PositionPicker } from "./matchParts";
import { otherPos, posValue } from "@/lib/swiss/store";
import { useMemo, useState } from "react";
import { BYE, byePlayers, canStartPlayoff, isBye, isPlayoff, pairRound, pointsOf, pairingProblems, placePlayer, regularRounds, roundComplete, roundPlayers, totalRounds } from "@/lib/swiss/engine";
import { Btn, ConfirmButton, Message } from "./ui";

import { SELECT } from "@/components/swiss/uiHelpers";
function Board({ locked, board, number, players, bye: byePoints, playoffOn, edit, onChange, onPlace, heroOptions, mapOptions, nameOf, heroName, mapName }) {
  const [open, setOpen] = useState(false);
  const bye = isBye(board);
  const byeValue = byePoints;
  const winnerHp = board.result === "a" || board.result === "b";
  const summary = [board.heroA && `${heroName(board.heroA)}${board.heroB ? ` vs ${heroName(board.heroB)}` : ""}`, board.map && mapName(board.map), winnerHp && (board.hp !== "" || board.loserHp !== "") && `HP left ${board.hp === "" ? "?" : board.hp}${board.loserHp === "" ? "" : ` / ${board.loserHp}`} (winner / loser)`].filter(Boolean).join(" · ");
  const seat = (side) => (
    <select disabled={locked} aria-label={`Board ${number} ${side === "a" ? "first" : "second"} player`} className={SELECT} value={board[side]} onChange={(e) => onPlace(side, e.target.value)}>
      {side === "b" && <option value={BYE}>— Bye —</option>}
      {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );

  return (
    <li className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
      <div className="grid items-center gap-2 sm:grid-cols-[2.5rem_1fr_auto_1fr]">
        <span className="text-sm text-zinc-500">#{number}</span>
        {edit ? (
          <>
            <div className="min-w-0">{seat("a")}</div>
            <span className="text-center text-sm text-zinc-500">vs</span>
            <div className="min-w-0">{seat("b")}</div>
          </>
        ) : bye ? (
          <>
            <span className="min-w-0 truncate font-semibold">{nameOf(board.a)}</span>
            <span title={playoffOn ? `Counts as nothing in the regular rounds. Worth ${byeValue} only if the player gets no game in the bye playoff.` : `Worth ${byeValue} once the last round is played.`} className="rounded-md bg-zinc-800 px-3 py-1 text-center text-sm text-zinc-300">Bye</span>
            <span className="text-zinc-500">—</span>
          </>
        ) : (
          <div role="group" aria-label={`Winner of board ${number}`} className="grid max-w-md grid-cols-[1fr_auto_1fr] items-center gap-3 sm:col-span-3">
            {["a", "b"].map((side) => [
              side === "b" && <span key="vs" className="text-center text-xs uppercase text-zinc-500">vs</span>,
              <Btn key={side} type="button" disabled={locked} aria-pressed={board.result === side} title={board.result === side ? "Click again to clear the result" : `${nameOf(board[side])} won`}
                className={`min-w-0 justify-center px-2 font-semibold ${board.result === side ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30" : ""}`}
                onClick={() => onChange({ result: board.result === side ? null : side })}>
                {board.result === side && <span aria-hidden="true">✓</span>}
                <span className="truncate">{nameOf(board[side])}</span>
              </Btn>,
            ])}
          </div>
        )}
      </div>
      {!bye && (
        <div className="mt-2 pl-0 sm:pl-10">
          <button type="button" className="text-sm text-amber-300 hover:underline" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Hide game details" : summary || "Add heroes, map and HP"}
          </button>
          {open && (
            <div className="mt-2 grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="grid gap-1 text-xs text-zinc-400"><span>Hero and position of {nameOf(board.a)}</span>
                <div className="grid gap-2"><ImagePicker disabled={locked} options={heroOptions} value={board.heroA} onChange={(v) => onChange({ heroA: v })} wide={false} label="Hero" />
                  <PositionPicker disabled={locked} label={`Position of ${nameOf(board.a)}`} value={posValue(board.posA)} onChange={(v) => onChange({ posA: v })} /></div></div>
              <div className="grid gap-1 text-xs text-zinc-400"><span>Hero and position of {nameOf(board.b)}</span>
                <div className="grid gap-2"><ImagePicker disabled={locked} options={heroOptions} value={board.heroB} onChange={(v) => onChange({ heroB: v })} wide={false} label="Hero" />
                  <PositionPicker disabled={locked} label={`Position of ${nameOf(board.b)}`} value={otherPos(posValue(board.posA))} onChange={(v) => onChange({ posA: otherPos(v) })} /></div></div>
              <label className="grid gap-1 text-xs text-zinc-400">Map
                <ImagePicker disabled={locked} options={mapOptions} value={board.map} onChange={(v) => onChange({ map: v })} wide={true} label="Map" /></label>
              {[["hp", "Winner's HP left"], ["loserHp", "Loser's HP left"]].map(([key, text]) => (
                <label key={key} className="grid gap-1 text-xs text-zinc-400">{text}
                  <HpSelect label={text} disabled={locked || !winnerHp} value={board[key] ?? ""} onChange={(v) => onChange({ [key]: v })} /></label>
              ))}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export default function RoundsTab({ t, onChange, heroes, maps }) {
  const finishedNote = "The tournament is finished. Reopen it to change it.";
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
  const heroOptions = useMemo(() => heroPickerOptions(heroes), [heroes]);
  const mapOptions = useMemo(() => mapPickerOptions(maps), [maps]);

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
    if ("result" in changes && changes.result !== "a" && changes.result !== "b") { next.hp = ""; next.loserHp = ""; }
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
          <Btn key={r.id} type="button" aria-pressed={i === index} selected={i === index} onClick={() => { setSelected(i); setEdit(false); setMessage({ kind: "ok", text: "" }); }}>
            {roundTitle(i)}{roundComplete(r) ? " ✓" : ""}
          </Btn>
        ))}
        <div className="ml-auto flex items-center gap-3">
          <span className="text-sm text-zinc-400">{regular.length} of {total} rounds</span>
          <Btn type="button" primary disabled={Boolean(nextBlocked)} onClick={addRound}>
            {!t.rounds.length ? "Start round 1" : startingPlayoff ? "Start bye playoff" : "Next round"}
          </Btn>
        </div>
      </div>
      {nextBlocked && <p className="text-sm text-zinc-400">{nextBlocked}</p>}
      <Message kind={message.kind}>{message.text}</Message>

      {!round && <p className="text-zinc-400">No rounds yet. Start round 1 to pair the {t.players.length} players at random.</p>}
      {round && (
        <>
          <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-4">
            <h3 className="mr-auto text-lg font-bold">{roundTitle(index)}</h3>
            <Btn type="button" selected={edit} aria-pressed={edit} disabled={t.finished} title={t.finished ? finishedNote : ""} onClick={() => setEdit(!edit)}>{edit ? "Done editing pairings" : "Edit pairings"}</Btn>
            <Btn type="button" disabled={hasResults || t.finished} title={t.finished ? finishedNote : hasResults ? "Clear the results of this round first" : ""} onClick={repair}>Pair again</Btn>
            <ConfirmButton label="Delete round" disabled={!last || t.finished} title={t.finished ? finishedNote : last ? "" : "Only the last round can be deleted"} onConfirm={removeLast} />
          </div>
          {edit && <p className="text-sm text-zinc-400">Pick a player in a seat: whoever sat there takes the picked player&apos;s old seat. Players who already met cannot be paired again. Changed boards lose their result.</p>}
          {playoff && <p className="text-sm text-zinc-400">The players who had a bye play each other, so everybody ends with the same number of games. Their bye rounds count as nothing: the result of this round replaces them, and the final table is calculated once it is played.</p>}
          {playoffStale && <p className="text-sm text-amber-300/90">Results changed after this round was paired, so the bye players are different now. Delete this round and start it again.</p>}
          {!last && <p className="text-sm text-amber-300/90">Later rounds were paired with the results as they were; changing results here does not re-pair them.</p>}
          <ol className="space-y-2">
            {round.pairings.map((board, i) => (
              <Board key={board.id} locked={t.finished} board={board} number={i + 1} players={members} bye={pointsOf(t).bye} playoffOn={t.usePlayoff !== false} edit={edit && !t.finished} onChange={(c) => patch(i, c)} onPlace={(side, id) => place(i, side, id)}
                heroOptions={heroOptions} mapOptions={mapOptions} nameOf={nameOf} heroName={heroName} mapName={mapName} />
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
