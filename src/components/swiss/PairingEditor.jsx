import ImagePicker from "@/components/ImagePicker";
import { useState } from "react";
import { Btn } from "./ui";
import { HpSelect, PositionPicker } from "./matchParts";
import { otherPos, posValue } from "@/lib/swiss/store";

/* Heroes, map and HP of one tournament game (the result and the pairing are changed in the tournament itself). m: { a, b, result, heroA, heroB, map, hp, loserHp }. */
export default function PairingEditor({ m, heroOptions, mapOptions, onSave, onCancel }) {
  const [d, setD] = useState({ heroA: m.heroA ?? "", heroB: m.heroB ?? "", map: m.map ?? "", hp: m.hp ?? "", loserHp: m.loserHp ?? "", posA: posValue(m.posA) });
  const set = (patch) => setD((c) => ({ ...c, ...patch }));
  const winner = m.result === "a" ? m.a : m.b, loser = m.result === "a" ? m.b : m.a;
  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-400">The result and the pairing are changed in the tournament itself (Rounds tab). Here you can change the heroes, the map and the HP.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="grid gap-1 text-sm text-zinc-400"><span>Hero and position of {m.a}</span>
          <div className="flex gap-2"><ImagePicker className="flex-1" options={heroOptions} value={d.heroA} onChange={(v) => set({ heroA: v })} wide={false} label="Hero" />
            <PositionPicker label={`Position of ${m.a}`} value={d.posA} onChange={(v) => set({ posA: v })} /></div></div>
        <div className="grid gap-1 text-sm text-zinc-400"><span>Hero and position of {m.b}</span>
          <div className="flex gap-2"><ImagePicker className="flex-1" options={heroOptions} value={d.heroB} onChange={(v) => set({ heroB: v })} wide={false} label="Hero" />
            <PositionPicker label={`Position of ${m.b}`} value={otherPos(d.posA)} onChange={(v) => set({ posA: otherPos(v) })} /></div></div>
        <label className="grid gap-1 text-sm text-zinc-400">Map<ImagePicker options={mapOptions} value={d.map} onChange={(v) => set({ map: v })} wide={true} label="Map" /></label>
        <label className="grid gap-1 text-sm text-zinc-400">HP left, {winner} (winner)<HpSelect label={`HP left, ${winner}`} value={d.hp} onChange={(v) => set({ hp: v })} /></label>
        <label className="grid gap-1 text-sm text-zinc-400">HP left, {loser}<HpSelect label={`HP left, ${loser}`} value={d.loserHp} onChange={(v) => set({ loserHp: v })} /></label>
      </div>
      <div className="flex gap-2"><Btn type="button" primary onClick={() => onSave(d)}>Save changes</Btn><Btn type="button" variant="ghost" onClick={onCancel}>Cancel</Btn></div>
    </div>
  );
}
