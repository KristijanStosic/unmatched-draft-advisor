// Which stages exist for a format, in order.
// Which stages exist for a format, in order.
export function stagesFor({ preBans, hasPostBans }) {
  return [
    ...(preBans > 0 ? ["pre"] : []),
    "pick",
    ...(hasPostBans ? ["cross", "self"] : []),
    "done",
  ];
}
