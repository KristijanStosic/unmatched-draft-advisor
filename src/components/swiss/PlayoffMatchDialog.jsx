import { useMemo, useState } from "react";
import ImagePicker from "@/components/ImagePicker";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { heroChoices, MAX_HEROES, tagOf } from "@/lib/swiss/knockout";
import { heroPickerOptions, mapPickerOptions } from "@/lib/pickerOptions";
import { otherPos, posValue } from "@/lib/swiss/store";
import { Avatar, HpSelect, PositionPicker } from "./matchParts";
import { signed } from "./format";
import { Btn, ConfirmButton } from "./ui";

/* One play-in / play-off match: the heroes each player brings, the games played and a form to add or change a game.
   The admin edits (canEdit); everybody else only sees. A hero that won a game can not be used again by that player in this match. */

const label = (event, p) => (p ? `${p.name} (${tagOf(event, p.group)})` : "?");

/* One game: first the winner (big green button), then the details, then Confirm. */
function GameForm({ m, index, initial, heroes, mapOptions, names, onConfirm, onCancel }) {
  const [g, setG] = useState(initial ?? { result: null, heroA: "", heroB: "", posA: "", map: "", hp: "", loserHp: "" });
  const set = (patch) => setG((cur) => ({ ...cur, ...patch }));
  const options = (side) => {
    const { locked, list } = heroChoices(m, side, index);
    return heroPickerOptions(list ? heroes.filter((h) => list.includes(h.slug)) : heroes.filter((h) => !locked.includes(h.slug)));
  };
  const optionsA = useMemo(() => options("a"), [m, index, heroes]); // eslint-disable-line react-hooks/exhaustive-deps
  const optionsB = useMemo(() => options("b"), [m, index, heroes]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-3 rounded-lg border border-zinc-700 bg-zinc-950/60 p-3">
      <h4 className="font-semibold">{initial ? `Change game ${index + 1}` : `Game ${index + 1}`} — who won?</h4>
      <div role="group" aria-label="Winner" className="grid grid-cols-2 gap-3">
        {["a", "b"].map((side) => {
          const on = g.result === side;
          return (
            <button key={side} type="button" aria-pressed={on} onClick={() => set({ result: on ? null : side })}
              className={`flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 px-3 text-lg font-bold transition-colors ${on ? "border-emerald-400 bg-emerald-500/25 text-emerald-100 ring-2 ring-emerald-400/40" : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-emerald-400/60"}`}>
              <span aria-hidden="true" className={on ? "" : "opacity-40 grayscale"}>🏆</span>
              <span className="min-w-0 truncate">{names[side]}</span>
            </button>
          );
        })}
      </div>
      {g.result && (
        <div className="grid items-start gap-3 rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3 sm:grid-cols-2">
          {["a", "b"].map((side) => (
            <div key={side} className="grid gap-1 text-xs text-zinc-400"><span>Hero of {names[side]}{g.result === side ? " (winner)" : ""}</span>
              <div className="grid gap-2">
                <ImagePicker options={side === "a" ? optionsA : optionsB} value={g[side === "a" ? "heroA" : "heroB"]} onChange={(v) => set({ [side === "a" ? "heroA" : "heroB"]: v })} wide={false} label={`Hero of ${names[side]}`} />
                <PositionPicker label={`Position of ${names[side]}`} value={side === "a" ? posValue(g.posA) : otherPos(posValue(g.posA))} onChange={(v) => set({ posA: side === "a" ? v : otherPos(v) })} />
              </div></div>
          ))}
          <label className="grid gap-1 text-xs text-zinc-400 ">Map
            <ImagePicker options={mapOptions} value={g.map} onChange={(v) => set({ map: v })} wide label="Map" /></label>
          <div className="grid grid-cols-2 gap-3">
            {[["hp", "Winner's HP"], ["loserHp", "Loser's HP"]].map(([key, text]) => (
              <label key={key} className="grid gap-1 text-xs text-zinc-400">{text}<HpSelect label={text} value={g[key]} onChange={(v) => set({ [key]: v })} /></label>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Btn type="button" primary disabled={!g.result} className="px-5" onClick={() => onConfirm(g)}>✓ Confirm</Btn>
        {initial && <Btn type="button" variant="ghost" onClick={onCancel}>Cancel</Btn>}
        {!g.result && <span className="text-sm text-zinc-500">Pick the winner first, the details are optional.</span>}
      </div>
    </div>
  );
}

function GameRow({ i, g, m, event, heroOf, mapOf, canEdit, onEdit, onRemove }) {
  const winner = g.result === "a" ? m.playerA : m.playerB;
  const hero = (side) => heroOf(g[side === "a" ? "heroA" : "heroB"]);
  const map = g.map ? mapOf(g.map) : null;
  return (
    <li className="space-y-1 rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-semibold text-zinc-400">Game {i + 1}</span>
        <span className="font-bold text-emerald-300">🏆 {winner.name}</span>
        {["a", "b"].map((side) => hero(side) && (
          <span key={side} className="inline-flex items-center gap-1 text-zinc-300"><Avatar hero={hero(side)} size={20} />{hero(side).name}</span>
        ))}
        {map && <span className="text-zinc-400">· {map.name}</span>}
        {g.posA ? <span className="rounded bg-sky-500/15 px-1.5 text-xs font-semibold text-sky-300">{m.playerA.name} P{g.posA}</span> : null}
        {(g.hp !== "" || g.loserHp !== "") && <span className="text-zinc-400">· HP {g.hp !== "" ? signed(g.hp) : "?"} / {g.loserHp !== "" ? signed(g.loserHp) : "?"}</span>}
        {canEdit && <span className="ml-auto flex gap-2"><Btn type="button" onClick={onEdit}>Change</Btn><ConfirmButton label="Remove" confirmLabel="Click again" onConfirm={onRemove} /></span>}
      </div>
      {m.problems.filter((p) => p.game === i + 1).map((p) => <p key={`${p.side}-${p.hero}`} className="text-xs text-amber-300">⚠ {p.side === "a" ? m.playerA.name : m.playerB.name}: {heroOf(p.hero)?.name ?? p.hero} {p.why}.</p>)}
    </li>
  );
}

export default function PlayoffMatchDialog({ event, m, heroes, maps, canEdit, onClose, onGames, onHeroes }) {
  const [editing, setEditing] = useState(null); // index of the game being changed
  const heroOptions = useMemo(() => heroPickerOptions(heroes, "— hero —"), [heroes]);
  const mapOptions = useMemo(() => mapPickerOptions(maps), [maps]);
  const heroOf = (slug) => heroes.find((h) => h.slug === slug) ?? null;
  const mapOf = (id) => maps.find((x) => x.id === id) ?? { id, name: id };
  if (!m) return null;
  const names = { a: m.playerA?.name ?? "Player 1", b: m.playerB?.name ?? "Player 2" };
  const over = m.score.over;
  const setSlot = (side, slot, slug) => {
    const list = [...m.heroes[side], ...Array(MAX_HEROES).fill("")].slice(0, MAX_HEROES);
    list[slot] = slug;
    onHeroes(side, list.filter(Boolean));
  };
  const replace = (index, game) => onGames(index === m.games.length ? [...m.games, game] : m.games.map((x, i) => (i === index ? game : x)));
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[94dvh] w-[calc(100vw-1rem)] max-w-3xl overflow-y-auto border border-zinc-800 bg-zinc-900 text-base text-zinc-100 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-xl">{label(event, m.playerA)} <span className="text-sm font-normal text-zinc-500">vs</span> {label(event, m.playerB)}</DialogTitle>
          <DialogDescription>Best of {m.win * 2 - 1}: first to {m.win} won games. Games here never count in the overall standings.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl bg-zinc-950 px-4 py-3 text-center">
          <span className={`truncate text-lg font-bold ${m.winner === m.playerA ? "text-emerald-300" : ""}`}>{names.a}</span>
          <span className="text-3xl font-extrabold tabular-nums">{m.score.a} : {m.score.b}</span>
          <span className={`truncate text-lg font-bold ${m.winner === m.playerB ? "text-emerald-300" : ""}`}>{names.b}</span>
        </div>
        {m.stale && <p className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">The players of this match changed after the games were entered. Check them.</p>}

        <section className="space-y-2">
          <h4 className="text-sm font-semibold text-zinc-300">Heroes of the players <span className="font-normal text-zinc-500">(up to {MAX_HEROES} each, optional; a hero that won a game can not be used again in this match)</span></h4>
          <div className="grid gap-3 sm:grid-cols-2">
            {["a", "b"].map((side) => (
              <div key={side} className="space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-950/50 p-2.5">
                <span className="text-sm font-semibold">{names[side]}</span>
                {canEdit ? (
                  <div className="grid gap-1.5">
                    {[0, 1, 2].map((slot) => <ImagePicker key={slot} options={heroOptions} value={m.heroes[side][slot] ?? ""} onChange={(v) => setSlot(side, slot, v)} wide={false} label={`Hero ${slot + 1} of ${names[side]}`} />)}
                  </div>
                ) : m.heroes[side].length ? (
                  <ul className="flex flex-wrap gap-2">{m.heroes[side].map((s) => <li key={s} className="inline-flex items-center gap-1 rounded-full bg-zinc-800 py-0.5 pr-2 pl-0.5 text-sm"><Avatar hero={heroOf(s)} size={22} />{heroOf(s)?.name ?? s}</li>)}</ul>
                ) : <p className="text-sm text-zinc-500">No heroes named.</p>}
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <h4 className="text-sm font-semibold text-zinc-300">Games</h4>
          {!m.games.length && <p className="text-sm text-zinc-500">No games yet.</p>}
          <ul className="space-y-2">
            {m.games.map((g, i) => editing === i && canEdit ? (
              <li key={i}><GameForm key={`${m.id}-${i}`} m={m} index={i} initial={g} heroes={heroes} mapOptions={mapOptions} names={names} onCancel={() => setEditing(null)} onConfirm={(game) => { replace(i, game); setEditing(null); }} /></li>
            ) : (
              <GameRow key={i} i={i} g={g} m={m} event={event} heroOf={heroOf} mapOf={mapOf} canEdit={canEdit} onEdit={() => setEditing(i)} onRemove={() => { onGames(m.games.filter((_, k) => k !== i)); setEditing(null); }} />
            ))}
          </ul>
          {canEdit && !over && editing === null && m.ready && (
            <GameForm key={`${m.id}-new-${m.games.length}`} m={m} index={m.games.length} heroes={heroes} mapOptions={mapOptions} names={names} onConfirm={(game) => replace(m.games.length, game)} />
          )}
          {over && <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">🏆 {m.winner?.name} won the match {Math.max(m.score.a, m.score.b)}–{Math.min(m.score.a, m.score.b)}. Change or remove a game to correct it.</p>}
        </section>
        <div className="flex justify-end"><Btn type="button" onClick={onClose}>Close</Btn></div>
      </DialogContent>
    </Dialog>
  );
}
