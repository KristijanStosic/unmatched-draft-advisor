import { useMemo, useState } from "react";
import { Maximize2, Minimize2, RotateCcw } from "lucide-react";
import tokenData from "@/data/heroTokens.json";
import { usePersistedState } from "@/lib/usePersistedState";
import { BASE } from "./data";

/** Optional per-token "scale" in heroTokens.json (1 = default size, 0.7 = 30% smaller, 1.3 = 30% larger). */
const scaleStyle = (token) => (token.scale && token.scale !== 1 ? { "--s": token.scale } : undefined);

/** A token that is only shown (George Washington's Ruse): no flipping, no state. */
function StaticToken({ token, large }) {
  return (
    <img
      src={`${BASE}tokens/${token.image}.${token.ext ?? "webp"}`}
      alt={token.name}
      title={token.name}
      draggable="false"
      loading="lazy"
      style={scaleStyle(token)}
      className={`h-auto ${large ? "w-[calc(16rem*var(--s,1))] sm:w-[calc(20rem*var(--s,1))]" : "w-[calc(11rem*var(--s,1))] sm:w-[calc(14rem*var(--s,1))]"} drop-shadow-xl`}
    />
  );
}

/** A two-faced token that is never "off": one side is always up (Hellboy: Occult Detective / Anung Un Rama). `second` = the other face is up. */
function SwitchToken({ token, second, onFlip, large }) {
  const [a, b] = token.faces;
  const names = token.faceNames ?? ["", ""];
  const src = (face) => `${BASE}tokens/${face}.${token.ext ?? "webp"}`;
  const up = names[second ? 1 : 0] || token.name;
  const other = names[second ? 0 : 1] || "the other side";
  return (
    <button
      type="button"
      onClick={onFlip}
      aria-label={`${token.name}: ${up} side up. Click to switch to ${other}.`}
      title={`${up}. Click to switch.`}
      style={scaleStyle(token)}
      className={`${large ? "w-[calc(18rem*var(--s,1))] sm:w-[calc(24rem*var(--s,1))]" : "w-[calc(15rem*var(--s,1))] sm:w-[calc(20rem*var(--s,1))]"} cursor-pointer rounded-xl outline-none perspective-[900px] focus-visible:ring-4 focus-visible:ring-white/70`}
    >
      <span className={`grid place-items-center transition-transform duration-600 ease-[cubic-bezier(0.3,1.35,0.5,1)] transform-3d motion-reduce:duration-0 ${second ? "transform-[rotateY(180deg)]" : ""}`}>
        <img src={src(a)} alt="" draggable="false" className="col-start-1 row-start-1 block h-auto w-full drop-shadow-xl backface-hidden" />
        <img src={src(b)} alt="" draggable="false" className="col-start-1 row-start-1 block h-auto w-full drop-shadow-xl backface-hidden transform-[rotateY(180deg)]" />
      </span>
    </button>
  );
}

/** One flipping token: front = active side, back = inactive side (a one-sided token is shown dimmed when inactive). */
function Token({ token, active, onFlip, large }) {
  const twoSided = token.twoSided !== false;
  const src = (side) => `${BASE}tokens/${token.image}${twoSided ? `-${side}` : ""}.webp`;
  const shape = twoSided ? "aspect-[560/730]" : "aspect-[481/287]";
  const width = twoSided ? (large ? "w-[calc(14rem*var(--s,1))] sm:w-[calc(16rem*var(--s,1))]" : "w-[calc(9rem*var(--s,1))] sm:w-[calc(11rem*var(--s,1))]") : large ? "w-[calc(14rem*var(--s,1))] sm:w-[calc(18rem*var(--s,1))]" : "w-[calc(8rem*var(--s,1))] sm:w-[calc(11rem*var(--s,1))]";
  return (
    <button
      type="button"
      onClick={onFlip}
      aria-pressed={active}
      aria-label={`${token.name}: ${active ? "active" : "inactive"}. Click to ${active ? "deactivate" : "activate"}.`}
      title={`${token.name} (${active ? "active" : "inactive"})`}
      style={scaleStyle(token)}
      className={`${width} ${shape} cursor-pointer rounded-xl outline-none perspective-[900px] focus-visible:ring-4 focus-visible:ring-white/70`}
    >
      <span className={`relative block h-full w-full transition-transform duration-500 ease-out transform-3d motion-reduce:duration-0 ${active ? "" : "transform-[rotateY(180deg)]"}`}>
        <img src={src("active")} alt="" draggable="false" loading="lazy" className="absolute inset-0 h-full w-full object-contain drop-shadow-xl backface-hidden" />
        <img
          src={src("inactive")}
          alt=""
          draggable="false"
          loading="lazy"
          className={`absolute inset-0 h-full w-full object-contain drop-shadow-xl backface-hidden transform-[rotateY(180deg)] ${twoSided ? "" : "brightness-[0.28] saturate-50"}`}
        />
      </span>
    </button>
  );
}

