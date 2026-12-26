import { useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { tournamentList } from "@/lib/swiss/awards";
import { Btn, ConfirmButton, Field, Message, Panel } from "./ui";

/* Settings of one community (admin): name, creation date, the least number of tournaments for the play-in, delete. */
export default function CommunitySettings({ community, groups, onUpdate, onDelete, onExport, onReadImport, onImport }) {
  const [name, setName] = useState(community.name);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const apply = (patch, text) => { try { onUpdate(patch); setError(""); setSaved(text); } catch (e) { setError(e.message); setSaved(""); } };
  const fileRef = useRef(null);
  const [pending, setPending] = useState(null); // a read file waiting for the "Replace" click
  const [importError, setImportError] = useState("");
  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try { setPending(onReadImport(await file.text())); setImportError(""); } catch (err) { setPending(null); setImportError(err.message); }
  };
  const min = community.minTournaments ?? 0;
  const counts = groups.map((g) => ({ id: g.id, name: g.name, n: tournamentList(g).length }));
  return (
    <div className="space-y-5">
      <Panel className="space-y-4">
        <h3 className="font-semibold">Community</h3>
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); apply({ name }, "Name saved."); }}>
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} className="w-64 border-zinc-700 bg-zinc-950" /></Field>
          <Btn type="submit" primary disabled={!name.trim() || name.trim() === community.name}>Save name</Btn>
        </form>
        <Field label="Created on" hint="shown in the list of communities">
          <Input type="date" key={community.createdAt} defaultValue={(community.createdAt || "").slice(0, 10)} onBlur={(e) => { if (e.target.value && e.target.value !== (community.createdAt || "").slice(0, 10)) apply({ createdAt: e.target.value }, "Date saved."); }} className="w-44 border-zinc-700 bg-zinc-950" />
        </Field>
        <Message>{error}</Message>
        <Message kind="ok">{saved}</Message>
      </Panel>
      <Panel className="space-y-3">
        <h3 className="font-semibold">Play-in / Play-off requirement</h3>
        <p className="text-sm text-zinc-400">The least number of tournaments that BOTH groups of a play-in / play-off must have (tournaments and game days, as in Awards). Until then the button that starts the play-in stays disabled. 0 means no requirement.</p>
        <Field label="Least tournaments per group">
          <Input type="number" min={0} max={99} value={min} onChange={(e) => apply({ minTournaments: e.target.value === "" ? 0 : Number(e.target.value) }, "")} className="w-28 border-zinc-700 bg-zinc-950" />
        </Field>
        {counts.length > 0 && (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {counts.map((c) => (
              <li key={c.id} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${min > 0 && c.n < min ? "border-amber-400/40 bg-amber-400/10 text-amber-200" : "border-zinc-800 bg-zinc-950/60 text-zinc-200"}`}>
                <span className="mr-auto font-semibold">{c.name}</span>
                <span className="tabular-nums">{c.n}{min > 0 ? ` / ${min}` : ""}</span>
                {min > 0 && <span aria-hidden="true">{c.n >= min ? "✓" : "…"}</span>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel className="space-y-3">
        <h3 className="font-semibold">Import / export</h3>
        <p className="text-sm text-zinc-400">Everything of this community in one file: groups, tournaments, games, players and play-in / play-off. Importing a community file replaces the groups, players and play-in / play-off of this community with the ones from the file; the name, the date and the settings above stay.</p>
        <div className="flex flex-wrap items-center gap-2">
          <Btn type="button" onClick={onExport}>Export community (JSON)</Btn>
          <Btn type="button" onClick={() => fileRef.current?.click()}>Import community (JSON)</Btn>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Import community" onChange={pickFile} />
        </div>
        <Message>{importError}</Message>
        {pending && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
            <span className="mr-auto">The file has {pending.groups.length} groups, {pending.players.length} players and {pending.events.length} play-in / play-off events. Importing replaces what this community has now.</span>
            <Btn type="button" primary onClick={() => { onImport(pending); setPending(null); }}>Replace it</Btn>
            <Btn type="button" variant="ghost" onClick={() => setPending(null)}>Cancel</Btn>
          </div>
        )}
      </Panel>
      <Panel className="flex flex-wrap items-center gap-3">
        <span className="mr-auto text-sm text-zinc-400">Deleting the community removes its groups, players and play-in / play-off events.</span>
        <ConfirmButton label="Delete community" confirmLabel="Click again: delete it with its groups, players and play-offs" onConfirm={onDelete} />
      </Panel>
    </div>
  );
}
