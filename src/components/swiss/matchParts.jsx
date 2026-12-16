import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Skull, Trophy } from "lucide-react";
import { Input } from "@/components/ui/input";
import { HP_MAX, HP_MIN } from "@/lib/swiss/store";

import { SELECT } from "@/components/swiss/uiHelpers";
import { signed } from "@/components/swiss/format";
const BASE = import.meta.env.BASE_URL;

const HP_VALUES = Array.from({ length: HP_MAX - HP_MIN + 1 }, (_, i) => HP_MIN + i);

/* The HP a player finished with: a select from −15 to +20. */
export function HpSelect({ value, onChange, disabled, label, placeholder = "HP" }) {
  return (
    <select aria-label={label} className={SELECT} disabled={disabled} value={value === "" || value == null ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}>
      <option value="">{disabled ? "Pick a winner first" : `— ${placeholder} —`}</option>
      {HP_VALUES.map((v) => <option key={v} value={v}>{signed(v)}</option>)}
    </select>
  );
}

/* A small round hero picture (the same square avatars as the draft pages; the card art is the fallback). */
export function Avatar({ hero, size = 24 }) {
  if (!hero) return <span aria-hidden="true" className="inline-block shrink-0 rounded-full bg-zinc-800 ring-1 ring-zinc-700" style={{ width: size, height: size }} />;
  return (
    <img src={`${BASE}avatars/${hero.slug}.jpg`} alt="" title={hero.name} loading="lazy" width={size} height={size}
      className="inline-block shrink-0 rounded-full bg-zinc-800 object-cover object-top ring-1 ring-zinc-600" style={{ width: size, height: size }}
      onError={(e) => { if (e.currentTarget.dataset.fallback || !hero.image) { e.currentTarget.style.visibility = "hidden"; return; } e.currentTarget.dataset.fallback = "1"; e.currentTarget.src = hero.image; }} />
  );
}

/* One side of a game: avatar, name (and hero), HP left. The winner is green with a yellow trophy next to the HP, the loser has a red skull. */
export function Side({ name, hero, hp, winner, pos, size = 32 }) {
  const hasHp = hp !== "" && hp != null;
  const mark = winner
    ? <Trophy className="size-5 shrink-0 fill-amber-400 text-amber-400" aria-label="Winner" />
    : <Skull className="size-5 shrink-0 text-rose-500" aria-label="Loser" />;
  // Fixed columns (avatar | name + hero | HP) so every row starts and ends at the same place.
  return (
    <span className="grid min-w-0 grid-cols-[2rem_minmax(0,1fr)_4.75rem] items-center gap-x-2 text-base">
      <Avatar hero={hero} size={size} />
      <span className="min-w-0 leading-tight">
        <span className="flex min-w-0 items-center gap-1.5"><span className={`min-w-0 break-words font-semibold sm:truncate ${winner ? "text-emerald-300" : "text-zinc-100"}`} title={name}>{name}</span>{pos ? <span className="shrink-0 rounded bg-sky-500/15 px-1.5 text-xs font-semibold text-sky-300" title={`Position ${pos}`}>P{pos}</span> : null}</span>
        {hero && <span className="block break-words text-sm text-zinc-400" title={hero.name}>({hero.name})</span>}
      </span>
      <span className={`inline-flex items-center gap-1 text-base font-semibold tabular-nums ${winner ? "text-amber-300" : "text-rose-300"}`} title={hasHp ? "HP left" : winner ? "Winner" : "Loser"}>
        {mark}{hasHp && signed(hp)}
      </span>
    </span>
  );
}

/* Two sides next to each other in fixed columns, with a short word between them. */
export function Versus({ left, right, word = "vs" }) {
  return (
    <span className="grid w-full min-w-0 grid-cols-1 items-center gap-x-2 gap-y-2 sm:grid-cols-[minmax(0,1fr)_2.75rem_minmax(0,1fr)]">
      {left}
      <span className="hidden text-center text-sm text-zinc-500 sm:block">{word}</span>
      {right}
    </span>
  );
}

