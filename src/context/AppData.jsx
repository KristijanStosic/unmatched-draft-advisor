import { createContext, useContext, useMemo, useState } from "react";
import { useHeroData } from "@/hooks/useHeroData";
import { useRoster } from "@/hooks/useRoster";
import { buildMatchupIndex } from "@/lib/draftAnalysis";

const AppDataContext = createContext(null);

/* Everything the pages share: hero and matchup data, the roster and the heroes banned in the draft. */
export function AppDataProvider({ children }) {
  const data = useHeroData();
  const roster = useRoster(data.heroes);
  const [draftBans, setDraftBans] = useState([]);
  const index = useMemo(() => buildMatchupIndex(data.matchups), [data.matchups]);

  const value = useMemo(
    () => ({ ...data, ...roster, error: data.error || roster.error, index, draftBans, setDraftBans }),
    [data, roster, index, draftBans],
  );
  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const value = useContext(AppDataContext);
  if (!value) throw new Error("useAppData must be used inside <AppDataProvider>");
  return value;
}
