import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { usePersistedState } from "@/lib/usePersistedState";
import { createEvent } from "@/lib/swiss/knockout";
import { addEventTo, eventsOf, exportPlayoff, importPlayoff } from "@/lib/swiss/playoffStore";
import { groupStandings } from "@/lib/swiss/store";
import { tournamentList } from "@/lib/swiss/awards";
import PlayoffEvent from "./PlayoffEvent";
import { SELECT, download } from "./uiHelpers";
import { Btn, ConfirmButton, Field, Message, Panel } from "./ui";
import { fmtDate } from "./format";

/* The Play-in / Play-off section of the Swiss tool: a list of events, a form to make one from two groups, import / export.
   Everybody sees the events; only the admin (canEdit) changes them. Changes are a draft until "Save changes". */
export default function PlayoffSection({ playoff, groups, communityId, minTournaments = 0, canEdit, heroes, maps }) {
  const { data: all, dirty, status, failed, online, edit, save, discard, loadOnline } = playoff;
  const data = { ...all, events: eventsOf(all, communityId) }; // only the events of this community

  const [openId, setOpenId] = usePersistedState("swiss-open-playoff", null);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState({ kind: "ok", text: "" });
  const file = useRef(null);
  const event = data.events.find((e) => e.id === openId) ?? null;
  const tableOf = (id) => groupStandings(groups.find((g) => g.id === id) ?? { tournaments: [], matches: [] }).rows.map((r) => r.name);
  const tablesOf = (e) => Object.fromEntries(e.groups.map((g) => [g.id, tableOf(g.id)]));

  /* Both groups of an event need the least number of tournaments the community asks for before the play-in may start. */
  const requirementOf = (e) => {
    const counts = e.groups.map((g) => ({ name: g.name, n: tournamentList(groups.find((x) => x.id === g.id) ?? { tournaments: [], matches: [] }).length }));
    const ok = counts.every((c) => c.n >= minTournaments);
    return { ok, text: `Both groups need at least ${minTournaments} tournaments (${counts.map((c) => `${c.name}: ${c.n}`).join(", ")}). Change it in the Settings of the community.` };
  };
  const create = (e) => {
    e.preventDefault();
    try {
      const picked = [a, b].map((id) => groups.find((g) => g.id === id));
      const made = createEvent({ name, groups: picked.map((g) => ({ id: g.id, name: g.name })), tables: Object.fromEntries(picked.map((g) => [g.id, tableOf(g.id)])), communityId });
      edit((d) => addEventTo(d, made));
      setOpenId(made.id); setName(""); setError("");
    } catch (err) { setError(err.message); }
  };
  const importFile = async (text) => {
    try { const r = importPlayoff(all, text, communityId); edit(() => r.data); setNote({ kind: "ok", text: `Imported: ${r.imported.map((x) => x.name).join(", ")}. Save the changes to keep it.` }); } catch (err) { setNote({ kind: "error", text: err.message }); }
  };

  const bar = canEdit && dirty && (
    <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
      <span className="mr-auto">Not saved yet: your changes to the play-in / play-off are only a draft (kept in this browser) until you save them.</span>
      <Btn type="button" primary onClick={save}>Save changes</Btn>
      <ConfirmButton label="Discard changes" confirmLabel="Click again: discard all unsaved changes" onConfirm={() => { discard(); }} />
      {online && <ConfirmButton label="Load online version" confirmLabel="Click again: drop my changes and load what is saved online" onConfirm={loadOnline} />}
    </div>
  );
  const statusLine = <>
    {failed && <p role="alert" className="text-rose-300">Could not save in this browser. Use Export to keep your data.</p>}
    {status.text && <Message kind={status.kind === "error" ? "error" : "ok"}>{status.text}</Message>}
    {canEdit && online && !dirty && <div><Btn type="button" onClick={loadOnline}>Reload online version</Btn></div>}
  </>;

  if (event) {
    return (
      <div className="space-y-4">
        {bar}{statusLine}
        <PlayoffEvent key={event.id} event={event} canEdit={canEdit} edit={edit} tablesOf={tablesOf} heroes={heroes} maps={maps} requirement={minTournaments > 0 ? requirementOf(event) : null} onBack={() => setOpenId(null)} />
      </div>
    );
  }
  const ready = groups.length >= 2;
  return (
    <div className="space-y-4">
      {bar}{statusLine}
      <Panel className="space-y-3">
        <h3 className="font-semibold">Play-in and play-off ({data.events.length})</h3>
        <p className="text-sm text-zinc-400">The best players of two groups play a play-in and then a play-off. These games are separate: they never count in the overall standings of any group. Everybody can look at them; the admin enters and changes the games.</p>
        {!data.events.length && <p className="text-zinc-500">No play-in / play-off yet.</p>}
        {data.events.length > 0 && (
          <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {data.events.map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => setOpenId(e.id)} className="w-full cursor-pointer rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-left transition-colors hover:border-amber-400/60">
                  <span className="block text-base font-bold">{e.name}</span>
                  <span className="text-sm text-zinc-400">{e.groups.map((g) => g.name).join(" vs ")} · {fmtDate((e.createdAt || "").slice(0, 10))} · {e.playoff ? "play-off" : e.playin ? "play-in" : "not started"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Btn type="button" onClick={() => file.current?.click()}>Import (JSON)</Btn>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importFile(await f.text()); }} />
            {data.events.length > 0 && <Btn type="button" onClick={() => download("swiss-play-off.json", exportPlayoff(data), "application/json")}>Export all (JSON)</Btn>}
            <Message kind={note.kind}>{note.text}</Message>
          </div>
        )}
      </Panel>
      {canEdit && (
        <Panel className="space-y-3">
          <h3 className="font-semibold">New play-in / play-off</h3>
          {!ready ? <p className="text-sm text-amber-300">You need at least two groups in this community to start a play-in / play-off.</p> : (
            <form onSubmit={create} className="flex flex-wrap items-end gap-3">
              <Field label="Name"><Input value={name} placeholder="e.g. Play-off 2026" onChange={(e) => setName(e.target.value)} className="w-56 border-zinc-700 bg-zinc-950" /></Field>
              {[["First group", a, setA, b], ["Second group", b, setB, a]].map(([label, value, set, other]) => (
                <Field key={label} label={label}>
                  <select className={`${SELECT} w-52`} value={value} onChange={(e) => set(e.target.value)}>
                    <option value="">— pick a group —</option>
                    {groups.filter((g) => g.id !== other).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                </Field>
              ))}
              <Btn type="submit" primary disabled={!a || !b}><Plus className="size-4" aria-hidden="true" /> Create</Btn>
              <Message>{error}</Message>
            </form>
          )}
          <p className="text-xs text-zinc-500">The players and their places are taken from the overall standings of the two groups. After that you can change players, the size of the play-off, the play-in and the crossing in the Settings of the event.</p>
        </Panel>
      )}
    </div>
  );
}
