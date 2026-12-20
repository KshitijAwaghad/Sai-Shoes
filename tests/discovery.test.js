import { test } from "node:test";
import assert from "node:assert/strict";
import { IDBFactory } from "fake-indexeddb";
import { createState, applyAction } from "../src/store/state.js";
import { openStore } from "../src/store/database.js";
import { choices, discover, readFilters, resolveAlerts, shopUrl } from "../src/store/discovery.js";
import { unitPrice } from "../src/store/pricing.js";

const filters = (query) => readFilters(new URLSearchParams(query));
const catalogue = createState().products;

test("filter links round trip, including legacy category values, punctuation and sort", () => {
  const query = filters("q=pace+01&category=Sports&brand=Sai+Shoes&activity=Running&size=8&colour=Chalk+%2F+Orange&available=true&min=100&max=3500&sort=name&page=2");
  assert.deepEqual(filters(shopUrl(query).split("?")[1]), query);
  assert.deepEqual(discover(catalogue, query).items.map((p) => p.id), ["pace-01"]);
  assert.equal(discover(catalogue, filters("category=Boots")).count, 3);
  assert.equal(shopUrl(filters("")), "/shop");
  assert.equal(filters("sort=bogus&page=-5&max=-1").page, 1);
  assert.equal(filters("sort=bogus&page=-5&max=-1").sort, "featured");
  assert.deepEqual(choices([]).category, []);
});

test("combined brand, name, activity and category search uses the local catalogue", () => {
  for (const q of ["SAI ridge", "boot", "outdoor", "Moss charcoal"]) {
    assert.ok(discover(catalogue, { q }).items.some((p) => p.id === "ridge-mid"));
  }
  assert.equal(discover(catalogue, { q: "nonexistent pair" }).count, 0);
  assert.equal(discover(catalogue, { category: "Boots", activity: "Office" }).count, 0);
});

test("sorting and eight-pair pages use the displayed price and clamp a stale page", () => {
  const result = discover(catalogue, filters("brand=Nike&max=7500"));
  assert.ok(result.items.some((p) => p.id === 1 && unitPrice(p) === 719900));
  assert.equal(discover(catalogue, filters("brand=Nike&max=7198")).count, 0);
  assert.equal(discover(catalogue, filters("min=7500&max=1000")).count, 0);
  assert.equal(discover(catalogue, filters("max=0")).count, 0);
  for (const sort of ["price-asc", "price-desc"]) {
    const items = [1, 2, 3].flatMap((page) => discover(catalogue, { sort, page }).items);
    assert.equal(new Set(items.map((p) => p.id)).size, 24);
    const prices = items.map(unitPrice);
    assert.deepEqual(prices, prices.slice().sort((a, b) => sort === "price-asc" ? a - b : b - a));
  }
  assert.equal(discover(catalogue, { page: 99 }).current, 3);
});

test("size, colour and available stock must coincide on one active SKU", () => {
  const product = structuredClone(catalogue.find((p) => p.id === 1));
  const target = product.variants.find((v) => v.size === 8 && v.color === "Black");
  const query = filters("size=8&color=Black&available=1");
  assert.equal(discover([product], query).count, 1);
  target.held = target.stock;
  assert.equal(discover([product], query).count, 0);
  assert.equal(discover([product], { ...query, available: false }).count, 1);
  target.held = 0;
  target.active = false;
  assert.equal(discover([product], { ...query, available: false }).count, 0);
});

test("finder excludes a sold-out size, and relaxing the cap recovers a match", () => {
  const query = filters("finder=1&activity=Outdoor&size=10&max=4500&available=1");
  assert.equal(discover(catalogue, query).count, 0);
  assert.ok(discover(catalogue, { ...query, max: "6000" }).count > 0);
  assert.deepEqual(discover(catalogue, { ...query, size: "9" }).items.map((p) => p.id), ["ridge-mid"]);
});

test("new discovery lists work with earlier profiles, stay bounded and isolate demo shoppers", () => {
  const state = createState();
  const profile = state.profiles.guest;
  delete profile.searches;
  delete profile.compare;
  for (let id = 1; id <= 10; id++) {
    applyAction(state, "guest", { type: "view", id });
    applyAction(state, "guest", { type: "search", query: "shoe " + id });
  }
  applyAction(state, "guest", { type: "view", id: 7 });
  applyAction(state, "guest", { type: "search", query: " Shoe 8 " });
  assert.deepEqual(profile.recent, [7, 10, 9, 8, 6, 5, 4, 3]);
  assert.deepEqual(profile.searches, ["Shoe 8", "shoe 10", "shoe 9", "shoe 7", "shoe 6", "shoe 5"]);
  for (const id of ["pace-01", 7, 9]) applyAction(state, "guest", { type: "compare", id });
  assert.throws(() => applyAction(state, "guest", { type: "compare", id: 4 }), /three/);
  assert.deepEqual(state.profiles.mira.compare, []);
  applyAction(state, "staff", { type: "deleteProduct", id: 7 });
  assert.ok(!profile.recent.includes(7));
  assert.deepEqual(profile.compare, ["pace-01", 9]);
  applyAction(state, "guest", { type: "clearHistory", list: "searches" });
  assert.deepEqual(profile.searches, []);
  assert.throws(() => applyAction(state, "guest", { type: "clearHistory", list: "bag" }));
});

test("restock watches track one SKU across transactions and reloads, and reject invalid stock", async () => {
  const env = { indexedDB: new IDBFactory() };
  const store = await openStore(env);
  const ridge = store.snapshot().products.find((p) => p.id === "ridge-mid");
  const id = ridge.id;
  const sku = ridge.variants.find((v) => v.size === 10).sku;
  const action = { type: "alert", id, sku };
  const stock = { type: "stock", id, sku, stock: 1 };
  await store.dispatch("mira", action);
  const status = (state) => resolveAlerts(state.products, state.profiles.mira.alerts)[0];
  assert.equal(status(store.snapshot()).ready, false);
  await assert.rejects(store.dispatch("guest", stock), /staff/);
  await assert.rejects(store.dispatch("staff", { ...stock, stock: -1 }), /stock/);
  await store.dispatch("staff", stock);
  const next = await openStore(env);
  assert.equal(status(next.snapshot()).ready, true);
  assert.deepEqual(next.snapshot().profiles.guest.alerts, []);
  await assert.rejects(next.dispatch("guest", action), /awaiting/);
  await next.dispatch("staff", { ...stock, stock: 0 });
  assert.equal(status(next.snapshot()).ready, false);
  await next.dispatch("staff", { type: "deleteProduct", id });
  assert.equal(status(next.snapshot()).product, undefined);
  await next.dispatch("mira", action);
  assert.deepEqual(next.snapshot().profiles.mira.alerts, []);
});
