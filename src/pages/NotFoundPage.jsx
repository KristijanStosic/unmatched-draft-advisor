import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="space-y-4 py-16 text-center">
      <p className="text-5xl font-black text-amber-300">404</p>
      <p className="text-zinc-300">This page does not exist.</p>
      <Link to="/" className="inline-block rounded-full border border-zinc-700 px-4 py-2 text-sm font-semibold text-amber-300 hover:border-amber-400">Back to the roster</Link>
    </div>
  );
}
