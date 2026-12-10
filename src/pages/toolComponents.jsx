import { lazy } from "react";

import { useAppData } from "@/context/appDataContext";
const RandomMapGenerator = lazy(() => import("@/components/RandomMapGenerator"));
const MatchupGenerator = lazy(() => import("@/components/MatchupGenerator"));
const RandomHeroGenerator = lazy(() => import("@/components/RandomHeroGenerator"));
const TierGenerator = lazy(() => import("@/components/TierGenerator"));
const SwissTournament = lazy(() => import("@/components/swiss/SwissTournament"));
const DeckTracker = lazy(() => import("@/components/DeckTracker"));

export function MapsTool() {
  return <RandomMapGenerator />;
}
export function MatchupsTool() {
  const { heroes, index, isLoading } = useAppData();
  return <MatchupGenerator heroes={heroes} index={index} isLoading={isLoading} />;
}
export function HeroesTool() {
  const { heroes, isLoading } = useAppData();
  return <RandomHeroGenerator heroes={heroes} isLoading={isLoading} />;
}
export function TiersTool() {
  const { heroes, index, isLoading } = useAppData();
  return <TierGenerator heroes={heroes} index={index} isLoading={isLoading} />;
}
export function SwissTool() {
  const { heroes, allHeroes } = useAppData();
  return <SwissTournament heroes={heroes} allHeroes={allHeroes} />;
}
export function DeckTool() {
  const { heroes, isLoading } = useAppData();
  return <DeckTracker heroes={heroes} isLoading={isLoading} />;
}
