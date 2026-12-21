import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { IDBFactory } from "fake-indexeddb";
import { estimate, destinations } from "../src/store/bag.js";
import { applyAction, createState } from "../src/store/state.js";
import { openStore } from "../src/store/database.js";
import { chapters } from "../src/data/chapters.js";

const pace = { type: "add", id: "pace-01", unit: 349900, color: "Chalk / Orange", size: 8 };
const nine = { ...pace, size: 9 };
const delivery = { type: "delivery" };

function shop() {
  const state = createState();
  const guest = state.profiles.guest;
  const act = (action) => applyAction(state, "guest", action);
  const view = (direct = false) => estimate(state.products, guest, state.coupons, direct);
  return { state, guest, act, view };
}

test("campaign galleries have a local side, top, sole and matching on-foot shot", () => {
  const { products } = createState();
  for (const { productId, color, image } of chapters) {
    const product = products.find((p) => p.id === productId);
    assert.ok(product.variants.every((v) => v.color === color && v.images[0] === product.image));
    for (const suffix of ["", "-top", "-sole"]) {
      assert.ok(existsSync("public/products/" + productId + suffix + ".webp"));
    }
    for (const size of ["wide", "thumb"]) assert.ok(existsSync("public" + image + "-" + size + ".webp"));
  }
});

test("both purchase paths reject incomplete, mismatched, stale, invalid and sold-out choices", () => {
  const { act, guest, state } = shop();
  for (const type of ["add", "buyNow"]) {
    for (const fields of [{ size: null }, { color: null }, { color: "White" }, { sku: null },
      { sku: "other" }, { size: 20 }, { unit: 349800 }, { quantity: 2 }, { quantity: 1.1 },
      { quantity: -1 }, { quantity: null }, { quantity: 0 }, { quantity: NaN }]) {
      assert.throws(() => act({ ...pace, type, ...fields }));
    }
    assert.throws(() => act({ type, id: "ridge-mid", unit: 449900, size: 10, color: "Moss / Charcoal" }));
  }
  state.products[0].variants[2].held = 1;
  assert.throws(() => act(pace));
  assert.throws(() => act({ ...pace, type: "buyNow" }));
  assert.deepEqual(guest.bag, []);
  assert.equal(guest.buyNow, undefined);
});

test("edits merge only identical SKUs and leave both lines intact on insufficient stock", () => {
  const { act, guest, view } = shop();
  act(pace);
  act(nine);
  const [a, b] = guest.bag;
  assert.notEqual(a.sku, b.sku);
  assert.equal(view().summary.total, 699800);
  assert.throws(() => act({ ...pace, key: b.key }), /stock/);
  assert.throws(() => act({ ...nine, key: a.key, quantity: 2 }), /stock/);
  assert.equal(view().items.length, 2);
  act({ ...nine, key: a.key });
  assert.deepEqual(guest.bag.map((item) => [item.key, item.quantity, item.size]), [[b.key, 2, 9]]);
  assert.throws(() => act({ ...pace, key: a.key }), /changed/);
  assert.throws(() => act(nine), /stock/);
  assert.throws(() => act({ type: "quantity", key: b.key, delta: -2 }));
});

test("save for later and undo recheck current stock and price, restore once and support removal", () => {
  const { act, guest, view, state } = shop();
  act(pace);
  const key = guest.bag[0].key;
  act({ type: "saveLater", key });
  assert.equal(view().summary.total, 0);
  assert.equal(view().canReview, false);
  act(pace);
  assert.throws(() => act({ type: "restoreLater", key }), /stock/);
  assert.equal(guest.later.length, 1);
  const second = guest.bag[0].key;
  act({ type: "remove", key: second });
  act({ type: "restoreLater", key });
  assert.equal(guest.later.length, 0);
  assert.throws(() => act({ type: "undo", key: second }), /stock/);
  const third = guest.bag[0].key;
  act({ type: "saveLater", key: third });
  state.products[0].price++;
  assert.throws(() => act({ type: "restoreLater", key: third }), /price/);
  assert.throws(() => act({ type: "undo", key: second }), /price/);
  act({ type: "forgetLater", key: third });
  assert.equal(guest.later.length, 0);
  state.products[0].price--;
  act({ type: "undo", key: second });
  assert.throws(() => act({ type: "undo", key: second }));
  assert.equal(view().summary.total, pace.unit);
});

