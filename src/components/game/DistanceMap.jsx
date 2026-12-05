import { useMemo, useState } from "react";
import { stepDistances, withOverrides } from "@/lib/mapGraph";
import overrides from "@/data/mapGraphOverrides.json";
import { BASE } from "./data";

/** The map picture with start spaces (children) and, when the map graph is known, hover distances to every space. */
export default function DistanceMap({ map, graph: baseGraph, children }) {
  const [hover, setHover] = useState(null);
  const [pinned, setPinned] = useState(null);
  const graph = useMemo(() => withOverrides(baseGraph, overrides[map.id]), [baseGraph, map.id]);
  const steps = useMemo(() => (graph ? stepDistances(graph) : null), [graph]);

  const frame = (inner) => (
    <div className="relative overflow-hidden rounded-2xl border-4 border-black bg-black shadow-xl shadow-black/40" style={{ aspectRatio: `${map.width} / ${map.height}` }}>
      <img src={`${BASE}maps/${map.file}`} alt={`${map.title} map`} className="block w-full" />
      {inner}
    </div>
  );
  if (!steps) {
    return (
      <>
        {frame(children)}
        <p className="text-sm text-zinc-500">Distances are not available for this map yet.</p>
      </>
    );
  }

  const origin = hover ?? pinned;
  const pct = (v, total) => `${(v / total) * 100}%`;
  
  return (
    <>
      <p className="text-sm text-zinc-400" aria-live="polite">Hover (or tap) a space to see how many steps it is to every other space.</p>
      {frame(
        <>
          <div className={origin != null ? "opacity-25 transition-opacity" : "transition-opacity"}>{children}</div>
          {graph.nodes.map(([x, y, r = 60], i) => {
            const isOrigin = origin === i;
            const v = origin != null && !isOrigin ? steps[origin][i] : null;
            return (
              <button
                key={i}
                type="button"
                aria-label={`Space ${i + 1}${v != null ? `, distance ${v}` : ""}`}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => setPinned((p) => (p === i ? null : i))}
                className={`absolute grid -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full outline-none transition ${isOrigin ? "ring-[7px] ring-amber-400" : "hover:ring-[7px] hover:ring-amber-400 focus-visible:ring-[7px] focus-visible:ring-amber-400"}`}
                style={{ left: pct(x, map.width), top: pct(y, map.height), width: pct(2 * (r + 3), map.width), aspectRatio: "1" }}
              >
                {v != null && (
                  <span className="grid size-[1.9rem] place-items-center rounded-full border-2 border-zinc-400 bg-zinc-100 text-base font-black leading-none text-black shadow-lg shadow-black/50 sm:size-10 sm:text-xl">
                    {Number.isFinite(v) ? v : "–"}
                  </span>
                )}
              </button>
            );
          })}
        </>,
      )}
    </>
  );
}
