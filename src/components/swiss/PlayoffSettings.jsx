import { useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { BRACKET_SIZES, groupPlayers, layoutPairs, hasPlayIn, playInFrom, quotaOf, tagOf } from "@/lib/swiss/knockout";
import { exportPlayoff, exportStage } from "@/lib/swiss/playoffStore";
import { SELECT, download, fileName } from "./uiHelpers";
import { Btn, ConfirmButton, Field, Message, Panel } from "./ui";

/* Settings of one play-in / play-off event: players, size of the play-off, the play-in, win counts and how the first round is crossed.
   Every change builds the stages again; games between the same two players are kept. */

const LAYOUT_TEXT = {
  cross: "Crosswise: every first-round match is one group against the other (1-8, 4-5, 3-6, 2-7 and the same the other way round), like the printed bracket.",
  sides: "Sides: the whole left half of the bracket is one group, the whole right half the other. The two groups meet in the final.",
  custom: "By hand: pick the two players of every first-round match yourself (left half first, then the right half).",
};

function PlayerList({ event, gi, onMove, onRename, onRemove, onAdd }) {
  const list = groupPlayers(event, gi);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const quota = quotaOf(event.settings), from = playInFrom(event.settings);
  const pi = hasPlayIn(event.settings, gi);
  const zone = (place) => (place <= (pi ? from - 1 : quota) ? "Direct" : pi && place <= from + 3 ? "Play-in" : "Out");
  const tone = { Direct: "text-emerald-300", "Play-in": "text-amber-300", Out: "text-zinc-500" };
  const add = (e) => { e.preventDefault(); try { onAdd(name, gi); setName(""); setError(""); } catch (err) { setError(err.message); } };
  return (
    <div className="space-y-2">
      <h4 className="flex items-center gap-2 font-semibold"><span className={`rounded px-2 py-0.5 text-sm text-white ${gi === 0 ? "bg-sky-600" : "bg-[#c25b6e]"}`}>{tagOf(event, gi)}</span><span className="text-sm font-normal text-zinc-400">{list.length} players</span></h4>
      <ul className="space-y-1">
        {list.map((p) => (
          <li key={p.id} className="grid grid-cols-[3.25rem_1fr_4rem_auto_auto] items-center gap-2 text-sm">
            <Input type="number" min={1} max={list.length} aria-label={`Place of ${p.name}`} defaultValue={p.place} key={`${p.id}-${p.place}`} className="h-8 border-zinc-700 bg-zinc-950 px-1.5 text-center"
              onBlur={(e) => { const v = Math.trunc(Number(e.target.value)); if (v >= 1 && v !== p.place) onMove(p.id, gi, v); else e.target.value = p.place; }} />
            <Input defaultValue={p.name} aria-label={`Name of place ${p.place}`} key={`${p.id}-${p.name}`} className="h-8 border-zinc-700 bg-zinc-950"
              onBlur={(e) => { if (e.target.value.trim() !== p.name) { try { onRename(p.id, e.target.value); setError(""); } catch (err) { setError(err.message); e.target.value = p.name; } } }} />
            <span className={`text-xs ${tone[zone(p.place)]}`}>{zone(p.place)}</span>
            <Btn type="button" title="Move to the other group" onClick={() => onMove(p.id, 1 - gi, 9999)}>⇄</Btn>
            <ConfirmButton label="✕" confirmLabel="Remove?" onConfirm={() => onRemove(p.id)} />
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="flex items-center gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add a player" aria-label={`New player in ${tagOf(event, gi)}`} className="h-8 max-w-56 border-zinc-700 bg-zinc-950" />
        <Btn type="submit" disabled={!name.trim()}>Add</Btn>
      </form>
      <Message>{error}</Message>
    </div>
  );
}

/* Picks for the first-round slots by hand; applied once every place is used exactly once. */
function CustomLayout({ event, onApply }) {
  const quota = quotaOf(event.settings);
  const [pairs, setPairs] = useState(() => layoutPairs(event.settings).map(([a, b]) => [{ ...a }, { ...b }]));
  const options = [0, 1].flatMap((g) => Array.from({ length: quota }, (_, i) => `${g}:${i + 1}`));
  const used = pairs.flat().map((x) => `${x.g}:${x.seed}`);
  const dup = new Set(used.filter((k, i) => used.indexOf(k) !== i));
  const valid = dup.size === 0;
  const change = (k, slot, value) => {
    const [g, seed] = value.split(":").map(Number);
    const next = pairs.map((p, i) => (i === k ? p.map((x, j) => (j === slot ? { g, seed } : x)) : p));
    setPairs(next);
    if (new Set(next.flat().map((x) => `${x.g}:${x.seed}`)).size === quota * 2) onApply(next);
  };
  const side = (k) => (k < pairs.length / 2 ? "Left" : "Right");
  return (
    <div className="space-y-2">
      <ul className="grid gap-2 sm:grid-cols-2">
        {pairs.map((p, k) => (
          <li key={k} className="flex items-center gap-2 text-sm">
            <span className="w-16 shrink-0 text-xs text-zinc-500">{side(k)} {(k % (pairs.length / 2)) + 1}</span>
            {p.map((x, slot) => (
              <select key={slot} className={`${SELECT} ${dup.has(`${x.g}:${x.seed}`) ? "border-rose-500" : ""}`} aria-label={`${side(k)} match ${(k % (pairs.length / 2)) + 1}, player ${slot + 1}`} value={`${x.g}:${x.seed}`} onChange={(e) => change(k, slot, e.target.value)}>
                {options.map((o) => { const [g, s] = o.split(":").map(Number); return <option key={o} value={o}>{tagOf(event, g)} #{s}</option>; })}
              </select>
            ))}
          </li>
        ))}
      </ul>
      {!valid && <Message>Every place must be used exactly once. Fix the red ones; the layout is applied as soon as it is right.</Message>}
    </div>
  );
}

export default function PlayoffSettings({ event, notes, onSettings, onTag, onName, onMove, onRename, onRemove, onAdd, onReset, onDelete, onImportStage, onImportEvent }) {
  const s = event.settings, quota = quotaOf(s), from = playInFrom(s);
  const fileRefs = { playin: useRef(null), playoff: useRef(null), event: useRef(null) };
  const [fileNote, setFileNote] = useState(null);
  const importStageFile = async (kind, file) => {
    try { await onImportStage(kind, await file.text()); setFileNote({ kind: "ok", text: `${kind === "playin" ? "Play-in" : "Play-off"} imported. Save the changes to keep it.` }); } catch (err) { setFileNote({ kind: "error", text: err.message }); }
  };
  const importEventFile = async (file) => {
    try { await onImportEvent(await file.text()); setFileNote({ kind: "ok", text: "Event imported: its settings, players, play-in and play-off were replaced. Save the changes to keep it." }); } catch (err) { setFileNote({ kind: "error", text: err.message }); }
  };
  const num = (key, label) => (
    <Field label={label}><Input type="number" min={1} max={5} value={s[key]} onChange={(e) => onSettings({ [key]: Number(e.target.value) })} className="h-9 w-24 border-zinc-700 bg-zinc-950" /></Field>
  );
  return (
    <div className="space-y-5">
      {notes.length > 0 && <div role="status" className="space-y-1 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">{notes.map((n) => <p key={n}>{n}</p>)}</div>}
      <Panel className="space-y-4">
        <h3 className="font-semibold">Event</h3>
        <div className="flex flex-wrap items-start gap-4">
          <Field label="Name"><Input defaultValue={event.name} key={event.name} onBlur={(e) => onName(e.target.value)} className="h-9 w-64 border-zinc-700 bg-zinc-950" /></Field>
          {[0, 1].map((gi) => (
            <Field key={gi} label={`Short name of ${event.groups[gi].name}`} hint="shown after every name, e.g. (BG)"><Input defaultValue={event.groups[gi].tag} key={event.groups[gi].tag} onBlur={(e) => onTag(gi, e.target.value)} className="h-9 w-44 border-zinc-700 bg-zinc-950" /></Field>
          ))}
        </div>
      </Panel>
      <Panel className="space-y-4">
        <h3 className="font-semibold">Format</h3>
        <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
          <Field label="Play-off size" hint={`${quota} players from each group`}>
            <select className={`${SELECT} h-9 w-36`} value={s.bracketSize} onChange={(e) => onSettings({ bracketSize: Number(e.target.value) })}>
              {BRACKET_SIZES.map((n) => <option key={n} value={n}>{n} players</option>)}
            </select>
          </Field>
          <div className="grid gap-1.5 text-sm">
            <span aria-hidden="true" className="invisible">Play-in</span>
            <label className="flex h-9 items-center gap-2 text-zinc-200"><input type="checkbox" disabled={s.bracketSize < 8} title={s.bracketSize < 8 ? "Not with 4 players" : ""} checked={s.playIn} onChange={(e) => onSettings({ playIn: e.target.checked })} className="size-4 accent-amber-400" /> Play-in</label>
            {s.bracketSize < 8 && <span className="text-xs text-zinc-500">Not with 4 players</span>}
          </div>
          {num("playInWin", "Play-in: first to (wins)")}
          {num("playOffWin", "Play-off: first to (wins)")}
          {num("finalWin", "Final: first to (wins)")}
        </div>
        <p className="text-sm text-zinc-400">
          {s.playIn
            ? `Places 1–${from - 1} of each group go straight to the play-off. Places ${from}–${from + 3} play the play-in for the last 2 spots${s.playInGroups[0] && s.playInGroups[1] ? " of each group" : ` of ${event.groups.filter((_, i) => s.playInGroups[i]).map((g) => g.tag).join("")} only (the other group has no play-in: its first ${quota} go straight to the play-off)`}. Everybody below is out.`
            : `Places 1–${quota} of each group go straight to the play-off. Everybody below is out.`}
        </p>
        <div className="space-y-2">
          <Field label="First round of the play-off">
            <select className={`${SELECT} w-72`} value={s.layout} onChange={(e) => onSettings({ layout: e.target.value, ...(e.target.value === "custom" ? { custom: layoutPairs({ ...s, layout: "cross" }) } : {}) })}>
              <option value="cross">Crosswise (group against group)</option>
              <option value="sides">Sides (one group left, the other right)</option>
              <option value="custom">By hand</option>
            </select>
          </Field>
          <p className="text-sm text-zinc-400">{LAYOUT_TEXT[s.layout]}</p>
          {s.layout === "custom" && <CustomLayout key={`${s.bracketSize}-${JSON.stringify(s.custom)}`} event={event} onApply={(custom) => onSettings({ layout: "custom", custom })} />}
        </div>
        <p className="text-xs text-zinc-500">Changing the format builds the play-in and play-off again. Games between the same two players stay; games of matches that no longer exist are lost.</p>
      </Panel>
      <Panel className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="mr-auto font-semibold">Players</h3>
          <ConfirmButton label="Read the tables of the groups again" confirmLabel="Click again: replace the players" tone="amber" onConfirm={onReset} />
        </div>
        <p className="text-sm text-zinc-400">The place is the place in the group's overall table when the event was made. Change a place to move a player up or down, ⇄ moves a player to the other group, ✕ takes him out.</p>
        <div className="grid gap-6 lg:grid-cols-2">{[0, 1].map((gi) => <PlayerList key={gi} event={event} gi={gi} onMove={onMove} onRename={onRename} onRemove={onRemove} onAdd={onAdd} />)}</div>
      </Panel>
      <Panel className="space-y-3">
        <h3 className="font-semibold">Import / export</h3>
        <p className="text-sm text-zinc-400">The whole event (settings, players, play-in and play-off with all games and dates) is one file, and the play-in and the play-off each have their own. Importing the whole event replaces everything in this event; importing a play-in or a play-off replaces only that part (its players have to be in this event). An event file can also be imported in the list of events as a new event.</p>
        <div className="flex flex-wrap items-center gap-2">
          <Btn type="button" onClick={() => download(`play-off-${fileName(event.name)}.json`, exportPlayoff({ events: [event] }, event.id), "application/json")}>Export whole event (JSON)</Btn>
          <Btn type="button" onClick={() => fileRefs.event.current?.click()}>Import whole event (JSON)</Btn>
          <input ref={fileRefs.event} type="file" accept="application/json,.json" hidden aria-label="Import whole event" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importEventFile(f); }} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {[["playin", "play-in", "Play-in"], ["playoff", "play-off", "Play-off"]].map(([kind, slug, label]) => (
            <div key={kind} className="flex flex-wrap items-center gap-2">
              <Btn type="button" disabled={!event[kind]} title={event[kind] ? "" : `There is no ${slug} yet`} onClick={() => download(`${slug}-${fileName(event.name)}.json`, exportStage(event, kind), "application/json")}>Export {slug} (JSON)</Btn>
              <Btn type="button" onClick={() => fileRefs[kind].current?.click()}>Import {slug} (JSON)</Btn>
              <input ref={fileRefs[kind]} type="file" accept="application/json,.json" hidden aria-label={`Import ${label}`} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importStageFile(kind, f); }} />
            </div>
          ))}
        </div>
        {fileNote && <Message kind={fileNote.kind}>{fileNote.text}</Message>}
      </Panel>
      <Panel className="flex flex-wrap items-center gap-3">
        <span className="mr-auto text-sm text-zinc-400">Deleting the event removes its play-in, play-off and all their games.</span>
        <ConfirmButton label="Delete event" confirmLabel="Click again to delete the event" onConfirm={onDelete} />
      </Panel>
    </div>
  );
}
