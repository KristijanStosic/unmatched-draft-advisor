import { Navigate, Route, Routes } from "react-router-dom";
import { HeroList, HeroPage } from "./HeroesPage";
import { MapList, MapPage } from "./MapsPage";
import { SetList, SetPage } from "./SetsPage";
import { NotFoundNote } from "./ui";

/* Everything under /game: lists, and a page for every hero, map and set. */
export default function GameRoutes() {
  return (
    <div className="overflow-x-clip">
      <Routes>
        <Route index element={<Navigate to="/game/heroes" replace />} />
        <Route path="heroes" element={<HeroList />} />
        <Route path="heroes/:slug" element={<HeroPage />} />
        <Route path="maps" element={<MapList />} />
        <Route path="maps/:id" element={<MapPage />} />
        <Route path="sets" element={<SetList />} />
        <Route path="sets/:id" element={<SetPage />} />
        <Route path="*" element={<NotFoundNote to="/game/heroes">This page does not exist.</NotFoundNote>} />
      </Routes>
    </div>
  );
}
