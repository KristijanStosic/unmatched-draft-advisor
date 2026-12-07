import { useState } from "react";
import { Input } from "@/components/ui/input";

/* A number box that lets you type freely and only reports valid values (>= min, <= max, whole when `int`). */
export function NumField({ label, hint, value, onChange, min = 0, max = Infinity, int = false, width = "w-28" }) {
  const [text, setText] = useState(String(value));
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) { // changed from outside (reset)
    setLastValue(value);
    setText(String(value));
  }
  const commit = (raw) => {
    setText(raw);
    const n = Number(raw);
    if (raw.trim() !== "" && Number.isFinite(n) && n >= min && n <= max && (!int || Number.isInteger(n))) {
      setLastValue(n);
      onChange(n);
    }
  };
  return (
    <label className="space-y-1 text-sm">
      <span className="block text-zinc-300">{label}</span>
      <Input type="number" inputMode="decimal" value={text} min={min} max={max === Infinity ? undefined : max} onChange={(e) => commit(e.target.value)} onBlur={() => setText(String(value))} className={`${width} border-zinc-700 bg-zinc-900`} />
      {hint && <span className="block max-w-48 text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

export const Card = ({ children, className = "" }) => (
  <div className={`rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 ${className}`}>{children}</div>
);
export const Note = ({ children }) => <p className="text-sm text-zinc-400">{children}</p>;
export const Section = ({ children }) => <h3 className="text-lg font-bold text-zinc-100">{children}</h3>;
