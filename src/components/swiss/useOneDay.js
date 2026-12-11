import { useCallback, useEffect, useRef, useState } from "react";
import { ONE_DAY_DOC } from "@/lib/swiss/cloud";
import { cleanOneDay, loadOneDay, mergeOneDay, saveOneDay } from "@/lib/swiss/oneDay";

const DIRTY = "unmatched-swiss-oneday-dirty";
const flag = (key, value) => { try { if (value === undefined) return localStorage.getItem(key) === "1"; value ? localStorage.setItem(key, "1") : localStorage.removeItem(key); } catch { /* ignore */ } return value === true; };

/**
 * One-day tournaments: always kept in this browser, and in their own Firestore collection when online storage is set up
 * (the signed-in admin saves, everybody else sees them). `client` is the online client of useCloudSync.
 * Returns { list, status, change(fn) } where `change` gets the data { tournaments } and returns the new data.
 */
export default function useOneDay({ client, signedIn }) {
  const [data, setData] = useState(loadOneDay);
  const ref = useRef(data);
  const [status, setStatus] = useState({ kind: client.enabled ? "loading" : "off", text: "" });
  const timer = useRef(null);

  const push = useCallback(async () => {
    setStatus({ kind: "saving", text: "Saving one-day tournaments online…" });
    try {
      await client.save(JSON.stringify(ref.current), ONE_DAY_DOC);
      flag(DIRTY, false);
      setStatus({ kind: "saved", text: "One-day tournaments saved online." });
    } catch (e) {
      setStatus({ kind: "error", text: `${e.message} They are kept in this browser.` });
    }
  }, [client]);

  const apply = useCallback((next) => { ref.current = next; setData(next); saveOneDay(next); }, []);

  const reload = useCallback(async () => {
    if (!client.enabled) return;
    setStatus({ kind: "loading", text: "Loading one-day tournaments…" });
    try {
      const found = await client.load(ONE_DAY_DOC);
      const remote = found ? cleanOneDay(JSON.parse(found.json)) : { tournaments: [] };
      const local = ref.current;
      if (signedIn && (flag(DIRTY) || (!found && local.tournaments.length))) { await push(); return; } // this browser is newer
      apply(signedIn ? remote : mergeOneDay(local, remote, true));
      setStatus({ kind: "saved", text: found ? "One-day tournaments loaded from online." : "Nothing online yet." });
    } catch (e) {
      setStatus({ kind: "error", text: `${e.message} Showing the one-day tournaments of this browser.` });
    }
  }, [client, signedIn, push, apply]);

  // started after the effect body (a microtask), so no state is set synchronously inside the effect
  useEffect(() => { Promise.resolve().then(reload); }, [reload]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (fn) => {
    const next = fn(ref.current);
    apply(next);
    if (!client.enabled) return;
    flag(DIRTY, true);
    if (!signedIn) { setStatus({ kind: "saved", text: "Your changes are saved in this browser only." }); return; }
    clearTimeout(timer.current);
    timer.current = setTimeout(push, 700);
  };
  return { list: data.tournaments, status, change };
}
