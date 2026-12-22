import { test } from "node:test";
import assert from "node:assert/strict";
import { IDBFactory } from "fake-indexeddb";
import { openStore } from "../src/store/database.js";
import { checkoutReview } from "../src/store/checkout.js";
import { day, eligible, journey } from "../src/store/orders.js";

const pace = { type: "add", id: "pace-01", color: "Chalk / Orange", size: 8, unit: 349900 };
const sku = (size) => "pace-01:Chalk%20%2F%20Orange:" + size;

async function fixture({ payment = "upi", many = false, code = "STEP10", method = "standard" } = {}) {
  const env = { indexedDB: new IDBFactory() };
  let store = await openStore(env);
  const dispatch = (action, actor = "guest") => store.dispatch(actor, action);
  await dispatch(pace);
  if (many) await dispatch({ ...pace, size: 9 });
  await dispatch({ type: "delivery", code, method });
  const before = store.snapshot();
  await dispatch({ type: "checkout", attemptId: "order", payment, outcome: "success",
    review: checkoutReview(before.products, before.profiles.guest, before.coupons) });
  const id = store.snapshot().profiles.guest.orders[0].id;
  const send = (type, values = {}, actor) => dispatch({ type, orderId: id, ...values }, actor);
  const order = () => store.snapshot().profiles.guest.orders[0];
  const profile = () => store.snapshot().profiles.guest;
  const variant = (size) => store.snapshot().products[0].variants.find((v) => v.size === size);
  const advance = (target) => send("advanceDelivery", { target, expected: order().fulfilment.status });
  const request = (kind = "return") => send("requestAftercare", { kind, index: 0, reason: "Fit issue", sku: sku(9) });
  const step = (value = "advance") => send("stepAftercare", {
    index: 0, step: value, expected: order().returns[0].status, caseId: order().returns[0].id,
  });
  const reload = async () => { store = await openStore(env); };
  return { env, send, dispatch, order, profile, variant, advance, request, step, reload };
}

test("delivery jump emits every event and collects COD only at delivery", async () => {
  const f = await fixture({ payment: "cod" });
  assert.equal(f.order().payment.status, "due");
  await f.advance("in transit");
  assert.equal(f.order().payment.status, "due");
  await assert.rejects(f.send("cancelOrder"), /dispatch/);
  await f.advance("delivered");
  await f.reload();
  const order = f.order();
  assert.deepEqual(order.fulfilment.events.map((event) => event.status), journey);
  assert.equal(order.fulfilment.deliveredAt, order.receipt.placedAt + 3 * day);
  assert.equal(order.payment.status, "paid");
  await assert.rejects(f.advance("delivered"), /changed/);
});

