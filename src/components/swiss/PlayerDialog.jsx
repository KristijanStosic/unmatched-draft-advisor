import { heroPickerOptions, mapPickerOptions } from "@/lib/pickerOptions";
import ImagePicker from "@/components/ImagePicker";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { playerGames } from "@/lib/swiss/store";
import MatchForm from "./MatchForm";
import { HpSelect, MapTag, PositionPicker, Side, Versus } from "./matchParts";
import { otherPos } from "@/lib/swiss/store";
import { Btn, ConfirmButton, Message } from "./ui";

import { fmtDate } from "@/components/swiss/format";
/* Heroes, map and HP of one tournament game, seen from the player of the dialog. */
function PairingEditor({ g, name, heroOptions, mapOptions, onSave, onCancel }) {
  const [d, setD] = useState({ own: g.own.hero, other: g.other.hero, map: g.map, ownHp: g.own.hp, otherHp: g.other.hp, ownPos: g.own.pos ?? "", won: g.won });
  const set = (patch) => setD((c) => ({ ...c, ...patch }));
  const save = () => {
    const a = g.isA ? { hero: d.own, hp: d.ownHp } : { hero: d.other, hp: d.otherHp }, b = g.isA ? { hero: d.other, hp: d.otherHp } : { hero: d.own, hp: d.ownHp };
    onSave({ result: d.won === g.isA ? "a" : "b", heroA: a.hero, heroB: b.hero, posA: g.isA ? d.ownPos : otherPos(d.ownPos), map: d.map, hp: d.won ? d.ownHp : d.otherHp, loserHp: d.won ? d.otherHp : d.ownHp });
  };
  return (
    <div className="space-y-3">
      <p className="text-xs text-zinc-400">Here you can change the winner, the heroes, the map and the HP. A changed winner is also changed in that tournament round, and the standings follow. The pairing itself is changed in the tournament (Rounds tab).</p>
      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400"><span>Winner</span>
        {[[true, name], [false, g.opponent]].map(([own, who]) => (
          <Btn key={who} type="button" selected={d.won === own} aria-pressed={d.won === own} onClick={() => set({ won: own })}>{d.won === own ? "✓ " : ""}{who}</Btn>
        ))}</div>
      <div className="grid items-start gap-3 sm:grid-cols-3">
        <div className="grid gap-1 text-xs text-zinc-400"><span>Hero and position of {name}</span>
          <div className="grid gap-2"><ImagePicker options={heroOptions} value={d.own} onChange={(v) => set({ own: v })} wide={false} label="Hero" />
            <PositionPicker label={`Position of ${name}`} value={d.ownPos} onChange={(v) => set({ ownPos: v })} /></div></div>
        <div className="grid gap-1 text-xs text-zinc-400"><span>Hero and position of {g.opponent}</span>
          <div className="grid gap-2"><ImagePicker options={heroOptions} value={d.other} onChange={(v) => set({ other: v })} wide={false} label="Hero" />
            <PositionPicker label={`Position of ${g.opponent}`} value={otherPos(d.ownPos)} onChange={(v) => set({ ownPos: otherPos(v) })} /></div></div>
        <label className="grid gap-1 text-xs text-zinc-400">Map<ImagePicker options={mapOptions} value={d.map} onChange={(v) => set({ map: v })} wide={true} label="Map" /></label>
        <label className="grid gap-1 text-xs text-zinc-400">HP left, {name}<HpSelect label={`HP left, ${name}`} value={d.ownHp} onChange={(v) => set({ ownHp: v })} /></label>
        <label className="grid gap-1 text-xs text-zinc-400">HP left, {g.opponent}<HpSelect label={`HP left, ${g.opponent}`} value={d.otherHp} onChange={(v) => set({ otherHp: v })} /></label>
      </div>
      <div className="flex gap-2"><Btn type="button" primary onClick={save}>Save changes</Btn><Btn type="button" variant="ghost" onClick={onCancel}>Cancel</Btn></div>
    </div>
  );
}

