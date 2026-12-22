import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { IDBFactory } from "fake-indexeddb";
import { initialProducts } from "../src/data/products.js";
import { available, findVariant, withSamplePhotos } from "../src/store/catalogue.js";
import { openStore } from "../src/store/database.js";
import { createState, resolveLine } from "../src/store/state.js";

const add = { type: "add", id: "pace-01", color: "Chalk / Orange", size: 8, unit: 349900 };
const shoe = initialProducts[0];
const record = { ...shoe, size: 8, color: "Black", quantity: 1 };

function environment(rows = {}) {
  return {
    indexedDB: new IDBFactory(),
    localStorage: {
      getItem(key) {
        const field = key.replace("saishoes_", "");
        assert.ok(["products", "cart", "wishlist", "theme"].includes(field));
        return rows[field] ?? null;
      },
    },
  };
}

test("fresh catalogue retains 20 IDs, four distinct local models and unique SKUs", () => {
  const { products, profiles } = createState();
  assert.equal(products.length, 24);
  assert.deepEqual(products.slice(4).map((p) => p.id), initialProducts.map((p) => p.id));
  const variants = products.flatMap((p) => p.variants);
  assert.equal(new Set(variants.map((v) => v.sku)).size, variants.length);
  for (const product of products.slice(0, 4)) {
    assert.ok(existsSync("public" + product.image));
    assert.ok(product.variants.every((v) => v.images[0] === product.image));
  }
  const photos = new Set();
  for (const product of products.slice(4)) {
    for (const color of product.colors) {
      const path = "/products/catalogue-" + product.id + "-" + color.toLowerCase() + ".webp";
      assert.ok(existsSync("public" + path), path);
      assert.ok(product.variants.filter((v) => v.color === color).every((v) => v.images[0] === path));
      photos.add(path);
    }
  }
  assert.equal(photos.size, 39);
  assert.deepEqual(Object.keys(profiles), ["guest", "mira", "kabir", "staff"]);
});

test("sample photos fill empty stock records while preserving staff assignments and explicit blanks", () => {
  const product = createState().products.find((entry) => entry.id === 1);
  const old = {
    ...product,
    colorImages: [{ color: "White", src: "" }],
    variants: product.variants.map((variant) => ({ ...variant, stock: 2, held: 1, images: [] })),
  };
  const refreshed = withSamplePhotos(old);
  for (const variant of refreshed.variants) {
    assert.equal(variant.stock, 2);
    assert.equal(variant.held, 1);
    assert.deepEqual(variant.images, variant.color === "Black" ? ["/products/catalogue-1-black.webp"] : []);
  }
  assert.ok(old.variants.every((variant) => variant.images.length === 0));
  assert.equal(withSamplePhotos({ ...old, brand: "Edited brand" }).variants[0].images.length, 0);
  assert.equal(withSamplePhotos(refreshed), refreshed);
});

