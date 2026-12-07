import { lazy } from "react";
import { useAppData } from "@/context/AppData";

const RandomMapGenerator = lazy(() => import("@/components/RandomMapGenerator"));
const MatchupGenerator = lazy(() => import("@/components/MatchupGenerator"));
const RandomHeroGenerator = lazy(() => import("@/components/RandomHeroGenerator"));
const TierGenerator = lazy(() => import("@/components/TierGenerator"));
const SwissTournament = lazy(() => import("@/components/swiss/SwissTournament"));
const DeckTracker = lazy(() => import("@/components/DeckTracker"));

function MapsTool() {
  return <RandomMapGenerator />;
}
function MatchupsTool() {
  const { heroes, index, isLoading } = useAppData();
  return <MatchupGenerator heroes={heroes} index={index} isLoading={isLoading} />;
}
function HeroesTool() {
  const { heroes, isLoading } = useAppData();
  return <RandomHeroGenerator heroes={heroes} isLoading={isLoading} />;
}
function TiersTool() {
  const { heroes, index, isLoading } = useAppData();
  return <TierGenerator heroes={heroes} index={index} isLoading={isLoading} />;
}
function SwissTool() {
  const { heroes, allHeroes } = useAppData();
  return <SwissTournament heroes={heroes} allHeroes={allHeroes} />;
}
function DeckTool() {
  const { heroes, isLoading } = useAppData();
  return <DeckTracker heroes={heroes} isLoading={isLoading} />;
}

/* Tools keep their state while another page is open (see KeepAlive). */
export const TOOL_PAGES = [
  { path: "/tools/maps", Component: MapsTool },
  { path: "/tools/matchups", Component: MatchupsTool },
  { path: "/tools/heroes", Component: HeroesTool },
  { path: "/tools/tiers", Component: TiersTool },
  { path: "/tools/swiss", Component: SwissTool },
  { path: "/tools/deck-tracker", Component: DeckTool },
];
