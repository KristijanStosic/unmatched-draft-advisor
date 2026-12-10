import { useState } from "react";
import { Btn } from "./ui";
import { HpSelect } from "./matchParts";

import { SELECT } from "@/components/swiss/uiHelpers";
/* Heroes, map and HP of one tournament game (the result and the pairing are changed in the tournament itself). m: { a, b, result, heroA, heroB, map, hp, loserHp }. */
export default function PairingEditor({ m, heroOptions, mapOptions, onSave, onCancel }) {
  const [d, setD] = useState({ heroA: m.heroA ?? "", heroB: m.heroB ?? "", map: m.map ?? "", hp: m.hp ?? "", loserHp: m.loserHp ?? "" });
  const set = (patch) => setD((c) => ({ ...c, ...patch }));
  const winner = m.result === "a" ? m.a : m.b, loser = m.result === "a" ? m.b : m.a;
  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-400">The result and the pairing are changed in the tournament itself (Rounds tab). Here you can change the heroes, the map and the HP.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-sm text-zinc-400">Hero of {m.a}<select className={SELECT} value={d.heroA} onChange={(e) => set({ heroA: e.target.value })}>{heroOptions}</select></label>
        <label className="grid gap-1 text-sm text-zinc-400">Hero of {m.b}<select className={SELECT} value={d.heroB} onChange={(e) => set({ heroB: e.target.value })}>{heroOptions}</select></label>
        <label className="grid gap-1 text-sm text-zinc-400">Map<select className={SELECT} value={d.map} onChange={(e) => set({ map: e.target.value })}>{mapOptions}</select></label>
        <label className="grid gap-1 text-sm text-zinc-400">HP left, {winner} (winner)<HpSelect label={`HP left, ${winner}`} value={d.hp} onChange={(v) => set({ hp: v })} /></label>
        <label className="grid gap-1 text-sm text-zinc-400">HP left, {loser}<HpSelect label={`HP left, ${loser}`} value={d.loserHp} onChange={(v) => set({ loserHp: v })} /></label>
      </div>
      <div className="flex gap-2"><Btn type="button" primary onClick={() => onSave(d)}>Save changes</Btn><Btn type="button" variant="ghost" onClick={onCancel}>Cancel</Btn></div>
    </div>
  );
}
