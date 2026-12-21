import { test } from "node:test";
import assert from "node:assert/strict";
import { IDBFactory } from "fake-indexeddb";
import { openStore } from "../src/store/database.js";
import { createState, applyAction } from "../src/store/state.js";
import { checkoutReview, pendingAttempt } from "../src/store/checkout.js";

const pace = { type: "add", id: "pace-01", size: 8, color: "Chalk / Orange", unit: 349900 };
const nine = { ...pace, size: 9 };
const delivery = { type: "delivery" };
const resolve = (attemptId, outcome) => ({ type: "resolveCheckout", attemptId, outcome });
const stock = (state, size = 8) => state.products[0].variants.find((v) => v.size === size);
function request(state, attemptId, options = {}) {
  const { actor = "guest", direct = false, outcome = "success", payment = "upi" } = options;
  const review = checkoutReview(state.products, state.profiles[actor], state.coupons, direct);
  return { type: "checkout", attemptId, review, outcome, payment };
}
const environment = () => ({ indexedDB: new IDBFactory() });

test("guest checkout atomically saves a receipt, per-unit paise, offer use, placed event and exact inventory", async () => {
  const env = environment();
  const store = await openStore(env);
  const send = (action) => store.dispatch("guest", action);
  await send(pace);
  await send({ ...nine, quantity: 2 });
  await send({ ...delivery, code: "STEP10", method: "express", pin: "400001" });
  const action = request(store.snapshot(), "one");
  const result = await send(action);
  assert.equal(result.status, "success");
  assert.deepEqual(await send(action), result);
  assert.deepEqual(await send(resolve("one", "failure")), result);
  const after = (await openStore(env)).snapshot();
  const { guest } = after.profiles;
  assert.equal(guest.orders.length, 1);
  const [order] = guest.orders;
  assert.equal(order.id, result.orderId);
  assert.equal(order.receipt.destination.city, "Mumbai");
  assert.equal(order.receipt.summary.total, 1034600);
  assert.equal(order.receipt.items[0].image, "/products/pace-01.webp");
  assert.equal(order.receipt.items[0].sku, stock(after).sku);
  assert.equal(order.receipt.items[1].quantity, 2);
  assert.equal(order.receipt.units.reduce((sum, u) => sum + u.discount, 0), 30000);
  assert.equal(order.receipt.units.reduce((sum, u) => sum + u.net, 0) + 14900, order.receipt.summary.total);
  assert.deepEqual(order.fulfilment.events, [{ status: "placed", at: order.receipt.placedAt }]);
  assert.equal(order.payment.status, "paid");
  assert.equal(order.returns.length, 3);
  assert.equal(guest.bag.length, 0);
  assert.equal(guest.bagOptions.code, "");
  assert.equal(after.coupons[0].uses, 1);
  assert.equal(stock(after).stock + stock(after, 9).stock, 0);
  const copy = structuredClone(order.receipt);
  await store.dispatch("staff", { type: "deleteProduct", id: pace.id });
  await send({ ...delivery, pin: "600001" });
  assert.deepEqual(store.snapshot().profiles.guest.orders[0].receipt, copy);
});

test("two IndexedDB tabs race for the last pair across shoppers and only one wins", async () => {
  const env = environment();
  const [a, b] = await Promise.all([openStore(env), openStore(env)]);
  await a.dispatch("guest", pace);
  await b.dispatch("mira", pace);
  const results = await Promise.all([a.dispatch("guest", request(a.snapshot(), "a")),
    b.dispatch("mira", request(b.snapshot(), "b", { actor: "mira" }))]);
  assert.deepEqual(results.map((r) => r.status).sort(), ["changed", "success"]);
  const state = (await openStore(env)).snapshot();
  assert.equal(stock(state).stock, 0);
  assert.equal(state.profiles.guest.orders.length + state.profiles.mira.orders.length, 1);
  assert.equal(state.profiles.guest.bag.length + state.profiles.mira.bag.length, 1);
});

