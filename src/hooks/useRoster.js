import { useCallback, useMemo, useState } from "react";
import { clearRoster, loadRoster, saveRoster } from "@/lib/storage";

/* The saved roster: toggling heroes, saving it to the browser and resetting it. */
export function useRoster(heroes) {
  const [roster, setRoster] = useState(loadRoster);
  const [isSaved, setIsSaved] = useState(true);
  const [error, setError] = useState("");

  const available = useMemo(() => new Set(heroes.map((h) => h.slug)), [heroes]);
  const validRoster = useMemo(() => roster.filter((slug) => available.has(slug)), [roster, available]);
  const selected = useMemo(() => heroes.filter((h) => roster.includes(h.slug)), [heroes, roster]);
  const allSelected = heroes.length > 0 && validRoster.length === heroes.length;

  const toggleHero = useCallback((slug) => {
    setRoster((old) => (old.includes(slug) ? old.filter((s) => s !== slug) : [...old, slug]));
    setIsSaved(false);
  }, []);
  // Select every hero, or clear the roster when everyone is already selected.
  const toggleAll = useCallback(() => {
    setRoster(allSelected ? [] : heroes.map((hero) => hero.slug));
    setIsSaved(false);
  }, [allSelected, heroes]);
  const save = useCallback(() => {
    if (saveRoster(roster)) {
      setIsSaved(true);
      setError("");
    } else setError("Roster nije sačuvan.");
  }, [roster]);
  const reset = useCallback(() => {
    if (!window.confirm("Resetovati ceo roster?")) return;
    if (clearRoster()) {
      setRoster([]);
      setIsSaved(true);
    } else setError("Roster nije moguće obrisati.");
  }, []);

  return { roster, validRoster, selected, allSelected, isSaved, error, toggleHero, toggleAll, save, reset };
}
