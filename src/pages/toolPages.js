import { DeckTool, HeroesTool, MapsTool, MatchupsTool, SwissTool, TiersTool } from "@/pages/toolComponents";

/* Tools keep their state while another page is open (see KeepAlive). */
export const TOOL_PAGES = [
  { path: "/tools/maps", Component: MapsTool },
  { path: "/tools/matchups", Component: MatchupsTool },
  { path: "/tools/heroes", Component: HeroesTool },
  { path: "/tools/tiers", Component: TiersTool },
  { path: "/tools/swiss", Component: SwissTool },
  { path: "/tools/deck-tracker", Component: DeckTool },
];
