import test from "node:test";
import assert from "node:assert/strict";
import { allocateDiscount, money, promotion, quote, shipping, unitPrice } from "../src/store/pricing.js";

test("legacy markdown rounds each unit before multiplication", () => {
  const unit = unitPrice({ price: 8999, discount: 20 });
  assert.equal(unit, 719900);
  assert.equal(money(unit), "₹7,199");
  assert.equal(quote([{ unit, quantity: 5 }]).total, 3599500);
  assert.equal(money(12345678), "₹1,23,456.78");
});

test("empty bag, standard threshold and express shipping use paise", () => {
  assert.equal(quote([]).total, 0);
  assert.equal(shipping(0, "express"), 0);
  assert.equal(quote([{ unit: 299800, quantity: 1 }]).total, 309700);
  assert.equal(quote([{ unit: 299900, quantity: 1 }]).total, 299900);
  assert.equal(shipping(299899), 9900);
  assert.throws(() => shipping(100, "unknown"));
});

test("STEP10 threshold, cap, case, expiration and invalid codes", () => {
  assert.equal(promotion(199899, "STEP10").discount, 0);
  assert.equal(promotion(199900, " step10 ").discount, 19990);
  assert.equal(promotion(349900, "STEP10").discount, 30000);
  assert.match(promotion(349900, "PAST10").error, /Expired/);
  assert.match(promotion(349900, "OTHER").error, /Invalid/);
  assert.match(promotion(349900, "STEP10 STEP10").error, /Invalid/);
});

test("delivery is based on discounted merchandise", () => {
  const pace = [{ unit: 349900, quantity: 1 }];
  assert.equal(quote(pace, "STEP10").total, 319900);
  assert.equal(quote(pace, "STEP10", "express").total, 334800);
  assert.equal(quote([{ unit: 299900, quantity: 1 }], "STEP10").delivery, 9900);
});

test("per-unit discount allocation preserves the exact cap and breaks ties in bag order", () => {
  assert.deepEqual(allocateDiscount([100, 100, 100], 2), [1, 1, 0]);
  assert.deepEqual(allocateDiscount([100, 200, 300], 10), [2, 3, 5]);
  assert.deepEqual(allocateDiscount([], 0), []);
  const amounts = allocateDiscount([349900, 299900, 329900], 30000);
  assert.equal(amounts.reduce((a, b) => a + b), 30000);
});
