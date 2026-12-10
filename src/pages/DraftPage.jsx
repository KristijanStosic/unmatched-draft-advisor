import { lazy, Suspense } from "react";

import { PageFallback } from "@/components/layout/KeepAlive";

import { useAppData } from "@/context/appDataContext";
const DraftFlow = lazy(() => import("@/components/DraftFlow"));

export default function DraftPage() {
  const { heroes, validRoster, index, overall, setDraftBans } = useAppData();
  return (
    <Suspense fallback={<PageFallback />}>
      <DraftFlow onBannedChange={setDraftBans} heroes={heroes} available={validRoster} index={index} overall={overall} />
    </Suspense>
  );
}