/** One wedge of a ring (Beowulf's Rage, Ghost Rider's Hellfire): the wedge's tip sits in the middle and it is turned by `turn` degrees. */
function RingToken({ token, active, onFlip, turn, width, gap, spin = 0, onMeasure }) {
  const twoSided = token.twoSided !== false;
  const src = (side) => `${BASE}tokens/${token.image}${twoSided ? `-${side}` : ""}.webp`;
  return (
    <li className="absolute list-none" style={{ left: `calc(50% - ${width / 2}%)`, bottom: "50%", width: `${width}%`, transform: `rotate(${turn}deg) translateY(-${gap}%)`, transformOrigin: "50% 100%" }}>
      <button
        type="button"
        onClick={onFlip}
        aria-pressed={active}
        aria-label={`${token.name}: ${active ? "on" : "off"}`}
        title={`${token.name} (${active ? "on" : "off"})`}
        style={spin ? { transform: `rotate(${spin}deg)` } : undefined}
        className="flex w-full cursor-pointer items-center justify-center rounded-md outline-none perspective-distant focus-visible:ring-4 focus-visible:ring-white/70"
      >
        <span className={`grid w-full place-items-center transition-transform duration-600 ease-[cubic-bezier(0.3,1.35,0.5,1)] transform-3d motion-reduce:duration-0 ${active ? "" : "transform-[rotateY(180deg)]"}`}>
          <img src={src("active")} alt="" draggable="false" onLoad={onMeasure} className="col-start-1 row-start-1 block h-auto w-full drop-shadow-lg backface-hidden" />
          <img src={src("inactive")} alt="" draggable="false" className={`col-start-1 row-start-1 block h-auto w-full drop-shadow-lg backface-hidden transform-[rotateY(180deg)] ${twoSided ? "" : "brightness-[0.3] saturate-[0.7]"}`} />
        </span>
      </button>
    </li>
  );
}

/** The tokens of a hero (Abe's Intuition tokens, Rosie's upgrades ...), configured in src/data/heroTokens.json. */
export default function HeroTokens({ slug }) {
  const config = tokenData[slug];
  const list = useMemo(() => (config?.tokens ?? []).flatMap((t, i) => Array.from({ length: t.copies ?? 1 }, (_, c) => ({ key: `${i}-${c}`, token: t, copy: c }))), [config]);
  // state per token: true = active (or, for a switch token, the second face is up)
  const start = useMemo(() => list.map(({ token, copy }) => (token.faces ? token.start === 1 || token.start === "second" : typeof token.start === "number" ? copy < token.start : token.start === "active")), [list]);
  const [state, setState] = usePersistedState(`hero-tokens-${slug}`, start);
  const [large, setLarge] = usePersistedState("hero-tokens-large", false);
  const [aspect, setAspect] = useState(null); // height / width of a ring wedge, measured from its picture
  if (!list.length) return null;
  const flags = list.map((_, i) => state[i] ?? start[i]);
  const allActive = flags.every(Boolean);
  const switchOnly = list.every(({ token }) => token.faces || token.static);
  const interactive = list.some(({ token }) => !token.static);
  const flip = (i) => setState(flags.map((f, j) => (j === i ? !f : f)));
  const buttonClass = "inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/30 bg-black/25 px-3 py-1.5 text-sm font-bold text-white transition hover:bg-black/40";
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className="flex w-full flex-wrap items-center justify-end gap-2">
        {config.resetWhenAllActive && !switchOnly && allActive && (
          <button type="button" onClick={() => setState(start.map(() => false))} className={`${buttonClass} mr-auto border-amber-300 bg-amber-400/20 text-amber-100`}>
            All active: deactivate all at the end of your turn
          </button>
        )}
        {config.reset !== false && interactive && <button type="button" onClick={() => setState(start)} className={buttonClass}><RotateCcw className="size-4" aria-hidden="true" />Reset</button>}
        <button type="button" onClick={() => setLarge(!large)} aria-label={large ? "Smaller tokens" : "Larger tokens"} title={large ? "Smaller tokens" : "Larger tokens"} className={`${buttonClass} px-2.5`}>
          {large ? <Minimize2 className="size-4" aria-hidden="true" /> : <Maximize2 className="size-4" aria-hidden="true" />}
        </button>
      </div>
      {config.ring ? (
        <ul
          aria-label={list[0].token.name}
          style={scaleStyle({ scale: config.scale })}
          className={`relative aspect-square ${large ? "w-[calc(20rem*var(--s,1))] sm:w-[calc(26rem*var(--s,1))]" : "w-[calc(15rem*var(--s,1))] sm:w-[calc(17rem*var(--s,1))]"} max-w-full p-0`}
        >
          {list.map(({ key, token }, i) => (
            <RingToken
              key={key}
              token={token}
              active={flags[i]}
              onFlip={() => flip(i)}
              turn={(360 / list.length) * i}
              width={config.ring.width ?? (aspect ? 50 / aspect : 40)}
              gap={config.ring.gap ?? 2.5}
              spin={config.ring.rotate ?? 0}
              onMeasure={(e) => setAspect(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth)}
            />
          ))}
        </ul>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
          {list.map(({ key, token }, i) => (token.static
            ? <StaticToken key={key} token={token} large={large} />
            : token.faces
              ? <SwitchToken key={key} token={token} second={flags[i]} onFlip={() => flip(i)} large={large} />
              : <Token key={key} token={token} active={flags[i]} onFlip={() => flip(i)} large={large} />))}
        </div>
      )}
    </div>
  );
}
