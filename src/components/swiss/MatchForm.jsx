import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Btn, Field, Message } from "./ui";
import { Avatar, HpSelect, PlayerCombobox } from "./matchParts";

import { SELECT } from "@/components/swiss/uiHelpers";
import { blankMatch } from "@/components/swiss/blankMatch";
/* Form for one game between two players: who played (search the known players or type a new name), who won,
   heroes, map and the HP both finished with (−15 … +20). */
export default function MatchForm({ initial, known, heroes, heroOptions, mapOptions, submitLabel, onSubmit, onCancel }) {
  const [m, setM] = useState(initial ?? blankMatch());
  const [error, setError] = useState("");
  const set = (patch) => setM((cur) => ({ ...cur, ...patch }));
  const ready = m.a.trim() && m.b.trim();
  const hero = (slug) => heroes.find((h) => h.slug === slug);
  const submit = (event) => {
    event.preventDefault();
    try { onSubmit(m); if (!initial) setM({ ...blankMatch(), date: m.date }); setError(""); } catch (e) { setError(e.message); }
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Date"><Input type="date" value={m.date} onChange={(e) => set({ date: e.target.value })} className="border-zinc-700 bg-zinc-950" /></Field>
        <PlayerCombobox label="Player 1" value={m.a} known={known} exclude={m.b} onChange={(a) => set({ a, result: null })} />
        <PlayerCombobox label="Player 2" value={m.b} known={known} exclude={m.a} onChange={(b) => set({ b, result: null })} />
      </div>
      <div className="space-y-1">
        <span className="text-sm text-zinc-400">Winner — click the name of the player who won</span>
        <div role="group" aria-label="Winner" className="grid max-w-md grid-cols-[1fr_auto_1fr] items-center gap-3">
          {["a", "b"].map((side) => [
            side === "b" && <span key="vs" className="text-center text-xs uppercase text-zinc-500">vs</span>,
            <Btn key={side} type="button" disabled={!ready} aria-pressed={m.result === side} title={m.result === side ? "Click again to clear" : "Won"}
              className={`min-w-0 justify-center gap-1.5 px-2 font-semibold ${m.result === side ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30" : ""}`}
              onClick={() => set({ result: m.result === side ? null : side })}>
              {hero(m[side === "a" ? "heroA" : "heroB"]) && <Avatar hero={hero(m[side === "a" ? "heroA" : "heroB"])} size={20} />}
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
            <HpSelect label={text} disabled={!m.result} value={m[key]} onChange={(v) => set({ [key]: v })} /></label>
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
