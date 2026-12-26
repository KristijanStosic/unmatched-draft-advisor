import { useCallback, useEffect, useRef, useState } from "react";
import { PLAYOFF_DOC } from "@/lib/swiss/cloud";
import { cleanPlayoff, loadPlayoff, loadPlayoffDraft, savePlayoff, savePlayoffDraft } from "@/lib/swiss/playoffStore";

const DIRTY = "unmatched-swiss-playoff-dirty"; // the saved data in this browser is newer than the online copy
const flag = (key, value) => { try { if (value === undefined) return localStorage.getItem(key) === "1"; value ? localStorage.setItem(key, "1") : localStorage.removeItem(key); } catch { /* ignore */ } return value === true; };

/**
 * Play-in / play-off events. The saved data lives in this browser and, when online storage is set up, in its own Firestore
 * collection (swissPlayoff): the signed-in admin saves, everybody else only reads it.
 * Edits go into a draft (kept in this browser too) until `save()`; `discard()` throws the draft away.
 * Returns { data (what is shown: the draft when there is one), saved, dirty, status, edit(fn), save(), discard() }.
 */
export default function usePlayoff({ client, signedIn, canEdit }) {
  const [saved, setSaved] = useState(loadPlayoff);
  const [draft, setDraft] = useState(() => (canEdit ? loadPlayoffDraft() : null));
  const savedRef = useRef(saved);
  const draftRef = useRef(draft); // the latest draft, so two edits in a row do not overwrite each other
  const [status, setStatus] = useState({ kind: client.enabled ? "loading" : "off", text: "" });
  const [failed, setFailed] = useState(false);

  const apply = useCallback((next) => { savedRef.current = next; setSaved(next); setFailed(!savePlayoff(next)); }, []);

  const push = useCallback(async () => {
    setStatus({ kind: "saving", text: "Saving play-in / play-off online…" });
    try {
      await client.save(JSON.stringify(savedRef.current), PLAYOFF_DOC);
      flag(DIRTY, false);
      setStatus({ kind: "saved", text: "Play-in / play-off saved online." });
    } catch (e) {
      setStatus({ kind: "error", text: `${e.message} It is kept in this browser; use Export too.` });
    }
  }, [client]);

  const reload = useCallback(async () => {
    if (!client.enabled) return;
    setStatus({ kind: "loading", text: "Loading play-in / play-off…" });
    try {
      const found = await client.load(PLAYOFF_DOC);
      const remote = found ? cleanPlayoff(JSON.parse(found.json)) : { version: 1, events: [] };
      if (signedIn && (flag(DIRTY) || (!found && savedRef.current.events.length))) { await push(); return; } // this browser is newer
      apply(remote);
      setStatus({ kind: "saved", text: found ? "Play-in / play-off loaded from online." : "Nothing online yet." });
    } catch (e) {
      setStatus({ kind: "error", text: `${e.message} Showing the play-in / play-off of this browser.` });
    }
  }, [client, signedIn, push, apply]);

  // started after the effect body (a microtask), so no state is set synchronously inside the effect
  useEffect(() => { Promise.resolve().then(reload); }, [reload]);

  const dirty = canEdit && draft !== null;
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const keepDraft = (next) => { draftRef.current = next; setDraft(next); savePlayoffDraft(next); };
  const edit = (fn) => { if (canEdit) keepDraft(fn(draftRef.current ?? savedRef.current)); };
  const save = async () => {
    if (!draftRef.current) return;
    apply(draftRef.current);
    keepDraft(null);
    if (!client.enabled) return;
    flag(DIRTY, true);
    if (!signedIn) { setStatus({ kind: "error", text: "Not saved online. Sign in to save." }); return; }
    await push();
  };
  const discard = () => keepDraft(null);
  /* Throws the draft away and shows what is saved online (also overwriting the copy saved in this browser). */
  const loadOnline = async () => {
    if (!client.enabled) return;
    setStatus({ kind: "loading", text: "Loading play-in / play-off from online…" });
    try {
      const found = await client.load(PLAYOFF_DOC);
      apply(found ? cleanPlayoff(JSON.parse(found.json)) : { version: 1, events: [] });
      keepDraft(null);
      flag(DIRTY, false);
      setStatus({ kind: "saved", text: found ? "Loaded the saved online version. Unsaved changes are gone." : "Nothing is saved online yet. Unsaved changes are gone." });
    } catch (e) {
      setStatus({ kind: "error", text: `Could not load online: ${e.message} Your draft was not touched.` });
    }
  };

  return { data: draft ?? saved, saved, dirty, status, failed, online: client.enabled, edit, save, discard, loadOnline };
}
