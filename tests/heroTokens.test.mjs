import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import tokens from "../src/data/heroTokens.json" with { type: "json" };
import heroes from "../src/data/heroes.json" with { type: "json" };

test("every token entry belongs to a hero and has its pictures", () => {
  const slugs = new Set(heroes.map((h) => h.slug));
  for (const [slug, cfg] of Object.entries(tokens)) {
    assert.ok(slugs.has(slug), `${slug} is a hero`);
    assert.ok(cfg.tokens.length > 0);
    if (cfg.ring) assert.ok(cfg.ring === true || typeof cfg.ring === "object", `${slug} ring`);
    for (const t of cfg.tokens) {
      assert.ok(t.name && (t.image || t.faces), `${slug} token needs a name and an image (or faces)`);
      assert.ok(t.scale === undefined || (typeof t.scale === "number" && t.scale > 0 && t.scale <= 3), `${slug}/${t.name} scale`);
      if (t.static) {
        assert.ok(existsSync(new URL(`../public/tokens/${t.image}.${t.ext ?? "webp"}`, import.meta.url)), `missing public/tokens/${t.image}.${t.ext ?? "webp"}`);
        continue;
      }
      if (t.faces) {
        assert.equal(t.faces.length, 2, `${slug}/${t.name} needs two faces`);
        assert.ok([0, 1, "first", "second"].includes(t.start ?? 0), `${slug}/${t.name} start`);
        for (const f of t.faces) assert.ok(existsSync(new URL(`../public/tokens/${f}.${t.ext ?? "webp"}`, import.meta.url)), `missing public/tokens/${f}.${t.ext ?? "webp"}`);
        continue;
      }
      assert.ok(["active", "inactive"].includes(t.start) || (Number.isInteger(t.start) && t.start >= 0 && t.start <= (t.copies ?? 1)), `${slug}/${t.name} start`);
      assert.ok(Number.isInteger(t.copies ?? 1) && (t.copies ?? 1) >= 1, `${slug}/${t.name} copies`);
      const files = t.twoSided === false ? [`${t.image}.webp`] : [`${t.image}-active.webp`, `${t.image}-inactive.webp`];
      for (const f of files) assert.ok(existsSync(new URL(`../public/tokens/${f}`, import.meta.url)), `missing public/tokens/${f}`);
    }
  }
});
