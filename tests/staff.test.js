import { test } from "node:test";
import assert from "node:assert/strict";
import { IDBFactory } from "fake-indexeddb";
import { openStore } from "../src/store/database.js";
import { checkoutReview } from "../src/store/checkout.js";
import { orderQueue, staffMetrics } from "../src/store/staff.js";
import { personas } from "../src/store/state.js";
import { resolveChapters } from "../src/data/chapters.js";

const pace = { type: "add", id: "pace-01", color: "Chalk / Orange", size: 8, unit: 349900 };
const skyline = { name: "Sample Runner", brand: "Sai Shoes", category: "Sports", sizes: [8, 9],
  colors: ["Chalk", "Black"], price: 3500, image: "" };
const media = [{ color: "Chalk", src: "/products/pace-01.webp" }, { color: "Black", src: "/products/night-shift.webp" }];
const coupon = { type: "editCoupon", code: "STEP10", minimum: 199900, percent: 10, cap: 15000, expired: false };

async function open() {
  const env = { indexedDB: new IDBFactory() };
  const store = await openStore(env);
  return { env, store, send: (actor, action) => store.dispatch(actor, action), state: store.snapshot };
}

async function place(fixture, actor, payment = "upi") {
  await fixture.send(actor, pace);
  const state = fixture.state();
  const review = checkoutReview(state.products, state.profiles[actor], state.coupons);
  return fixture.send(actor, { type: "checkout", attemptId: actor, review, payment, outcome: "success" });
}

test("per-colour images persist, keep each SKU's inventory and refuse reused or external paths", async () => {
  const f = await open();
  await f.send("staff", { type: "saveProduct", fields: { ...skyline, colorImages: media } });
  const saved = f.state().products[0];
  assert.deepEqual(saved.variants.map((v) => v.images[0]), [media[0].src, media[0].src, media[1].src, media[1].src]);
  await f.send("staff", { type: "stock", id: saved.id, sku: saved.variants[0].sku, stock: 1 });
  await f.send("staff", { type: "saveProduct", id: saved.id, fields: { ...skyline, sizes: [8, 9, 10] } });
  const after = (await openStore(f.env)).snapshot().products[0];
  assert.equal(after.variants[0].stock, 1);
  assert.equal(after.variants[2].images[0], media[0].src);
  for (const src of [media[0].src, "/campaign/chennai-wide.webp", "outside"]) {
    await assert.rejects(f.send("staff", { type: "saveProduct", id: saved.id, fields: {
      ...skyline, colorImages: [media[0], { color: "Black", src }],
    } }));
  }
  assert.deepEqual(f.state().products[0], after);
});

test("chapter assignment leads the edit and keeps the photographed link accurate after a deletion", async () => {
  const f = await open();
  await f.send("staff", { type: "saveProduct", fields: skyline });
  const id = f.state().products[0].id;
  const assign = { type: "featureChapter", slug: "chennai", productId: id };
  await assert.rejects(f.send("guest", assign), /staff/);
  await assert.rejects(f.send("staff", { ...assign, slug: "delhi" }));
  await f.send("staff", assign);
  const read = () => resolveChapters(f.state().products, f.state().chapterPicks)[0];
  assert.equal(read().shelf[0].id, id);
  assert.equal(read().featured.id, pace.id);
  await f.send("staff", { type: "deleteProduct", id });
  assert.equal(read().shelf[0].id, pace.id);
});

test("coupon edits reprice the bag and invalidate a pending confirmation without placing an order", async () => {
  const f = await open();
  await f.send("mira", pace);
  await f.send("mira", { type: "delivery", code: "STEP10" });
  const review = () => checkoutReview(f.state().products, f.state().profiles.mira, f.state().coupons);
  assert.equal(review().summary.total, 319900);
  await f.send("mira", { type: "checkout", attemptId: "pending", review: review(), payment: "upi", outcome: "pending" });
  await assert.rejects(f.send("mira", coupon), /staff/);
  await f.send("staff", coupon);
  assert.equal(review().summary.total, 334900);
  const result = await f.send("mira", { type: "resolveCheckout", attemptId: "pending", outcome: "success" });
  assert.equal(result.status, "changed");
  assert.equal(f.state().profiles.mira.orders.length, 0);
  assert.equal(f.state().profiles.mira.bag.length, 1);
});

