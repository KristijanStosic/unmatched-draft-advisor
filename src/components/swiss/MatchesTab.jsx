import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { friendlyMatchesCsv } from "@/lib/swiss/store";
import { Btn, ConfirmButton, Field, Message, Panel, SELECT, download, fileName } from "./ui";

const today = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD in the local time zone
const blank = () => ({ date: today(), a: "", b: "", result: null, heroA: "", heroB: "", map: "", hp: "", loserHp: "" });
const hpInput = (v) => (v === "" ? "" : Math.max(0, Math.floor(Number(v)) || 0));

/* Form for one game between two players: who played, who won, heroes, map and the HP both finished with. */
function MatchForm({ initial, known, heroOptions, mapOptions, submitLabel, onSubmit, onCancel }) {
  const [m, setM] = useState(initial ?? blank());
  const [error, setError] = useState("");
  const set = (patch) => setM((cur) => ({ ...cur, ...patch }));
  const ready = m.a.trim() && m.b.trim();
  const submit = (event) => {
    event.preventDefault();
    try { onSubmit(m); if (!initial) setM({ ...blank(), date: m.date }); setError(""); } catch (e) { setError(e.message); }
  };
  const listId = useMemo(() => `players-${Math.random().toString(36).slice(2, 8)}`, []);
  return (
    <form onSubmit={submit} className="space-y-4">
      <datalist id={listId}>{known.map((k) => <option key={k.name} value={k.name} />)}</datalist>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Date"><Input type="date" value={m.date} onChange={(e) => set({ date: e.target.value })} className="border-zinc-700 bg-zinc-950" /></Field>
        <Field label="Player 1"><Input list={listId} value={m.a} placeholder="Name" onChange={(e) => set({ a: e.target.value, result: null })} className="border-zinc-700 bg-zinc-950" /></Field>
        <Field label="Player 2"><Input list={listId} value={m.b} placeholder="Name" onChange={(e) => set({ b: e.target.value, result: null })} className="border-zinc-700 bg-zinc-950" /></Field>
      </div>
      <div className="space-y-1">
        <span className="text-sm text-zinc-400">Winner — click the name of the player who won</span>
        <div role="group" aria-label="Winner" className="grid max-w-md grid-cols-[1fr_auto_1fr] items-center gap-3">
          {["a", "b"].map((side) => [
            side === "b" && <span key="vs" className="text-center text-xs uppercase text-zinc-500">vs</span>,
            <Btn key={side} type="button" disabled={!ready} aria-pressed={m.result === side} title={m.result === side ? "Click again to clear" : "Won"}
              className={`min-w-0 justify-center px-2 font-semibold ${m.result === side ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30" : ""}`}
              onClick={() => set({ result: m.result === side ? null : side })}>
              {m.result === side && <span aria-hidden="true">✓</span>}
              <span className="truncate">{m[side].trim() || (side === "a" ? "Player 1" : "Player 2")}</span>
            </Btn>,
          ])}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="grid gap-1 text-xs text-zinc-400">Hero of {m.a.trim() || "player 1"}
          <select className={SELECT} value={m.heroA} onChange={(e) => set({ heroA: e.target.value })}>{heroOptions}</select></label>
        <label className="grid gap-1 text-xs text-zinc-400">Hero of {m.b.trim() || "player 2"}
          <select className={SELECT} value={m.heroB} onChange={(e) => set({ heroB: e.target.value })}>{heroOptions}</select></label>
        <label className="grid gap-1 text-xs text-zinc-400">Map
          <select className={SELECT} value={m.map} onChange={(e) => set({ map: e.target.value })}>{mapOptions}</select></label>
        {[["hp", "Winner's HP left"], ["loserHp", "Loser's HP left"]].map(([key, text]) => (
          <label key={key} className="grid gap-1 text-xs text-zinc-400">{text}
            <Input type="number" min={0} disabled={!m.result} value={m[key]} placeholder={m.result ? "HP" : "Pick a winner first"} onChange={(e) => set({ [key]: hpInput(e.target.value) })} className="border-zinc-700 bg-zinc-950" /></label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Btn type="submit" primary>{submitLabel}</Btn>
        {onCancel && <Btn type="button" variant="ghost" onClick={onCancel}>Cancel</Btn>}
        {error && <Message kind="error">{error}</Message>}
      </div>
    </form>
  );
}

function MatchRow({ m, heroName, mapName, onEdit, onDelete }) {
  const winner = m.result === "a" ? m.a : m.b, loser = m.result === "a" ? m.b : m.a;
  const heroes = [m.heroA && `${m.a}: ${heroName(m.heroA)}`, m.heroB && `${m.b}: ${heroName(m.heroB)}`].filter(Boolean).join(" · ");
  const details = [heroes, m.map && mapName(m.map), (m.hp !== "" || m.loserHp !== "") && `HP left ${m.hp === "" ? "?" : m.hp} / ${m.loserHp === "" ? "?" : m.loserHp} (winner / loser)`].filter(Boolean).join(" · ");
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2">
      <span className="w-24 shrink-0 text-sm tabular-nums text-zinc-500">{m.date || "no date"}</span>
      <span className="min-w-0 flex-1"><span className="font-semibold text-emerald-300">{winner}</span> <span className="text-zinc-400">beat</span> <span className="font-semibold">{loser}</span>
        {details && <span className="block text-sm text-zinc-400">{details}</span>}</span>
      <Btn type="button" onClick={onEdit}>Edit</Btn>
      <ConfirmButton label="Delete" confirmLabel="Click again to delete" onConfirm={onDelete} />
    </li>
  );
}

/* Games played outside any tournament. They count in the overall standings of the group. */
export default function MatchesTab({ group, known, heroes, maps, onAdd, onUpdate, onDelete, onPoints, children }) {
  const [editing, setEditing] = useState(null);
  const [saved, setSaved] = useState("");
  const heroName = (slug) => heroes.find((h) => h.slug === slug)?.name ?? slug;
  const mapName = (id) => maps.find((x) => x.id === id)?.name ?? id;
  const heroOptions = useMemo(() => [<option key="" value="">— hero —</option>, ...heroes.map((h) => <option key={h.slug} value={h.slug}>{h.parent ? `↳ ${h.name}` : h.name}</option>)], [heroes]);
  const mapOptions = useMemo(() => [<option key="" value="">— map —</option>, ...maps.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)], [maps]);
  const list = useMemo(() => [...group.matches].reverse().sort((x, y) => (y.date || "").localeCompare(x.date || "")), [group.matches]);
  const pts = group.matchPoints;
  const number = (key) => (e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0) onPoints({ ...pts, [key]: v }); };
  const names = (m) => `${m.a} vs ${m.b}`;
  return (
    <div className="space-y-6">
      <Panel className="space-y-3">
        <h3 className="font-semibold">Record a game</h3>
        <p className="text-sm text-zinc-400">A game between two players that is not part of a tournament. It is added to the overall standings of this group right away.</p>
        <MatchForm known={known} heroOptions={heroOptions} mapOptions={mapOptions} submitLabel="Add game"
          onSubmit={(m) => { setSaved(""); onAdd(m); setSaved(`Saved: ${m.result === "a" ? m.a : m.b} beat ${m.result === "a" ? m.b : m.a}. The overall standings are updated below.`); }} />
        {saved && <p role="status" className="text-sm text-emerald-300">{saved}</p>}
      </Panel>

      <section className="space-y-2" aria-label="Overall standings">
        <h3 className="text-lg font-bold">Overall standings</h3>
        {children}
      </section>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-auto text-lg font-bold">Games outside tournaments ({group.matches.length})</h3>
          <Btn type="button" disabled={!group.matches.length} onClick={() => download(`${fileName(group.name)}-games.csv`, friendlyMatchesCsv(group, { heroName, mapName }))}>Games CSV</Btn>
        </div>
        {!list.length && <p className="text-zinc-400">No games recorded yet.</p>}
        <ul className="space-y-2">
          {list.map((m) => (editing === m.id ? (
            <li key={m.id} className="rounded-xl border border-amber-400/40 bg-zinc-900 p-3">
              <MatchForm initial={m} known={known} heroOptions={heroOptions} mapOptions={mapOptions} submitLabel="Save changes" onCancel={() => setEditing(null)}
                onSubmit={(next) => { onUpdate(m.id, next); setEditing(null); setSaved(`Saved changes to ${names(next)}.`); }} />
            </li>
          ) : <MatchRow key={m.id} m={m} heroName={heroName} mapName={mapName} onEdit={() => { setEditing(m.id); setSaved(""); }} onDelete={() => { onDelete(m.id); setSaved(`Deleted ${names(m)}.`); }} />))}
        </ul>
      </section>

      <Panel className="space-y-2">
        <h3 className="font-semibold">Points for these games</h3>
        <p className="text-sm text-zinc-400">Added to the points of the two players in the overall standings. Tournament games keep the points of their own tournament.</p>
        <div className="flex flex-wrap gap-3">
          <Field label="Win"><Input type="number" min={0} step={0.5} defaultValue={pts.win} key={`w${pts.win}`} onBlur={number("win")} className="w-24 border-zinc-700 bg-zinc-950" /></Field>
          <Field label="Loss"><Input type="number" min={0} step={0.5} defaultValue={pts.loss} key={`l${pts.loss}`} onBlur={number("loss")} className="w-24 border-zinc-700 bg-zinc-950" /></Field>
        </div>
      </Panel>
    </div>
  );
}