test("parallel clicks and duplicate callbacks return the original attempt even with stock remaining", async () => {
  const env = environment();
  const [a, b] = await Promise.all([openStore(env), openStore(env)]);
  await a.dispatch("guest", nine);
  const command = request(a.snapshot(), "same", { outcome: "pending" });
  const run = (action) => Promise.all([a.dispatch("guest", action), b.dispatch("guest", action)]);
  const pending = await run(command);
  assert.deepEqual(pending[0], pending[1]);
  const success = await run(resolve("same", "success"));
  assert.deepEqual(success[0], success[1]);
  assert.deepEqual(await a.dispatch("guest", command), success[0]);
  assert.equal(stock(a.snapshot(), 9).stock, 1);
  assert.equal(a.snapshot().profiles.guest.orders.length, 1);
});

test("pending survives reload, reserves nothing, cannot be resolved by another profile and supports cancel or retry", async () => {
  const env = environment();
  let store = await openStore(env);
  const send = (action) => store.dispatch("guest", action);
  await send(pace);
  await send({ ...delivery, code: "STEP10" });
  const initial = store.snapshot();
  for (const outcome of ["cancel", "failure"]) {
    await send(request(store.snapshot(), outcome, { outcome: "pending", payment: "card" }));
    store = await openStore(env);
    assert.equal(pendingAttempt(store.snapshot().profiles.guest, false).id, outcome);
    await assert.rejects(store.dispatch("mira", resolve(outcome, "success")));
    await assert.rejects(send(request(store.snapshot(), "other")), /pending/);
    const result = await send(resolve(outcome, outcome));
    assert.equal(result.status, outcome === "cancel" ? "cancelled" : "failure");
    assert.deepEqual(await send(resolve(outcome, "success")), result);
  }
  const failed = await send(request(store.snapshot(), "fail", { outcome: "failure" }));
  assert.equal(failed.status, "failure");
  assert.deepEqual(store.snapshot().profiles.guest.bag, initial.profiles.guest.bag);
  assert.deepEqual(store.snapshot().coupons, initial.coupons);
  assert.deepEqual(store.snapshot().products, initial.products);
  assert.equal(store.snapshot().profiles.guest.orders.length, 0);
  assert.equal((await send(request(store.snapshot(), "retry", { payment: "card" }))).status, "success");
  assert.equal(store.snapshot().profiles.guest.orders[0].receipt.summary.total, 319900);
});

test("a changed review cannot be accepted directly or through a pending resolution", () => {
  for (const pending of [true, false]) {
    for (const change of [
      (s) => { stock(s, 9).stock = 1; },
      (s) => { stock(s, 9).held = 2; },
      (s) => { s.products[0].price++; },
      (s) => { s.products.shift(); },
      (s) => { s.coupons[0].expired = true; },
      (s) => { s.coupons[0].cap--; },
      (s) => applyAction(s, "guest", { ...delivery, pin: "600001" }),
      (s) => applyAction(s, "guest", { ...delivery, method: "express" }),
      (s) => applyAction(s, "guest", nine),
      (s) => applyAction(s, "guest", pace),
    ]) {
      const state = createState();
      const send = (action) => applyAction(state, "guest", action);
      send(nine);
      send({ ...delivery, code: "STEP10" });
      const action = request(state, "stale", { outcome: pending ? "pending" : "success" });
      if (pending) send(action);
      change(state);
      const before = structuredClone(state);
      send(pending ? resolve("stale", "success") : action);
      const guest = state.profiles.guest;
      assert.equal(guest.attempts[0].status, "changed");
      assert.ok(guest.attempts[0].changes.length > 0);
      assert.equal(guest.orders.length, 0);
      assert.deepEqual(guest.bag, before.profiles.guest.bag);
      assert.deepEqual(state.products, before.products);
      assert.deepEqual(state.coupons, before.coupons);
    }
  }
});

