import { test } from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { resolveChapters } from "../src/data/chapters.js";
import { createState } from "../src/store/state.js";
import { unitPrice } from "../src/store/pricing.js";

test("each city resolves the expected deep link, live model, time and category shelf", () => {
  const entries = resolveChapters(createState().products);
  assert.deepEqual(entries.map(({ time, city, url, featured, shelf }) =>
    [time, city, url, featured.id, unitPrice(featured), shelf.length]), [
    ["06:12", "Chennai", "/shop?category=Sports", "pace-01", 349900, 4],
    ["09:10", "Delhi", "/shop?category=Formal", "ledger-derby", 299900, 4],
    ["15:30", "Shillong", "/shop?category=Boots", "ridge-mid", 449900, 3],
    ["19:42", "Mumbai", "/shop?category=Sneakers", "night-shift", 329900, 4],
  ]);
  for (const entry of entries) {
    assert.ok(entry.shelf.every((item) => item.category === entry.category));
    assert.equal(entry.shelf[0], entry.featured);
    assert.equal(new Set(entry.shelf.map((item) => item.id)).size, entry.shelf.length);
  }
});

test("campaign assets exist within the per-frame budget", () => {
  for (const { image } of resolveChapters(createState().products)) {
    for (const type of ["avif", "webp"]) {
      assert.ok(statSync("public" + image + "-wide." + type).size < 400000);
      assert.ok(statSync("public" + image + "-portrait." + type).size < 220000);
    }
    assert.ok(statSync("public" + image + "-thumb.webp").size < 30000);
  }
});

test("staff edits change prices while category, variant and photo mismatches suppress links", () => {
  const { products } = createState();
  const pace = products.find((item) => item.id === "pace-01");
  pace.discount = 20;
  assert.equal(unitPrice(resolveChapters(products)[0].featured), 279900);
  pace.variants.forEach((variant) => { variant.images = []; });
  assert.equal(resolveChapters(products)[0].featured, undefined);
  pace.category = "Formal";
  assert.equal(resolveChapters(products)[0].featured, undefined);
  const withoutPace = products.filter((p) => p !== pace);
  assert.equal(resolveChapters(withoutPace)[0].url, "/shop?category=Sports");
  const noSports = withoutPace.filter((p) => p.category !== "Sports");
  assert.deepEqual(resolveChapters(noSports).map((item) => item.city), ["Delhi", "Shillong", "Mumbai"]);
  assert.deepEqual(resolveChapters([]), []);
});

test("size shortcuts use available variants only, across the entire matching edit", () => {
  const { products } = createState();
  const ridge = products.find((item) => item.id === "ridge-mid");
  assert.deepEqual(resolveChapters([ridge])[0].sizes, [6, 7, 8, 9]);
  assert.ok(resolveChapters(products).find((c) => c.slug === "shillong").sizes.includes(11));
});
