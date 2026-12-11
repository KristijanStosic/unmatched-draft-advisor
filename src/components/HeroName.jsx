import { useState } from "react";

const BASE = import.meta.env.BASE_URL;

/* A hero's name with its small avatar in front. Give `slug` (the avatar is looked up from it) and `name`; `fallback` is used
   when the avatar file is missing. `size` is the avatar's side in px. */
export default function HeroName({ slug, name, fallback, size = 20, className = "", nameClassName = "" }) {
  const [failed, setFailed] = useState({ slug: null, step: 0 });
  const step = failed.slug === slug ? failed.step : 0;
  const src = step === 0 ? `${BASE}avatars/${slug}.jpg` : step === 1 && fallback ? fallback : "";
  return (
    <span className={`inline-flex min-w-0 items-center gap-2 ${className}`}>
      <img src={src || undefined} alt="" aria-hidden="true" loading="lazy" width={size} height={size}
        onError={() => setFailed({ slug, step: step + 1 })}
        style={{ width: size, height: size }} className={`shrink-0 rounded object-cover ${src ? "" : "invisible"}`} />
      <span className={`min-w-0 truncate ${nameClassName}`}>{name}</span>
    </span>
  );
}
