import { useCallback, useEffect, useRef, useState } from "react";
import { createCloud } from "@/lib/swiss/cloud";
import { cleanData, saveData } from "@/lib/swiss/store";

const DIRTY = "unmatched-swiss-dirty"; // set while the data in this browser is newer than the online copy
const SYNCED = "unmatched-swiss-synced"; // set once this browser has taken part in online syncing
const flag = (key, value) => { try { if (value === undefined) return localStorage.getItem(key) === "1"; value ? localStorage.setItem(key, "1") : localStorage.removeItem(key); } catch { /* ignore */ } return value === true; };

/**
 * Keeps the Swiss data in Firebase when it is set up: everyone sees the online data, the signed-in admin saves to it.
 * Returns { enabled, signedIn, email, status, conflict, signIn, signOut, changed, reload, useLocal, useOnline }.
 * `changed()` must be called after every edit; `apply(data)` receives data taken from online.
 */
export default function useCloudSync({ dataRef, apply }) {
  const cloud = useRef(null);
  if (!cloud.current) cloud.current = createCloud();
  const c = cloud.current;
  const [signedIn, setSignedIn] = useState(c.signedIn());
  const [status, setStatus] = useState({ kind: c.enabled ? "loading" : "off", text: "" });
  const [conflict, setConflict] = useState(null); // online data waiting for a decision
  const timer = useRef(null);

  const push = useCallback(async () => {
    setStatus({ kind: "saving", text: "Saving online…" });
    try {
      await c.save(JSON.stringify(dataRef.current));
      flag(DIRTY, false); flag(SYNCED, true);
      setStatus({ kind: "saved", text: "Saved online." });
    } catch (e) {
      setStatus({ kind: "error", text: `${e.message} Your changes are kept in this browser; use Export backup too.` });
    }
  }, [c, dataRef]);

  const take = useCallback((remote) => {
    const next = cleanData(JSON.parse(remote.json));
    dataRef.current = next;
    saveData(next);
    apply(next);
    flag(DIRTY, false); flag(SYNCED, true);
    setConflict(null);
    setStatus({ kind: "saved", text: c.signedIn() ? "Loaded from online." : "Showing the online data. Sign in to edit and save." });
  }, [apply, c, dataRef]);

  const reload = useCallback(async () => {
    if (!c.enabled) return;
    setStatus({ kind: "loading", text: "Loading online data…" });
    try {
      const remote = await c.load();
      const local = dataRef.current.groups.length > 0;
      if (!flag(SYNCED) && local) flag(DIRTY, true); // data from before online storage existed
      if (!remote) {
        if (c.signedIn() && local) await push();
        else setStatus({ kind: "saved", text: c.signedIn() ? "Nothing online yet." : "Nothing online yet. Sign in to save." });
      } else if (flag(DIRTY) && local && c.signedIn()) {
        setConflict(remote);
        setStatus({ kind: "error", text: "This browser has data that is not online yet." });
      } else take(remote);
    } catch (e) {
      setStatus({ kind: "error", text: `${e.message} Working with the data in this browser.` });
    }
  }, [c, dataRef, push, take]);

  useEffect(() => { reload(); }, [reload]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const changed = () => {
    if (!c.enabled) return;
    if (!c.signedIn()) { setStatus({ kind: "error", text: "Not saved online. Sign in to save." }); return; }
    flag(DIRTY, true);
    clearTimeout(timer.current);
    timer.current = setTimeout(push, 700);
  };
  const signIn = async (email, password) => { await c.signIn(email, password); setSignedIn(true); await reload(); };
  const signOut = () => { c.signOut(); setSignedIn(false); setConflict(null); setStatus({ kind: "saved", text: "Signed out." }); };

  return {
    enabled: c.enabled, signedIn, email: c.email(), status, conflict, signIn, signOut, changed, reload,
    useLocal: async () => { setConflict(null); await push(); },
    useOnline: () => take(conflict),
  };
}