test("COD is due only for eligible standard destinations up to ₹5,000 of discounted merchandise", () => {
  for (const [pin, method, price, eligible] of [
    ["411001", "standard", 5000, true], ["411001", "standard", 5001, false],
    ["110001", "standard", 5300, true], ["400001", "express", 3499, false],
    ["600001", "standard", 3499, false], ["unavailable", "standard", 3499, false],
  ]) {
    const state = createState();
    const send = (action) => applyAction(state, "guest", action);
    state.products[0].price = price;
    send({ ...pace, unit: price * 100 });
    send({ ...delivery, method, pin, code: price === 5300 ? "STEP10" : "" });
    const command = request(state, "cod", { payment: "cod" });
    assert.equal(command.review.cod, eligible);
    assert.throws(() => send({ ...command, outcome: "pending" }));
    send(command);
    const [order] = state.profiles.guest.orders;
    assert.equal(Boolean(order), eligible);
    if (eligible) assert.equal(order.payment.status, "due");
  }
});

test("Buy now consumes only its direct choice and preserves the unrelated bag and its coupon", async () => {
  const store = await openStore({});
  const send = (action) => store.dispatch("guest", action);
  await send(nine);
  await send({ ...delivery, code: "STEP10" });
  const before = store.snapshot().profiles.guest;
  await send({ ...pace, type: "buyNow" });
  await send(request(store.snapshot(), "now", { direct: true }));
  const guest = store.snapshot().profiles.guest;
  assert.deepEqual(guest.bag, before.bag);
  assert.deepEqual(guest.bagOptions, before.bagOptions);
  assert.equal(guest.buyNow, undefined);
  assert.equal(guest.orders[0].receipt.summary.total, pace.unit);
});

test("saved sample addresses are scoped, removable and never accept free-form addresses", async () => {
  const env = environment();
  const store = await openStore(env);
  const address = { type: "address", pin: "110001" };
  await store.dispatch("kabir", address);
  const { kabir, guest } = (await openStore(env)).snapshot().profiles;
  assert.deepEqual(kabir.addresses, [address.pin]);
  assert.deepEqual(guest.addresses, []);
  await assert.rejects(store.dispatch("guest", { ...address, pin: "outside fixture list" }));
  await store.dispatch("kabir", address);
  assert.deepEqual(store.snapshot().profiles.kabir.addresses, []);
});

test("empty, unserviceable, manipulated and unsupported checkout requests cannot create orders", () => {
  const state = createState();
  const send = (action) => applyAction(state, "guest", action);
  send(request(state, "empty"));
  send(pace);
  assert.throws(() => send(request(state, "invalid", { payment: "external" })));
  assert.throws(() => send(request(state, "bad", { outcome: "other" })));
  assert.throws(() => applyAction(state, "staff", request(state, "staff")));
  const tampered = request(state, "tamper");
  tampered.review.summary.total = 1;
  send(tampered);
  send({ ...delivery, pin: "unavailable" });
  send(request(state, "unavailable"));
  assert.equal(state.profiles.guest.orders.length, 0);
  assert.equal(stock(state).stock, 1);
});

test("two independent attempts for the same bag consume one line, even with a second pair available", async () => {
  const env = environment();
  const store = await openStore(env);
  await store.dispatch("guest", nine);
  const other = await openStore(env);
  const results = await Promise.all([
    store.dispatch("guest", request(store.snapshot(), "first")),
    other.dispatch("guest", request(other.snapshot(), "second")),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), ["changed", "success"]);
  const saved = (await openStore(env)).snapshot();
  assert.equal(stock(saved, 9).stock, 1);
  assert.equal(saved.profiles.guest.orders.length, 1);
});

test("reset invalidates old pending callbacks and clears only the demo checkout records", async () => {
  const env = environment();
  const store = await openStore(env);
  const send = (action) => store.dispatch("guest", action);
  await send({ type: "address", pin: "411001" });
  await send(nine);
  const first = await send(request(store.snapshot(), "before"));
  await send(pace);
  await send(request(store.snapshot(), "left-open", { outcome: "pending" }));
  await store.dispatch("staff", { type: "reset" });
  await assert.rejects(send(resolve("left-open", "success")), /pending/);
  const { guest } = store.snapshot().profiles;
  assert.deepEqual([guest.orders, guest.addresses, guest.attempts, guest.bag], [[], [], [], []]);
  await send(pace);
  const next = await send(request(store.snapshot(), "after"));
  assert.notEqual(first.orderId, next.orderId);
});