test("sample destinations restrict express and block review when unavailable", () => {
  const { act, view } = shop();
  act(pace);
  assert.throws(() => act({ ...delivery, pin: "123456" }));
  assert.throws(() => act({ ...delivery, method: "overnight" }));
  for (const { pin, express, unavailable } of destinations) {
    act({ ...delivery, pin });
    assert.equal(view().canReview, !unavailable);
    if (express) {
      act({ ...delivery, method: "express" });
      assert.equal(view().summary.delivery, 14900);
    } else {
      assert.equal(view().options.method, "standard");
      assert.throws(() => act({ ...delivery, method: "express" }));
    }
  }
});

test("coupons validate before saving and totals refresh after bag or offer changes", () => {
  const { act, view, state, guest } = shop();
  assert.throws(() => act({ ...delivery, code: "STEP10" }), /Minimum/);
  act(pace);
  assert.throws(() => act({ ...delivery, code: "invalid" }), /Invalid/);
  assert.throws(() => act({ ...delivery, code: "PAST10" }), /Expired/);
  act({ ...delivery, code: " step10 ", method: "express" });
  assert.equal(view().summary.total, 334800);
  assert.equal(view().options.code, "STEP10");
  act({ ...delivery, method: "standard" });
  assert.equal(view().summary.total, 319900);
  state.coupons[0].expired = true;
  assert.equal(view().canReview, false);
  assert.equal(view().summary.total, pace.unit);
  act({ ...delivery, code: "" });
  assert.ok(view().canReview);
  act({ type: "remove", key: guest.bag[0].key });
  act({ type: "add", id: "ledger-derby", size: 6, color: "Chestnut", unit: 299900 });
  assert.equal(view().summary.delivery, 0);
  state.coupons[0].expired = false;
  act({ ...delivery, code: "STEP10" });
  assert.equal(view().summary.delivery, 9900);
  assert.equal(view().summary.total, 279810);
});

test("stock loss, a price change or deletion prevents review and excludes stale units", () => {
  const { act, view, state } = shop();
  act(pace);
  act(nine);
  act({ ...pace, type: "buyNow" });
  state.products[0].variants[2].stock = 0;
  assert.equal(view().summary.total, pace.unit);
  assert.equal(view().canReview, false);
  assert.equal(view(true).canReview, false);
  state.products[0].price++;
  assert.equal(view().summary.total, 0);
  state.products.shift();
  assert.equal(view(true).summary.total, 0);
  assert.match(view(true).items[0].issue, /catalogue/);
});

test("Buy now survives reload independently of the bag, profile, discounts and stock", async () => {
  const env = { indexedDB: new IDBFactory() };
  const store = await openStore(env);
  const send = (action) => store.dispatch("guest", action);
  await send(pace);
  await send(nine);
  await send({ ...delivery, code: "STEP10", pin: "600001" });
  const before = store.snapshot();
  await send({ ...pace, type: "buyNow" });
  const key = store.snapshot().profiles.guest.buyNow.key;
  await send({ ...nine, type: "buyNow", key, quantity: 2 });
  await send({ ...delivery, pin: "110001", method: "express", direct: true });
  const after = (await openStore(env)).snapshot();
  const { products, profiles: { guest, mira }, coupons } = after;
  assert.deepEqual(products, before.products);
  assert.deepEqual(guest.bag, before.profiles.guest.bag);
  assert.deepEqual(guest.bagOptions, before.profiles.guest.bagOptions);
  assert.equal(estimate(products, guest, coupons, true).summary.total, 714700);
  assert.equal(estimate(products, guest, coupons).summary.total, 669800);
  assert.equal(estimate(products, mira, coupons, true).summary.total, 0);
  await send({ ...pace, type: "buyNow" });
  await assert.rejects(send({ ...nine, type: "buyNow", key }), /changed/);
});

test("older profiles open normally and malformed delivery data stays untouched in storage", async () => {
  const env = { indexedDB: new IDBFactory() };
  const initial = await openStore(env);
  assert.equal(initial.temporary, false);
  await initial.dispatch("guest", pace);
  const db = await new Promise((resolve, reject) => {
    const request = env.indexedDB.open("india-on-foot");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const damaged = structuredClone(initial.snapshot());
  damaged.profiles.guest.bagOptions = { code: {}, method: "unknown" };
  db.transaction("store", "readwrite").objectStore("store").put(damaged, "current");
  const fallback = await openStore(env);
  assert.equal(fallback.temporary, true);
  await fallback.dispatch("guest", nine);
  const value = await new Promise((resolve) => {
    const request = db.transaction("store").objectStore("store").get("current");
    request.onsuccess = () => resolve(request.result);
  });
  assert.deepEqual(value, damaged);
  db.close();
});