/* All the games of one player against everybody: games outside tournaments (edit, delete) and tournament games (edit details). Also renames the player. */
export default function PlayerDialog({ group, canEdit = true, name, known, heroes, maps, onClose, onRename, onUpdateMatch, onDeleteMatch, onUpdatePairing }) {
  const [editing, setEditing] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [error, setError] = useState("");
  const games = useMemo(() => (name ? playerGames(group, name) : []), [group, name]);
  const hero = (slug) => heroes.find((h) => h.slug === slug);
  const heroOptions = useMemo(() => heroPickerOptions(heroes), [heroes]);
  const mapOptions = useMemo(() => mapPickerOptions(maps), [maps]);
  const wins = games.filter((g) => g.won).length;
  const guard = (fn) => { try { fn(); setError(""); } catch (e) { setError(e.message); } };
  const close = () => { setEditing(null); setRenaming(null); setError(""); onClose(); };
  return (
    <Dialog open={Boolean(name)} onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="max-h-[94dvh] w-[calc(100vw-1rem)] max-w-6xl overflow-y-auto border border-zinc-800 bg-zinc-900 text-base text-zinc-100 sm:max-w-6xl">
        <DialogHeader>
          {renaming === null ? (
            <div className="flex flex-wrap items-center gap-2 pr-8">
              <DialogTitle className="text-2xl font-bold">{name}</DialogTitle>
              {canEdit && <Btn type="button" onClick={() => { setRenaming(name); setError(""); }}>Rename</Btn>}
            </div>
          ) : (
            <form className="flex flex-wrap items-center gap-2 pr-8" onSubmit={(e) => { e.preventDefault(); guard(() => { onRename(name, renaming); setRenaming(null); }); }}>
              <DialogTitle className="sr-only">Rename {name}</DialogTitle>
              <Input autoFocus aria-label="Player name" value={renaming} onChange={(e) => setRenaming(e.target.value)} className="w-56 border-zinc-700 bg-zinc-950" />
              <Btn type="submit" primary>Save name</Btn>
              <Btn type="button" variant="ghost" onClick={() => { setRenaming(null); setError(""); }}>Cancel</Btn>
            </form>
          )}
          <DialogDescription className="text-base text-zinc-400">{games.length ? `${games.length} games: ${wins} won, ${games.length - wins} lost.` : "No games yet."} {canEdit ? " The name changes in every tournament and game of this group." : ""}</DialogDescription>
          <Message>{error}</Message>
        </DialogHeader>
        <ul className="space-y-2">
          {games.map((g) => {
            const key = `${g.kind}-${g.id}`;
            return (
              <li key={key} className={`rounded-lg border px-3 py-3 sm:px-4 ${editing === key ? "border-amber-400/40" : "border-zinc-800"} bg-zinc-950/60`}>
                {editing === key && g.kind === "match" ? (
                  <MatchForm initial={g.match} known={known} heroes={heroes} heroOptions={heroOptions} mapOptions={mapOptions} submitLabel="Save changes" onCancel={() => setEditing(null)}
                    onSubmit={(next) => { onUpdateMatch(g.id, next); setEditing(null); }} />
                ) : editing === key ? (
                  <PairingEditor g={g} name={name} hero={hero} heroOptions={heroOptions} mapOptions={mapOptions} onCancel={() => setEditing(null)} onSave={(d) => guard(() => { onUpdatePairing(g.tournamentId, g.id, d); setEditing(null); })} />
                ) : (
                  <div className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 text-base lg:grid-cols-[2rem_minmax(0,1fr)_7.5rem_12.5rem_auto] lg:gap-x-4">
                    <span className={`inline-flex size-7 shrink-0 items-center justify-center rounded text-sm font-bold ${g.won ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`} title={g.won ? "Won" : "Lost"}>{g.won ? "W" : "L"}</span>
                    <span className="col-span-3 row-start-2 lg:col-span-1 lg:col-start-2 lg:row-start-auto"><Versus left={<Side name={name} hero={hero(g.own.hero)} hp={g.own.hp} pos={g.own.pos} winner={g.won} />} right={<Side name={g.opponent} hero={hero(g.other.hero)} hp={g.other.hp} pos={g.other.pos} winner={!g.won} />} /></span>
                    <span className="col-start-2 row-start-1 text-sm text-zinc-400 lg:col-start-auto lg:row-start-auto">{g.kind === "match" ? fmtDate(g.date) : <>{fmtDate(g.date)}<span className="mt-0.5 block text-xs text-amber-300/80">{g.tournament}</span><span className="block text-xs">{g.round}</span></>}</span>
                    <span className="col-span-3 row-start-3 border-t border-zinc-800 pt-2 text-sm text-zinc-300 lg:col-span-1 lg:row-start-auto lg:border-0 lg:pt-0">{g.map && <MapTag map={maps.find((x) => x.id === g.map)} id={g.map} />}</span>
                    {canEdit ? (
                      <span className="col-start-3 row-start-1 flex gap-2 lg:col-start-auto lg:row-start-auto lg:justify-end">
                        <Btn type="button" onClick={() => setEditing(key)}>Edit</Btn>
                        {g.kind === "match" && <ConfirmButton label="Delete" confirmLabel="Click again to delete" onConfirm={() => onDeleteMatch(g.id)} />}
                      </span>
                    ) : <span className="hidden lg:block" />}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
