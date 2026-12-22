import { estimate, destinations } from "./bag.js";
import { available, localImage, photoAlt } from "./catalogue.js";
import { allocateDiscount, money, unitPrice } from "./pricing.js";

export const payments = [
  { id: "upi", label: "Demo UPI" },
  { id: "card", label: "Demo card" },
  { id: "cod", label: "Cash on delivery" },
];

export function pendingAttempt(profile, direct) {
  return profile.attempts?.find((attempt) => attempt.direct === direct && attempt.status === "pending");
}

export function changeAddressBook(profile, pin) {
  if (!destinations.some((d) => d.pin === pin && !d.unavailable)) throw new Error("Choose a sample address.");
  const saved = profile.addresses ?? [];
  profile.addresses = saved.includes(pin) ? saved.filter((value) => value !== pin) : [...saved, pin];
}

// A detached snapshot of just the choices and facts that affect this review.
// Changes to another shopper's wishlist or an unrelated SKU never invalidate it.
export function checkoutReview(products, profile, offers, direct = false) {
  const { items, options, destination, deliverable, canReview, summary } = estimate(products, profile, offers, direct);
  const lines = items.map(({ key, product, variant, id, name, sku, size, color, unit, quantity, issue }) => ({
    key, id, sku, size, color, quantity, unit, issue,
    name: product?.name ?? name, sizeSystem: product?.sizeSystem, category: product?.category,
    image: variant?.images.find(localImage), alt: product && photoAlt(product, variant?.images[0]),
    currentUnit: product && unitPrice(product), stock: available(variant),
  }));
  const cod = Boolean(canReview && destination.cod && options.method === "standard" &&
    summary.subtotal - summary.discount <= 500000);
  return { direct, items: lines, options: { ...options }, destination: destination && { ...destination },
    deliverable, canReview, summary, cod };
}

export function reviewChanges(before, after) {
  const changes = [];
  const { options: previous, summary: old } = before;
  const { options, summary } = after;
  if (previous.pin !== options.pin) changes.push("Sample PIN changed from " + previous.pin + " to " + options.pin + ".");
  if (previous.method !== options.method) changes.push("Delivery changed to " + options.method + ".");
  if (previous.code !== options.code || old.discount !== summary.discount || old.error !== summary.error) {
    changes.push(summary.error || "Coupon savings changed from " + money(old.discount) + " to " + money(summary.discount) + ".");
  }
  for (const item of before.items) {
    const next = after.items.find((line) => line.key === item.key);
    if (!next) changes.push(item.name + " left this selection.");
    else if (next.sku !== item.sku || next.quantity !== item.quantity) changes.push(item.name + " size, colour or quantity changed.");
    else if (next.currentUnit !== item.currentUnit && next.currentUnit != null) {
      changes.push(item.name + " changed from " + money(item.currentUnit) + " to " + money(next.currentUnit) + ".");
    } else if (next.stock !== item.stock) {
      changes.push(item.name + " · Size " + item.size + " stock changed from " + item.stock + " to " + next.stock + ".");
    } else if (next.issue !== item.issue || next.name !== item.name || next.image !== item.image) {
      changes.push(item.name + " · " + (next.issue ?? "Product details changed"));
    }
  }
  for (const item of after.items) {
    if (!before.items.some((line) => line.key === item.key)) changes.push(item.name + " was added.");
  }
  if (old.total !== summary.total && after.canReview) {
    changes.push("Total changed from " + money(old.total) + " to " + money(summary.total) + ".");
  }
  // Includes line order (used to break ties in the per-unit discount allocation).
  if (!changes.length && JSON.stringify(before) !== JSON.stringify(after)) changes.push("Your selection changed. Review it again.");
  return changes;
}

