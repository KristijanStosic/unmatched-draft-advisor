import test from "node:test";
import assert from "node:assert/strict";
import { groupVariants } from "../src/lib/heroGroups.js";

test("variants are listed directly below their parent", () => {
  const list = [
    { slug: "triss", parent: "yennefer-triss" },
    { slug: "yennefer", parent: "yennefer-triss" },
    { slug: "yennefer-triss" },
    { slug: "zorro" },
  ];
  assert.deepEqual(groupVariants(list).map((h) => h.slug), ["yennefer-triss", "triss", "yennefer", "zorro"]);
  // a variant whose parent is not in the list stays where it is
  assert.deepEqual(groupVariants([{ slug: "triss", parent: "yennefer-triss" }]).map((h) => h.slug), ["triss"]);
});
