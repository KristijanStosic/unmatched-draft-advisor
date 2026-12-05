import { useMemo } from "react";
import manifest from "@/data/sidekickImages.json";
import { findSidekickImages, sidekickLabel } from "@/lib/sidekicks";
import { BASE } from "./data";

/** "Merlin" or, for several figures, "4 Outlaws". */
export function useSidekickLabel(name) {
  const count = useMemo(() => findSidekickImages(name, manifest).length, [name]);
  return sidekickLabel(name, count);
}

/* The sidekick's portraits as overlapping circles (one per figure, e.g. 3 Culper Spies). */
export default function SidekickAvatars({ name, size = "sm", max = 4, className = "" }) {
  const files = useMemo(() => findSidekickImages(name, manifest), [name]);
  if (!files.length) return null;
  const shown = files.slice(0, max);
  const extra = files.length - shown.length;
  const large = size === "lg";
  const dims = large ? "size-14 sm:size-16 not-first:-ml-4" : "size-8 not-first:-ml-3";
  return (
    <span role="img" aria-label={files.length > 1 ? `${name} ×${files.length}` : name} className={`inline-flex items-center ${className}`}>
      {shown.map((file, i) => (
        <img
          key={file}
          src={`${BASE}sidekicks/${file}`}
          alt=""
          loading="lazy"
          style={{ zIndex: shown.length - i }}
          className={`relative ${dims} max-w-none shrink-0 rounded-full border-2 border-zinc-950 bg-zinc-800 object-cover ring-1 ring-white/30`}
          onError={(e) => { e.currentTarget.style.display = "none"; }}
        />
      ))}
      {extra > 0 && (
        <span className={`relative ${dims} z-0 grid shrink-0 place-items-center rounded-full border-2 border-zinc-950 bg-zinc-700 text-xs font-black text-white`}>+{extra}</span>
      )}
    </span>
  );
}
