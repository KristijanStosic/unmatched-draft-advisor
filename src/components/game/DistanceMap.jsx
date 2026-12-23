import { useMemo, useState } from "react";
import { Crosshair, Swords } from "lucide-react";
import { mapSpaces, zoneLabel } from "@/lib/mapSpaces";
import { usePersistedState } from "@/lib/usePersistedState";
import { BASE } from "./data";

function Toggle({ on, onChange, tone, icon: Icon, children }) {
  const colors = on ? (tone === "melee" ? "border-red-400 bg-red-500/20 text-red-200" : "border-sky-400 bg-sky-500/20 text-sky-200") : "border-zinc-700 bg-zinc-900/70 text-zinc-300 hover:border-zinc-500";
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-bold transition ${colors}`}>
      <Icon className="size-4" aria-hidden="true" />
      {children}
    </button>
  );
}

/**
 * The map picture with its start spaces. Hover (or tap) a space to see how far every other space is;
 * the switches light up the melee ("move") center and the ranged center. Circles come from src/data/mapSpaces.json,
 * in the coordinates of the original board picture, so the marks sit exactly on the printed circles.
 */
export default function DistanceMap({ map, spots = [] }) {
  const model = useMemo(() => mapSpaces(map.id), [map.id]);
  const [hover, setHover] = useState(null);
  const [pinned, setPinned] = useState(null);
  const [showMelee, setShowMelee] = usePersistedState("map-show-melee", false);
  const [showRanged, setShowRanged] = usePersistedState("map-show-ranged", false);
  const [pinnedZone, setZone] = useState(null);
  const [hoverZone, setHoverZone] = useState(null);
  const zone = hoverZone ?? pinnedZone;
  const pct = (v, total) => `${(v / total) * 100}%`;
  const origin = hover ?? pinned;
  const active = origin != null && model;

  return (
    <div className="space-y-3">
      {model && (
        <div className="flex flex-wrap items-center gap-2">
          <Toggle on={showMelee} onChange={setShowMelee} tone="melee" icon={Swords}>Melee center</Toggle>
          <Toggle on={showRanged} onChange={setShowRanged} tone="ranged" icon={Crosshair}>Ranged center</Toggle>
        </div>
      )}
      {model && (
        <div className="flex flex-wrap justify-center gap-2.5" role="group" aria-label="Zones">
          {Object.keys(model.zones).map((z) => (
            <button key={z} type="button" aria-pressed={pinnedZone === z} aria-label={`Highlight ${zoneLabel(z)}`} title={zoneLabel(z)} onMouseEnter={() => setHoverZone(z)} onMouseLeave={() => setHoverZone(null)} onFocus={() => setHoverZone(z)} onBlur={() => setHoverZone(null)} onClick={() => setZone((cur) => (cur === z ? null : z))} className={`size-9 cursor-pointer rounded-full border-2 transition sm:size-10 ${zone === z ? "scale-110 border-white ring-4 ring-white/40" : "border-black/60 hover:scale-110 hover:border-white/80"}`} style={{ background: model.zoneColors[z] }} />
          ))}
        </div>
      )}
      <div className="overflow-hidden rounded-2xl border-4 border-black bg-black shadow-xl shadow-black/40">
      <div className="relative" style={{ aspectRatio: `${map.width} / ${map.height}` }}>
        <img src={`${BASE}maps/${map.file}`} alt={`${map.title} map`} className="block size-full" />
        <div className={`pointer-events-none transition-opacity ${active ? "opacity-25" : ""}`}>
          {spots.map((s) => (
            <span key={s.label} className={`absolute grid size-[4.5%] min-h-6 min-w-6 -translate-x-1/2 -translate-y-1/2 rotate-45 place-items-center border-2 border-white shadow-lg ${s.villain ? "bg-fuchsia-600" : "bg-emerald-500"}`} style={{ left: pct(s.x, map.width), top: pct(s.y, map.height) }}>
              <span className="-rotate-45 text-sm font-black text-white">{s.label}</span>
            </span>
          ))}
        </div>
        {model && (
          <svg viewBox={`0 0 ${model.width} ${model.height}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" role="group" aria-label={`${map.title} spaces`}>
            {zone && model.spaces.map((s) => {
              const inZone = s.zones.includes(zone);
              const color = model.zoneColors[zone];
              return (
                <g key={`z${s.n}`} pointerEvents="none">
                  {!inZone && <circle cx={s.x} cy={s.y} r={model.radius + 2} fill="#000" fillOpacity="0.6" />}
                  {inZone && (
                    <>
                      <circle cx={s.x} cy={s.y} r={model.radius + 5} fill="none" stroke="#000" strokeWidth="15" />
                      <circle cx={s.x} cy={s.y} r={model.radius + 5} fill="none" stroke={color} strokeWidth="8" />
                    </>
                  )}
                </g>
              );
            })}
            {model.spaces.map((s) => {
              const melee = showMelee && model.meleeCenter.includes(s.n);
              const rangedHere = showRanged && model.rangedCenter.includes(s.n);
              if (!melee && !rangedHere) return null;
              const both = melee && rangedHere;
              const R = model.radius;
              const ring = (r, color) => (
                <>
                  <circle cx={s.x} cy={s.y} r={r} fill="none" stroke="#000" strokeWidth="15" />
                  <circle cx={s.x} cy={s.y} r={r} fill="none" stroke={color} strokeWidth="8" />
                </>
              );
              const dx = both ? 26 : 0;
              return (
                <g key={`c${s.n}`} pointerEvents="none">
                  <circle cx={s.x} cy={s.y} r={R} fill="#000" fillOpacity="0.5" />
                  {melee && ring(R + 5, "#f87171")}
                  {rangedHere && ring(R + (melee ? 19 : 5), "#38bdf8")}
                  {melee && (
                    <g transform={`translate(${s.x - dx} ${s.y})`} stroke="#fca5a5" strokeWidth="6" strokeLinejoin="round" fill="none">
                      <path d="M0 -26 L23 -13 L23 13 L0 26 L-23 13 L-23 -13 Z" fill="#7f1d1d" fillOpacity="0.8" />
                      <path d="M0 0 L23 -13 M0 0 L-23 -13 M0 0 L0 26" />
                    </g>
                  )}
                  {rangedHere && (
                    <g transform={`translate(${s.x + dx} ${s.y})`} stroke="#7dd3fc" strokeWidth="6" strokeLinecap="round" fill="none">
                      <circle r="17" />
                      <path d="M0 -29 V-9 M0 9 V29 M-29 0 H-9 M9 0 H29" />
                    </g>
                  )}
                </g>
              );
            })}
            {model.spaces.map((s) => {
              const isOrigin = origin === s.n;
              const v = active && !isOrigin ? (model.steps(origin, s.n)) : null;
              return (
                <g
                  key={s.n}
                  role="button"
                  tabIndex={0}
                  aria-label={`Space ${s.n}${v != null ? `, distance ${Number.isFinite(v) ? v : "none"}` : ""}`}
                  aria-pressed={pinned === s.n}
                  className="cursor-pointer outline-none"
                  onMouseEnter={() => setHover(s.n)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(s.n)}
                  onBlur={() => setHover(null)}
                  onClick={() => setPinned((p) => (p === s.n ? null : s.n))}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPinned((p) => (p === s.n ? null : s.n)); } }}
                >
                  <circle cx={s.x} cy={s.y} r={model.radius + 4} fill="transparent" pointerEvents="all" />
                  {isOrigin && (
                    <>
                      <circle cx={s.x} cy={s.y} r={model.radius + 4} fill="none" stroke="#000" strokeOpacity="0.75" strokeWidth="14" pointerEvents="none" />
                      <circle cx={s.x} cy={s.y} r={model.radius + 4} fill="none" stroke="#fbbf24" strokeWidth="8" pointerEvents="none" />
                    </>
                  )}
                  {v != null && (
                    <g pointerEvents="none">
                      <circle cx={s.x} cy={s.y} r="33" fill="#f4f4f5" stroke="#a1a1aa" strokeWidth="5" />
                      <text x={s.x} y={s.y} textAnchor="middle" dominantBaseline="central" fontSize="44" fontWeight="900" fill="#000">{Number.isFinite(v) ? v : "–"}</text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        )}
      </div>
      </div>
      {model ? (
        <p className="text-sm text-zinc-400" aria-live="polite">Hover (or tap) a space to see how many moves it takes to reach each space. Tap it again to unpin.</p>
      ) : (
        <p className="text-sm text-zinc-500">Distances are not available for this map yet.</p>
      )}
    </div>
  );
}