/* The player field of a game: type to search the known players, pick one, or keep a new name. */
export function PlayerCombobox({ label, value, onChange, known, exclude = "" }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef(null);
  const id = useId();
  const q = value.trim().toLowerCase();
  const options = useMemo(() => known.filter((k) => k.name.toLowerCase() !== exclude.trim().toLowerCase() && k.name.toLowerCase().includes(q)).slice(0, 30), [known, q, exclude]);
  const exact = known.some((k) => k.name.toLowerCase() === q);
  const items = [...options.map((k) => ({ name: k.name })), ...(q && !exact ? [{ name: value.trim(), isNew: true }] : [])];
  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  const pick = (item) => { onChange(item.name); setOpen(false); };
  const onKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((i) => Math.min(i + 1, items.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter" && open && items[active]) { e.preventDefault(); pick(items[active]); }
    else if (e.key === "Escape") setOpen(false);
  };
  return (
    <div ref={box} className="relative grid gap-1.5 text-sm text-zinc-300">
      <label htmlFor={`${id}-in`}>{label}</label>
      <Input id={`${id}-in`} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" autoComplete="off" value={value} placeholder="Search or type a new name"
        onFocus={() => { setOpen(true); setActive(0); }} onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(0); }} onKeyDown={onKey} className="border-zinc-700 bg-zinc-950" />
      {open && items.length > 0 && (
        <ul id={`${id}-list`} role="listbox" aria-label={label} className="absolute top-full right-0 left-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-md border border-zinc-700 bg-zinc-950 py-1 shadow-xl">
          {items.map((item, i) => (
            <li key={`${item.isNew ? "new" : "k"}-${item.name}`} role="option" aria-selected={i === active} onPointerDown={(e) => { e.preventDefault(); pick(item); }} onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-1.5 ${i === active ? "bg-amber-400/15 text-amber-200" : "text-zinc-200"}`}>
              {item.isNew ? <>Add new player “{item.name}”</> : item.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* One game on a single line: winner (with the trophy), "beat", loser. `m` is a game outside tournaments. */
export function GameLine({ m, hero }) {
  const aWon = m.result === "a";
  const posA = m.posA === 1 || m.posA === 2 ? m.posA : "", posB = posA ? 3 - posA : "";
  const win = aWon ? { name: m.a, hero: m.heroA, hp: m.hp, pos: posA } : { name: m.b, hero: m.heroB, hp: m.hp, pos: posB };
  const lose = aWon ? { name: m.b, hero: m.heroB, hp: m.loserHp, pos: posB } : { name: m.a, hero: m.heroA, hp: m.loserHp, pos: posA };
  return <Versus word="beat" left={<Side name={win.name} hero={hero(win.hero)} hp={win.hp} pos={win.pos} winner />} right={<Side name={lose.name} hero={hero(lose.hero)} hp={lose.hp} pos={lose.pos} />} />;
}

/* Small map picture with the map name. `map` is an entry of matchupMaps ({id, name, file}); falls back to the id text. */
export function MapTag({ map, id, className = "" }) {
  if (!id) return null;
  const name = map?.name ?? id;
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      {map?.file && <img src={`${import.meta.env.BASE_URL}maps/${map.file}`} alt="" loading="lazy" className="h-8 w-12 shrink-0 rounded border border-zinc-600 object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
      <span className="min-w-0">{name}</span>
    </span>
  );
}

/* Who plays first or second: P1 / P2 buttons (click the chosen one again to clear). `value` is 1, 2 or "". */
export function PositionPicker({ value, onChange, label = "Position", disabled = false }) {
  return (
    <span role="group" aria-label={label} className="inline-flex w-fit shrink-0 gap-1">
      {[1, 2].map((n) => (
        <button key={n} type="button" disabled={disabled} aria-pressed={value === n} title={value === n ? "Click again to clear" : `Position ${n}`}
          onClick={() => onChange(value === n ? "" : n)}
          className={`h-9 min-w-11 rounded-md border px-2 text-sm font-semibold ${value === n ? "border-sky-400/70 bg-sky-500/20 text-sky-200" : "border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-sky-400/50"}`}>P{n}</button>
      ))}
    </span>
  );
}
