import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import "./RandomMapGenerator.css";
import maps from "@/data/maps.json";
import {
  generateTables,
  sampleMaps,
  validateMapSettings,
} from "@/lib/randomMaps";

const GENERATE_MS = 700; // how long the "shuffling" loader is shown
const REROLL_MS = 650;

// Placeholder figures shown while maps are being drawn.
function SkeletonTable({ label, count }) {
  return (
    <div className="map-generator-maps" aria-hidden="true">
      {Array.from({ length: Math.min(count, 6) }, (_, i) => (
        <div key={i} className="map-skeleton overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950" style={{ animationDelay: `${i * 90}ms` }}>
          <div className="map-skeleton-shimmer h-40" />
          <div className="map-skeleton-shimmer m-3 mx-auto h-4 w-2/3 rounded" />
        </div>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export default function RandomMapGenerator() {
  const [tableCount, setTableCount] = useState("4");
  const [mapsPerTable, setMapsPerTable] = useState("1");
  const [tables, setTables] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [rerolling, setRerolling] = useState(null); // index of the table being rerolled
  const timers = useRef(new Set());
  const later = (fn, ms) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  };
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);
  const error = validateMapSettings(
    Number(tableCount),
    Number(mapsPerTable),
    maps.length,
  );
  const stale =
    !generating &&
    tables.length > 0 &&
    (tables.length !== Number(tableCount) ||
      tables[0].length !== Number(mapsPerTable));

  return (
    <section className="space-y-6">
      <form
        className="map-generator-controls rounded-xl border border-zinc-800 bg-zinc-900 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (error || generating) return;
          const tablesWanted = Number(tableCount);
          const perTable = Number(mapsPerTable);
          setRerolling(null);
          setGenerating(true);
          later(() => {
            setTables(generateTables(maps, tablesWanted, perTable));
            setGenerating(false);
          }, GENERATE_MS);
        }}
      >
        <label className="map-generator-field text-sm">
          Number of tables
          <Input
            className="h-10 w-full border-zinc-700 bg-zinc-950 px-3"
            type="number"
            min="1"
            max="100"
            step="1"
            required
            value={tableCount}
            onChange={(e) => setTableCount(e.target.value)}
            aria-describedby="map-settings-status"
          />
        </label>
        <label className="map-generator-field text-sm">
          Maps per table
          <Input
            className="h-10 w-full border-zinc-700 bg-zinc-950 px-3"
            type="number"
            min="1"
            max={maps.length}
            step="1"
            required
            value={mapsPerTable}
            onChange={(e) => setMapsPerTable(e.target.value)}
            aria-describedby="map-settings-status"
          />
        </label>
        <Button type="submit" variant="default" size="lg" className="h-10 cursor-pointer border border-amber-400 bg-amber-400 px-6 font-semibold text-zinc-950 shadow-sm hover:bg-amber-300 focus-visible:ring-amber-400 disabled:opacity-50" disabled={!!error || generating} aria-busy={generating}>
          {generating ? (
            <><span className="map-spinner mr-2" aria-hidden="true" /> Generating…</>
          ) : (
            "Generate"
          )}
        </Button>
        <p className="map-generator-hint text-sm text-zinc-400">
          {maps.length} maps available · No duplicates within a table
        </p>
      </form>
      <div id="map-settings-status">
        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
        {stale && (
          <p className="text-sm text-amber-300">
            Settings changed. Use Generate to apply them to every table.
          </p>
        )}
      </div>
      <div aria-live="polite" className="map-generator-tables">
        {generating && (
          <div role="status" className="map-generator-loading rounded-xl border border-amber-400/40 bg-zinc-900/70 p-6 text-center">
            <span className="map-spinner map-spinner-lg" aria-hidden="true" />
            <p className="mt-3 font-semibold text-amber-300">Shuffling the maps…</p>
            <p className="text-sm text-zinc-400">
              Drawing {Number(tableCount) * Number(mapsPerTable)} maps from {maps.length}
            </p>
          </div>
        )}
        {generating &&
          Array.from({ length: Math.min(Number(tableCount) || 1, 4) }, (_, i) => (
            <article key={`skeleton-${i}`} className="min-w-0 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="text-lg font-bold">Table {i + 1}</h3>
              </div>
              <SkeletonTable label="Loading maps" count={Number(mapsPerTable) || 1} />
            </article>
          ))}
        {!generating && !tables.length && (
          <p className="map-generator-empty rounded-xl border border-dashed border-zinc-800 p-8 text-center text-zinc-400">
            Choose your settings and press Generate.
          </p>
        )}
        {!generating && tables.map((table, index) => (
          <article
            key={index}
            className="map-generator-table min-w-0 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4"
            style={{ animationDelay: `${index * 80}ms` }}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-lg font-bold">Table {index + 1}</h3>
              <Button
                size="sm"
                variant="outline"
                className="cursor-pointer border-zinc-600 bg-zinc-800 text-zinc-100 hover:bg-zinc-700"
                aria-label={`Reroll Table ${index + 1}`}
                disabled={rerolling !== null}
                onClick={() => {
                  setRerolling(index);
                  later(() => {
                    setTables((old) =>
                      old.map((row, i) =>
                        i === index ? sampleMaps(maps, row.length) : row,
                      ),
                    );
                    setRerolling(null);
                  }, REROLL_MS);
                }}
              >
                {rerolling === index ? "Rerolling…" : "Reroll"}
              </Button>
            </div>
            {rerolling === index ? (
              <div role="status">
                <SkeletonTable label="Rerolling maps" count={table.length} />
              </div>
            ) : (
            <div className="map-generator-maps">
              {table.map((map, mapIndex) => (
                <figure
                  key={map.id}
                  className="map-generator-reveal m-0 min-w-0 overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950"
                  style={{ animationDelay: `${mapIndex * 120}ms` }}
                >
                  <div className="map-generator-image">
                  <img
                    src={`${import.meta.env.BASE_URL}data/maps/${map.file}`}
                    alt={map.name}
                    loading="lazy"
                    className="h-full w-full object-contain rounded-md"
                    onError={(event) => { event.currentTarget.parentElement.hidden = true; }}
                  />
                  </div>
                  <figcaption className="map-generator-caption border-t border-zinc-800 p-3 text-center text-sm font-semibold">
                    {map.name}
                  </figcaption>
                </figure>
              ))}
            </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