test("staff advance and inspect the last-pair exchange for its owner, then close the owner's ticket", async () => {
  const f = await open();
  await f.send("kabir", pace);
  const { orderId } = await place(f, "mira", "cod");
  const profiles = () => f.state().profiles;
  const order = () => profiles().mira.orders[0];
  const variant = (size) => f.state().products.find((p) => p.id === pace.id).variants.find((v) => v.size === size);
  const staff = (type, values = {}, ownerId = "mira", actor = "staff") => f.send(actor, {
    type: "staffOrder", ownerId, operation: { type, orderId, ...values },
  });
  await assert.rejects(staff("advanceDelivery", { expected: "placed", target: "delivered" }, "mira", "guest"), /staff/);
  await assert.rejects(staff("advanceDelivery", { expected: "placed", target: "delivered" }, "kabir"), /unavailable/);
  await assert.rejects(staff("buyAgain"), /operation/);
  assert.equal(variant(8).stock, 0);
  await staff("advanceDelivery", { expected: "placed", target: "delivered" });
  assert.equal(order().payment.status, "paid");
  await f.send("mira", { type: "requestAftercare", orderId, index: 0, kind: "exchange", reason: "Fit issue", sku: variant(9).sku });
  for (const expected of ["requested", "approved", "picked up", "inspected", "dispatched"]) {
    await staff("stepAftercare", { index: 0, caseId: order().returns[0].id, expected, step: "advance" });
    if (expected === "requested") assert.equal(variant(9).held, 1);
    if (expected === "picked up") assert.equal(variant(8).stock, 1);
  }
  await f.send("mira", { type: "orderSupport", orderId, topic: "Size exchange" });
  const ticketId = order().tickets[0].id;
  await staff("resolveTicket", { ticketId });
  await assert.rejects(staff("resolveTicket", { ticketId }));
  await assert.rejects(f.send("mira", { type: "resolveTicket", orderId, ticketId }));
  const fresh = (await openStore(f.env)).snapshot();
  assert.ok(fresh.profiles.mira.notifications.some((entry) => entry.label === "Support ticket resolved · Size exchange"));
  assert.equal(fresh.profiles.mira.orders[0].tickets[0].status, "resolved");
  assert.equal(fresh.profiles.kabir.orders.length, 0);
  assert.equal(fresh.profiles.kabir.bag.length, 1);
  assert.equal(fresh.profiles.kabir.notifications, undefined);
  const metrics = staffMetrics(orderQueue(fresh.profiles, personas), fresh.products);
  assert.equal(metrics.placed, 1);
  assert.equal(metrics.delivered, pace.unit);
  assert.equal(metrics.collected, pace.unit);
  assert.deepEqual(metrics.sizes, [["UK 8", 1]]);
});

test("staff totals account for cancellations, unpaid COD and partial refunds", () => {
  const record = (status, payment, partial = 0, cancellationRefund = 0) => ({ order: {
    receipt: { summary: { total: 50000 }, items: [{ size: 8, sizeSystem: "UK", quantity: 1 }] },
    fulfilment: { status }, payment: { status: payment }, returns: [{ refund: partial }], cancellationRefund,
  } });
  const result = staffMetrics([record("delivered", "paid", 10000), record("placed", "due"),
    record("cancelled", "void"), record("cancelled", "refunded", 0, 50000)], []);
  assert.deepEqual(result, { placed: 4, delivered: 50000, refunds: 60000, collected: 40000,
    sizes: [["UK 8", 2]], lowStock: [] });
});

test("demo reset clears staff settings and only rewrites the demo store", async () => {
  const legacy = new Map([["unrelated", "keep"], ["saishoes_theme", "dark"]]);
  const env = { indexedDB: new IDBFactory(), localStorage: { getItem: (key) => legacy.get(key) } };
  const store = await openStore(env);
  await store.dispatch("staff", { type: "featureChapter", slug: "chennai", productId: pace.id });
  await store.dispatch("staff", coupon);
  await store.dispatch("staff", { type: "reset" });
  const restored = (await openStore(env)).snapshot();
  assert.equal(restored.chapterPicks, undefined);
  assert.equal(restored.coupons[0].cap, 30000);
  assert.equal(restored.theme, "dark");
  assert.equal(legacy.get("unrelated"), "keep");
});
