import { Btn } from "./ui";
import { ArrowDown, ArrowUp } from "lucide-react";

/* Checkboxes and arrows for a list of tie-breakers. `catalog` is { key: { label, help } }, `value` the enabled keys in order. */
export default function TiebreakerEditor({ catalog, value, onChange, intro, pointsOn = true, onPointsChange }) {
  const order = [...value, ...Object.keys(catalog).filter((k) => !value.includes(k))];
  const move = (key, dir) => {
    const list = [...value];
    const i = list.indexOf(key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    onChange(list);
  };
  return (
    <div className="space-y-2">
      <p className="text-sm text-zinc-400">{intro}</p>
      <ul className="space-y-1">
        <li className="flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2">
          <input type="checkbox" id="tb-points" checked={pointsOn} disabled={!onPointsChange} onChange={() => onPointsChange(!pointsOn)} className="size-4 cursor-pointer accent-amber-400" />
          <label htmlFor="tb-points" className="min-w-0 flex-1 cursor-pointer"><span className="font-semibold">Points</span> <span className="text-sm text-zinc-400">{pointsOn ? "Always the first criterion; the tie-breakers below only decide between players with equal points." : "Off: points are ignored and only the tie-breakers below rank the players."}</span></label>
        </li>
        {order.map((key) => {
          const on = value.includes(key);
          return (
            <li key={key} className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2">
              <input type="checkbox" id={`tb-${key}-${catalog[key].label}`} checked={on} className="size-4 accent-amber-400" onChange={() => onChange(on ? value.filter((k) => k !== key) : [...value, key])} />
              <label htmlFor={`tb-${key}-${catalog[key].label}`} className="min-w-0 flex-1 cursor-pointer"><span className="font-semibold">{catalog[key].label}</span> <span className="text-sm text-zinc-400">{catalog[key].help}</span></label>
              {on && (
                <>
                  <Btn type="button" size="icon" variant="ghost" aria-label={`Move ${catalog[key].label} up`} disabled={value[0] === key} onClick={() => move(key, -1)}><ArrowUp className="size-4" /></Btn>
                  <Btn type="button" size="icon" variant="ghost" aria-label={`Move ${catalog[key].label} down`} disabled={value.at(-1) === key} onClick={() => move(key, 1)}><ArrowDown className="size-4" /></Btn>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
