import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { friendlyMatchesCsv, groupGames } from "@/lib/swiss/store";
import MatchForm from "./MatchForm";
import PairingEditor from "./PairingEditor";
import { GameLine, MapTag } from "./matchParts";
import { Btn, ConfirmButton, Field, Panel } from "./ui";

import { download, fileName } from "@/components/swiss/uiHelpers";
import { fmtDate } from "@/components/swiss/format";
function MatchRow({ g, hero, mapOf, onEdit, onDelete }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-3 sm:px-4 lg:grid-cols-[7rem_minmax(0,1fr)_12.5rem_auto]">
      <span className="text-base tabular-nums text-zinc-400">
        {fmtDate(g.date)}
        {g.kind === "tournament" && <span className="mt-0.5 block text-xs text-amber-300/80">{g.label}</span>}
      </span>
      <span className="col-span-2 lg:col-span-1"><GameLine m={g.m} hero={hero} /></span>
      <span className="col-span-2 border-t border-zinc-800 pt-2 text-sm text-zinc-300 lg:col-span-1 lg:border-0 lg:pt-0">{g.m.map && <MapTag map={mapOf(g.m.map)} id={g.m.map} />}</span>
      <span className="col-start-2 row-start-1 flex gap-2 lg:col-start-auto lg:row-start-auto lg:justify-end">
        <Btn type="button" onClick={onEdit}>{g.kind === "match" ? "Edit" : "Edit details"}</Btn>
        {g.kind === "match" && <ConfirmButton label="Delete" confirmLabel="Click again to delete" onConfirm={onDelete} />}
      </span>
    </li>
  );
}

const PAGE_SIZE = 20;

function Pager({ page, pages, onPage }) {
  if (pages <= 1) return null;
  // first, last, and two pages around the current one; gaps shown as "…"
  const nums = [...new Set([1, pages, page - 2, page - 1, page, page + 1, page + 2].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);
  const items = [];
  nums.forEach((n, i) => { if (i && n - nums[i - 1] > 1) items.push(`gap${n}`); items.push(n); });
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-center gap-1.5 py-2">
      <Btn type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Btn>
      {items.map((n) => typeof n === "string"
        ? <span key={n} className="px-1 text-zinc-500" aria-hidden="true">…</span>
        : <button key={n} type="button" onClick={() => onPage(n)} aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined}
            className={`min-w-9 rounded-lg border px-2.5 py-1.5 text-sm font-semibold ${n === page ? "border-amber-400 bg-amber-400 text-zinc-950" : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-amber-400/60"}`}>{n}</button>)}
      <Btn type="button" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Btn>
    </nav>
  );
}

/* Games played outside any tournament. They count in the overall standings of the group. */
export default function MatchesTab({ group, known, heroes, maps, onAdd, onUpdate, onDelete, onUpdatePairing, onPoints, children }) {
  const [editing, setEditing] = useState(null);
  const [saved, setSaved] = useState("");
  const heroName = (slug) => heroes.find((h) => h.slug === slug)?.name ?? slug;
  const hero = (slug) => heroes.find((h) => h.slug === slug);
  const mapOf = (id) => maps.find((x) => x.id === id);
  const mapName = (id) => maps.find((x) => x.id === id)?.name ?? id;
  const heroOptions = useMemo(() => [<option key="" value="">— hero —</option>, ...heroes.map((h) => <option key={h.slug} value={h.slug}>{h.parent ? `↳ ${h.name}` : h.name}</option>)], [heroes]);
  const mapOptions = useMemo(() => [<option key="" value="">— map —</option>, ...maps.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)], [maps]);
  const list = useMemo(() => groupGames(group), [group]);
  const outside = group.matches.length;
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(page, pages); // stays valid after deletes
  const visible = list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const pts = group.matchPoints;
  const number = (key) => (e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0) onPoints({ ...pts, [key]: v }); };
  const names = (m) => `${m.a} vs ${m.b}`;
  return (
    <div className="space-y-6">
      <Panel className="space-y-3">
        <h3 className="font-semibold">Record a game</h3>
        <p className="text-sm text-zinc-400">A game between two players that is not part of a tournament. It is added to the overall standings of this group right away.</p>
        <MatchForm known={known} heroes={heroes} heroOptions={heroOptions} mapOptions={mapOptions} submitLabel="Add game"
          onSubmit={(m) => { setSaved(""); onAdd(m); setSaved(`Saved: ${m.result === "a" ? m.a : m.b} beat ${m.result === "a" ? m.b : m.a}. The overall standings are updated below.`); }} />
        {saved && <p role="status" className="text-sm text-emerald-300">{saved}</p>}
      </Panel>

      <section className="space-y-2" aria-label="Overall standings">
        <h3 className="text-lg font-bold">Overall standings</h3>
        {children}
      </section>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-auto text-lg font-bold">All games ({list.length})</h3>
          <Btn type="button" disabled={!group.matches.length} onClick={() => download(`${fileName(group.name)}-games.csv`, friendlyMatchesCsv(group, { heroName, mapName }))}>Games CSV (outside tournaments)</Btn>
        </div>
        <p className="text-sm text-zinc-400">{outside} outside tournaments and {list.length - outside} from the tournaments of this group (every game with a result is listed here automatically).</p>
        {!list.length && <p className="text-zinc-400">No games recorded yet.</p>}
        <ul className="space-y-2">
          {visible.map((g) => {
            if (editing !== g.key) return <MatchRow key={g.key} g={g} hero={hero} mapOf={mapOf} onEdit={() => { setEditing(g.key); setSaved(""); }} onDelete={() => { onDelete(g.id); setSaved(`Deleted ${names(g.m)}.`); }} />;
            return (
              <li key={g.key} className="rounded-xl border border-amber-400/40 bg-zinc-900 p-4">
                {g.kind === "match" ? (
                  <MatchForm initial={group.matches.find((x) => x.id === g.id)} known={known} heroes={heroes} heroOptions={heroOptions} mapOptions={mapOptions} submitLabel="Save changes" onCancel={() => setEditing(null)}
                    onSubmit={(next) => { onUpdate(g.id, next); setEditing(null); setSaved(`Saved changes to ${names(next)}.`); }} />
                ) : (
                  <PairingEditor m={g.m} heroOptions={heroOptions} mapOptions={mapOptions} onCancel={() => setEditing(null)}
                    onSave={(d) => { onUpdatePairing(g.tournamentId, g.id, d); setEditing(null); setSaved(`Saved details of ${names(g.m)}.`); }} />
                )}
              </li>
            );
          })}
        </ul>
        {list.length > 0 && <p className="text-center text-sm text-zinc-500">Games {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, list.length)} of {list.length}</p>}
        <Pager page={current} pages={pages} onPage={(n) => { setPage(n); setEditing(null); }} />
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
