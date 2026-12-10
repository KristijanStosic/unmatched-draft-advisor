import { Btn, ConfirmButton } from "./ui";
import { useState } from "react";
import { Input } from "@/components/ui/input";

/* Online storage status and the admin sign-in. Nothing is shown when Firebase is not set up. */
export default function CloudBar({ cloud }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!cloud.enabled) return null;

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true); setError("");
    try { await cloud.signIn(email, password); setPassword(""); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  const tone = cloud.status.kind === "error" ? "text-rose-300" : cloud.status.kind === "saved" ? "text-emerald-300" : "text-zinc-300";

  return (
    <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Online storage</span>
        <span role="status" className={tone}>{cloud.status.text || (cloud.status.kind === "loading" ? "Loading…" : "")}</span>
        <Btn type="button" onClick={cloud.reload}>Refresh</Btn>
        <ConfirmButton label="Load everything from online" confirmLabel="Click again: replaces this browser's data" tone="amber" title="Replaces all data in this browser with the copy saved online" onConfirm={cloud.pull} />
        {cloud.signedIn && <Btn type="button" onClick={cloud.pushNow} title="Saves all data in this browser online now">Save everything online</Btn>}
        {cloud.signedIn && <><span className="text-zinc-400">Admin: {cloud.email}</span><Btn type="button" onClick={cloud.signOut}>Sign out</Btn></>}
      </div>
      {cloud.conflict && (
        <div role="alert" className="space-y-2 rounded-lg border border-amber-400/40 bg-amber-400/10 p-3">
          <p>This browser has changes that are not online, and there is also data online. Which one do you keep?</p>
          <div className="flex flex-wrap gap-2">
            <Btn type="button" onClick={cloud.useLocal}>Keep this browser's data (replaces online)</Btn>
            <Btn type="button" onClick={cloud.useOnline}>Use the online data (replaces this browser's)</Btn>
          </div>
        </div>
      )}
      {!cloud.signedIn && (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-zinc-400">Admin e-mail<Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className="w-56" required /></label>
          <label className="grid gap-1 text-zinc-400">Password<Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-44" required /></label>
          <Btn type="submit" disabled={busy}>Sign in to edit</Btn>
          {error && <span role="alert" className="text-rose-300">{error}</span>}
        </form>
      )}
    </div>
  );
}