test("cancel COD without refund and restore inventory once, including concurrent attempts", async () => {
  const f = await fixture({ payment: "cod" });
  await f.advance("packed");
  const other = await openStore(f.env);
  const results = await Promise.allSettled([f.send("cancelOrder"),
    other.dispatch("guest", { type: "cancelOrder", orderId: f.order().id })]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  await f.reload();
  assert.equal(f.order().cancellationRefund, 0);
  assert.equal(f.order().payment.status, "void");
  assert.equal(f.variant(8).stock, 1);
  await assert.rejects(f.advance("delivered"), /changed/);
});

test("prepaid cancellation includes original shipping and discount", async () => {
  const f = await fixture({ method: "express" });
  await f.send("cancelOrder");
  assert.equal(f.order().cancellationRefund, 334800);
  assert.equal(f.variant(8).stock, 1);
});

test("partial refund uses the recorded unit allocation and inspection restores just that unit", async () => {
  const f = await fixture({ many: true, method: "express" });
  await f.advance("delivered");
  const original = structuredClone(f.order().receipt);
  await f.request();
  for (const expected of ["approved", "picked up", "inspected", "refunded"]) {
    await f.step();
    assert.equal(f.order().returns[0].status, expected);
  }
  assert.equal(f.order().returns[0].refund, 334900);
  await f.reload();
  assert.deepEqual(f.order().receipt, original);
  assert.equal(f.variant(8).stock, 1);
  assert.equal(f.variant(9).stock, 1);
  assert.equal(f.order().returns[1].status, "none");
  await assert.rejects(f.request(), /already/);
  await assert.rejects(f.step(), /complete/);
});

test("Pace exchange holds UK 9, returns UK 8 at inspection and consumes the hold on replacement dispatch", async () => {
  const f = await fixture();
  await f.advance("delivered");
  await f.request("exchange");
  assert.equal(f.variant(9).held, 0);
  await f.step();
  assert.equal(f.variant(9).held, 1);
  await assert.rejects(f.dispatch({ type: "deleteProduct", id: pace.id }, "staff"), /held/);
  await f.reload();
  assert.equal(f.variant(8).stock, 0);
  await f.step();
  await f.step();
  assert.equal(f.variant(8).stock, 1);
  await f.step();
  await f.reload();
  assert.equal(f.variant(9).held, 0);
  assert.equal(f.variant(9).stock, 1);
  assert.equal(f.order().returns[0].replacement.shipmentId, f.order().id + "-X1");
  await f.step();
  assert.equal(f.order().returns[0].status, "exchanged");
  assert.equal(f.order().returns[0].refund, undefined);
});

test("rejection and cancellation release holds and allow a new eligible return request", async () => {
  const f = await fixture();
  await f.advance("delivered");
  for (const step of ["reject", "cancel"]) {
    await f.request("exchange");
    await f.step();
    assert.equal(f.variant(9).held, 1);
    await f.step(step);
    assert.equal(f.variant(9).held, 0);
    assert.equal(f.variant(8).stock, 0);
    assert.ok(f.order().returns[0].resolution);
  }
  await f.request();
  await f.step();
  await f.step();
  await f.step("reject");
  assert.equal(f.order().returns[0].status, "rejected");
  assert.equal(f.variant(8).stock, 0);
});

test("replacement sale before approval rejects exchange and offers return", async () => {
  const f = await fixture();
  await f.advance("delivered");
  await f.request("exchange");
  await f.dispatch({ type: "stock", id: pace.id, sku: sku(9), stock: 0 }, "staff");
  await f.step();
  assert.match(f.order().returns[0].resolution, /return/);
  await assert.rejects(f.request("exchange"), /unavailable/);
  await f.request();
  assert.equal(f.order().returns[0].kind, "return");
});

test("seven-day boundary, delivery-only reviews, support and notification isolation", async () => {
  const f = await fixture();
  const review = { index: 0, stars: 5, fit: "True to size" };
  await assert.rejects(f.send("fitReview", review), /after delivery/);
  await assert.rejects(f.send("orderSupport", { topic: "Order help" }, "mira"), /profile/);
  await f.advance("delivered");
  await f.send("fitReview", review);
  await assert.rejects(f.send("fitReview", review), /already/);
  const delivered = f.order().fulfilment.deliveredAt;
  assert.ok(eligible(f.order(), delivered + 7 * day));
  assert.equal(eligible(f.order(), delivered + 7 * day + 1), false);
  for (let i = 0; i < 8; i++) await f.send("advanceDemoDay");
  await f.reload();
  await assert.rejects(f.request(), /seven/);
  await f.send("orderSupport", { topic: "Refund status" });
  await assert.rejects(f.send("orderSupport", { topic: "Refund status" }), /already/);
  await f.send("readOrderNotifications", {}, "mira");
  await f.reload();
  assert.ok(f.profile().notifications.some((entry) => !entry.read));
  await f.send("readOrderNotifications");
  assert.ok(f.profile().notifications.every((entry) => entry.read));
  assert.equal(f.order().tickets.length, 1);
});

test("buy again uses current stock and price while the original receipt survives catalogue deletion", async () => {
  const f = await fixture();
  const original = structuredClone(f.order().receipt);
  const key = original.items[0].key;
  await assert.rejects(f.send("buyAgain", { key, unit: pace.unit }), /stock/);
  await f.send("cancelOrder");
  await f.send("buyAgain", { key, unit: pace.unit });
  assert.equal(f.profile().bag[0].sku, sku(8));
  await f.dispatch({ type: "deleteProduct", id: pace.id }, "staff");
  await f.reload();
  assert.deepEqual(f.order().receipt, original);
  await assert.rejects(f.send("buyAgain", { key, unit: pace.unit }));
});
