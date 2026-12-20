import { useState } from "react";

const SET = { read: (v) => new Set(v), write: (v) => [...v] }; // a Set is stored as a list

/**
 * useState that survives a page reload of the same browser tab (kept in sessionStorage, so another tab or a new visit starts fresh).
 * Browsers sometimes discard a background tab and reload it when you come back; whatever is kept here is still there afterwards.
 * `initial` may be a function, like with useState; the setter also accepts an updater function. Pass `{ as: "set" }` for a Set.
 */
export function usePersistedState(key, initial, { as } = {}) {
  const codec = as === "set" ? SET : { read: (v) => v, write: (v) => v };
  const [value, setValue] = useState(() => {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw !== null) return codec.read(JSON.parse(raw));
    } catch { /* storage blocked or broken: start with the default */ }
    return typeof initial === "function" ? initial() : initial;
  });
  const set = (next) => setValue((old) => {
    const value = typeof next === "function" ? next(old) : next;
    try { sessionStorage.setItem(key, JSON.stringify(codec.write(value))); } catch { /* ignore */ }
    return value;
  });
  return [value, set];
}
