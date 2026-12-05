import { Suspense, useState } from "react";

export const PageFallback = () => <div className="p-10 text-center text-zinc-400" role="status">Loading…</div>;

/* Mounts its page the first time it is visited and then only hides it, so generated tables,
   drawn matchups and tier lists survive switching to another page and back. */
export default function KeepAlive({ active, children }) {
  const [visited, setVisited] = useState(active);
  if (active && !visited) setVisited(true);
  if (!visited) return null;
  return (
    <div hidden={!active}>
      <Suspense fallback={<PageFallback />}>{children}</Suspense>
    </div>
  );
}
