import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Btn, ConfirmButton, FileButton, Message, Panel } from "./ui";

/* The saved list of players: add a name before any game exists, rename it (everywhere) or remove it from the list. */
export default function PlayersPanel({ players, stats = new Map(), missing = 0, onSync, onAdd, onRename, onDelete, onExport, onImport }) {
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(null); // { id, value }
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const guard = (fn) => { try { fn(); setError(""); return true; } catch (e) { setError(e.message); return false; } };
  const sorted = [...players].sort((a, b) => a.name.localeCompare(b.name));
  const shown = sorted.filter((p) => p.name.toLowerCase().includes(filter.trim().toLowerCase()));
  return (
    <Panel className="space-y-3">
      <h3 className="font-semibold">Players ({players.length})</h3>
      <p className="text-sm text-zinc-400">Add players here without any tournament. You can pick them in games and tournaments (also one-day ones). Renaming changes the name everywhere; removing only takes it off this list.</p>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (guard(() => onAdd(name))) setName(""); }}>
        <label className="grid gap-1.5 text-sm text-zinc-300">New player
          <Input value={name} placeholder="Player name" onChange={(e) => setName(e.target.value)} className="w-64 border-zinc-700 bg-zinc-950" /></label>
        <Btn type="submit" disabled={!name.trim()}>Add player</Btn>
        {players.length > 8 && <Input aria-label="Find a player" placeholder="Find a player…" value={filter} onChange={(e) => setFilter(e.target.value)} className="ml-auto max-w-48 border-zinc-700 bg-zinc-950" />}
      </form>
      {missing > 0 && (
        <p className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
          {missing} {missing === 1 ? "player who played" : "players who played"} before {missing === 1 ? "is" : "are"} not on this list yet.
          <Btn type="button" onClick={() => guard(onSync)}>Add them to the list</Btn>
        </p>
      )}
      {(onExport || onImport) && (
        <div className="flex flex-wrap items-center gap-2">
          {onExport && <Btn type="button" disabled={!players.length} onClick={onExport}>Export players (JSON)</Btn>}
          {onImport && <FileButton label="Import players (JSON)" title="Adds the players from a players file that are not on the list yet" onText={(text) => guard(() => onImport(text))} />}
        </div>
      )}
      <Message>{error}</Message>
      {!players.length && <p className="text-sm text-zinc-500">No saved players yet.</p>}
      <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2">
            {editing?.id === p.id ? (
              <form className="flex min-w-0 flex-1 items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (guard(() => onRename(p.id, editing.value))) setEditing(null); }}>
                <Input autoFocus aria-label={`New name for ${p.name}`} value={editing.value} onChange={(e) => setEditing({ id: p.id, value: e.target.value })} className="min-w-0 flex-1 border-zinc-700 bg-zinc-950" />
                <Btn type="submit" primary>Save</Btn>
                <Btn type="button" variant="ghost" onClick={() => { setEditing(null); setError(""); }}>Cancel</Btn>
              </form>
            ) : (
              <>
                <span className="min-w-0 flex-1 truncate text-base font-semibold" title={p.name}>{p.name}
                  {stats.get(p.name.toLowerCase()) && <span className="ml-2 text-sm font-normal text-zinc-500">{stats.get(p.name.toLowerCase()).games} games</span>}</span>
                <Btn type="button" onClick={() => { setEditing({ id: p.id, value: p.name }); setError(""); }}>Edit</Btn>
                <ConfirmButton label="Delete" confirmLabel="Click again to delete" onConfirm={() => guard(() => onDelete(p.id))} />
              </>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
