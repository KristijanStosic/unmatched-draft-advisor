/** HP with its sign: +12, 0, −3. */
export const signed = (v) => (v === "" || v == null ? "?" : v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : "0");

/* dd/mm/yyyy from a stored yyyy-mm-dd date. */
export const fmtDate = (d) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : d || "no date";
};
