import manifest from "@/data/sidekickImages.json";
import { useMemo } from "react";
import { findSidekickImages, sidekickLabel } from "@/lib/sidekicks";

export function useSidekickLabel(name) {
  const count = useMemo(() => findSidekickImages(name, manifest).length, [name]);
  return sidekickLabel(name, count);
}