test("an existing IndexedDB store gets catalogue photos without clearing shop data", async () => {
  const env = environment();
  const store = await openStore(env);
  await store.dispatch("guest", add);
  await store.dispatch("mira", { type: "wishlist", id: 1 });
  const saved = structuredClone(store.snapshot());
  const product = saved.products.find((entry) => entry.id === 1);
  product.variants.forEach((variant) => { variant.images = []; });
  product.variants[0].stock = 3;
  const db = await new Promise((resolve, reject) => {
    const request = env.indexedDB.open("india-on-foot");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  await new Promise((resolve, reject) => {
    const transaction = db.transaction("store", "readwrite");
    transaction.objectStore("store").put(saved, "current");
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error);
  });
  db.close();
  const refreshed = await openStore(env);
  assert.deepEqual(refreshed.snapshot().profiles, saved.profiles);
  const variant = refreshed.snapshot().products.find((entry) => entry.id === 1).variants[0];
  assert.equal(variant.stock, 3);
  assert.equal(variant.images[0], "/products/catalogue-1-black.webp");
  await refreshed.dispatch("guest", { type: "view", id: 1 });
  assert.deepEqual(refreshed.snapshot().profiles.guest.bag, saved.profiles.guest.bag);
  assert.equal(refreshed.snapshot().products.find((entry) => entry.id === 1).variants[0].images[0], variant.images[0]);
});

test("held units and inactive sizes are unavailable", () => {
  const product = createState().products[0];
  const eight = findVariant(product, 8, add.color);
  assert.equal(available(eight), 1);
  assert.equal(available(findVariant(product, 9, add.color)), 2);
  assert.equal(available({ ...eight, held: 2 }), 0);
  assert.equal(available({ ...eight, active: false }), 0);
  assert.equal(available(undefined), 0);
});

test("legacy migration preserves edits, staff IDs, deleted products, theme, and original keys", async () => {
  const edited = { ...shoe, name: "Local edit", gallery: [shoe.image, shoe.image] };
  const rows = {
    products: JSON.stringify([edited, { ...shoe, id: 1780000000000 }]),
    cart: JSON.stringify([record, record, { ...record, size: null }, { ...record, id: 5 }]),
    wishlist: "[1,5,5]", theme: "dark", users: "untouched", auth: "untouched",
  };
  const original = { ...rows };
  const env = environment(rows);
  const store = await openStore(env);
  assert.equal(store.temporary, false);
  const { products, profiles, theme, migrationVersion } = store.snapshot();
  assert.equal(migrationVersion, 1);
  assert.equal(theme, "dark");
  assert.equal(products.length, 6);
  assert.equal(products[4].name, "Local edit");
  assert.equal(products[4].gallery.length, 1);
  assert.equal(products[5].id, 1780000000000);
  assert.deepEqual(profiles.guest.wishlist, [1, 5]);
  const lines = profiles.guest.bag.map((item) => resolveLine(products, item));
  assert.equal(lines[0].quantity, 2);
  assert.equal(lines[0].issue, undefined);
  assert.match(lines[1].issue, /Choose/);
  assert.match(lines[2].issue, /catalogue/);
  assert.deepEqual(rows, original);
  assert.ok(!JSON.stringify(store.snapshot()).includes("untouched"));
  await store.dispatch("guest", { type: "add", key: lines[1].key, id: 1, color: "Black", size: 8, unit: 719900 });
  env.localStorage.getItem = () => assert.fail("legacy keys must not be reread");
  const restored = await openStore(env);
  assert.equal(restored.temporary, false);
  assert.equal(restored.snapshot().profiles.guest.bag[0].quantity, 3);
  await restored.dispatch("staff", { type: "reset" });
  const reset = (await openStore(env)).snapshot();
  assert.ok(reset.resetAt);
  assert.deepEqual(reset.profiles.guest.bag, []);
  assert.equal(reset.theme, "dark");
});

test("empty legacy array is intentional and damaged records do not break valid entries", () => {
  assert.equal(createState(environment({ products: "[]" }).localStorage).products.length, 4);
  const { products, warnings, profiles } = createState(environment({
    products: JSON.stringify([null, { id: 2 }, shoe]), wishlist: "{}", cart: "{",
  }).localStorage);
  assert.equal(products.length, 5);
  assert.equal(warnings.length, 3);
  assert.deepEqual(profiles.guest.bag, []);
  assert.equal(createState(environment({ products: "{" }).localStorage).products.length, 24);
});

test("denied storage falls back to an isolated, usable temporary session", async () => {
  const env = { get localStorage() { throw new Error("Denied"); }, get indexedDB() { throw new Error("Denied"); } };
  const store = await openStore(env);
  assert.equal(store.temporary, true);
  await store.dispatch("guest", add);
  await assert.rejects(store.dispatch("guest", add));
  assert.equal(store.snapshot().profiles.guest.bag[0].quantity, 1);
  assert.deepEqual((await openStore(env)).snapshot().profiles.guest.bag, []);
});

test("an unreadable version stays intact while temporary changes remain in memory", async () => {
  const env = environment();
  await openStore(env);
  const db = await new Promise((resolve, reject) => {
    const request = env.indexedDB.open("india-on-foot");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const unknown = { version: 2, data: "preserve" };
  const tx = db.transaction("store", "readwrite");
  tx.objectStore("store").put(unknown, "current");
  const store = await openStore(env);
  assert.equal(store.temporary, true);
  await store.dispatch("guest", add);
  const saved = await new Promise((resolve, reject) => {
    const get = db.transaction("store").objectStore("store").get("current");
    get.onsuccess = () => resolve(get.result);
    get.onerror = () => reject(get.error);
  });
  assert.deepEqual(saved, unknown);
  db.close();
});

test("stock guard is atomic across tabs and profiles keep separate bags and saves", async () => {
  const env = environment();
  const [a, b] = await Promise.all([openStore(env), openStore(env)]);
  const race = await Promise.allSettled([a.dispatch("guest", add), b.dispatch("guest", add)]);
  assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
  await a.dispatch("guest", { ...add, size: 9 });
  await b.dispatch("guest", { ...add, size: 9 });
  await b.dispatch("mira", { type: "wishlist", id: add.id });
  const { profiles } = b.snapshot();
  assert.deepEqual(profiles.guest.bag.map((item) => item.quantity), [1, 2]);
  assert.deepEqual(profiles.mira.bag, []);
  assert.deepEqual(profiles.mira.wishlist, [add.id]);
  assert.deepEqual(profiles.guest.wishlist, []);
  await assert.rejects(a.dispatch("guest", { type: "quantity", key: profiles.guest.bag[1].key, delta: 1 }));
});

test("reject missing, mismatched, stale and sold-out entries without committing", async () => {
  const store = await openStore(environment());
  for (const diff of [{ size: null }, { color: "Red" }, { quantity: -2 }, { quantity: 1.5 }, { unit: 1 },
    { id: "ridge-mid", color: "Moss / Charcoal", size: 10, unit: 449900 }]) {
    await assert.rejects(store.dispatch("guest", { ...add, ...diff }));
  }
  assert.equal(store.snapshot().revision, 0);
});

test("staff create, edit and delete persist and trigger bag review on price or availability change", async () => {
  const env = environment();
  const store = await openStore(env);
  await store.dispatch("guest", add);
  const fields = { ...store.snapshot().products[0], price: 3200, name: "Edited Pace" };
  const action = { type: "saveProduct", id: add.id, fields };
  await assert.rejects(store.dispatch("mira", action));
  await store.dispatch("staff", action);
  const refreshed = await openStore(env);
  const { products, profiles } = refreshed.snapshot();
  assert.equal(products[0].name, "Edited Pace");
  assert.equal(available(findVariant(products[0], 8, add.color)), 1);
  assert.match(resolveLine(products, profiles.guest.bag[0]).issue, /Price changed/);
  await refreshed.dispatch("staff", { type: "deleteProduct", id: add.id });
  await refreshed.dispatch("staff", { type: "saveProduct", fields: shoe });
  const current = (await openStore(env)).snapshot();
  assert.ok(current.products[0].id > 20);
  assert.match(resolveLine(current.products, profiles.guest.bag[0]).issue, /catalogue/);
});