function placeOrder(state, profile, attempt, review, now) {
  const { items, summary, direct, options, destination } = review;
  const prices = items.flatMap((item) => Array(item.quantity).fill(item.unit));
  const discounts = allocateDiscount(prices, summary.discount);
  const units = [];
  const lines = items.map(({ key, id, sku, name, category, alt, image, color, size, sizeSystem, quantity, unit }) => {
    const variant = state.products.find((p) => p.id === id).variants.find((v) => v.sku === sku);
    if (available(variant) < quantity) throw new Error("Stock changed. Review this selection again.");
    variant.stock -= quantity;
    const shares = discounts.slice(units.length, units.length + quantity);
    for (const discount of shares) {
      units.push({ key, sku, discount, net: unit - discount });
    }
    return { key, id, sku, name, category, alt, image, color, size, sizeSystem, quantity, unit };
  });
  if (options.code) {
    const offer = state.coupons.find((entry) => entry.code === options.code);
    offer.uses = (offer.uses ?? 0) + 1;
  }
  state.nextOrder ??= 1042;
  const id = "SS" + state.nextOrder++;
  // The receipt stays independent of the mutable inventory, payment and fulfilment records.
  profile.orders.push({
    id, attemptId: attempt.id,
    receipt: { id, placedAt: now, items: lines, units, summary, options, destination, payment: attempt.payment },
    payment: { method: attempt.payment, status: attempt.payment === "cod" ? "due" : "paid" },
    fulfilment: { status: "placed", events: [{ status: "placed", at: now }] },
    returns: units.map(() => ({ status: "none" })),
  });
  (profile.notifications ??= []).push({ id: id + "-placed", orderId: id, label: "Order placed", at: now, read: false });
  if (direct) {
    delete profile.buyNow;
    delete profile.directOptions;
  } else {
    const purchased = new Set(lines.map((line) => line.key));
    profile.bag = profile.bag.filter((line) => !purchased.has(line.key));
    profile.bagOptions = { ...options, code: "" };
  }
  attempt.orderId = id;
  attempt.status = "success";
}

// Called inside the same read/write transaction as the catalogue and bag.
// Only an explicit resolution may advance a pending attempt. Terminal results are final.
export function checkout(state, actor, action, now) {
  if (actor === "staff") throw new Error("Choose a guest or sample shopper.");
  const profile = state.profiles[actor];
  const { attemptId, outcome } = action;
  if (typeof attemptId !== "string" || !attemptId) throw new Error("Missing checkout attempt.");
  const attempts = profile.attempts ??= [];
  let attempt = attempts.find((entry) => entry.id === attemptId);
  const resolving = action.type === "resolveCheckout";
  if (attempt && (!resolving || attempt.status !== "pending")) return;
  if (resolving) {
    if (!attempt || !["success", "failure", "cancel", "review"].includes(outcome)) {
      throw new Error("Unknown pending attempt.");
    }
  } else {
    const { payment, review } = action;
    if (!payments.some((entry) => entry.id === payment) || !["success", "failure", "pending"].includes(outcome) ||
        (payment === "cod" && outcome !== "success") || typeof review?.direct !== "boolean") {
      throw new Error("Choose a valid demo payment and outcome.");
    }
    if (pendingAttempt(profile, review.direct)) throw new Error("Resume your pending attempt first.");
    attempt = { id: attemptId, direct: review.direct, payment, createdAt: now };
  }

  if (resolving && (outcome === "cancel" || outcome === "failure")) {
    attempt.status = outcome === "cancel" ? "cancelled" : "failure";
  } else {
    const current = checkoutReview(state.products, profile, state.coupons, attempt.direct);
    const changes = reviewChanges(resolving ? attempt.review : action.review, current);
    if (outcome === "review" || changes.length || !current.canReview || (attempt.payment === "cod" && !current.cod)) {
      attempt.status = "changed";
      attempt.changes = changes.length ? changes : ["Check availability, delivery and payment eligibility."];
    } else if (outcome === "pending") {
      attempt.status = "pending";
      attempt.review = current;
    } else if (outcome === "failure") {
      attempt.status = "failure";
    } else {
      placeOrder(state, profile, attempt, current, now);
    }
  }
  if (attempt.status !== "pending") {
    delete attempt.review;
    attempt.finishedAt = now;
  }
  if (!resolving) attempts.push(attempt);
}
