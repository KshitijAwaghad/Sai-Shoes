import { chapters } from "../data/chapters.js";
import { available } from "./catalogue.js";
import { orderAction } from "./orders.js";

const staffOperations = new Set(["advanceDelivery", "cancelOrder", "stepAftercare", "resolveTicket"]);

export function changeStaff(state, actor, action, now) {
  if (actor !== "staff") throw new Error("Switch to the staff demo first.");
  if (action.type === "staffOrder") {
    const owner = state.profiles[action.ownerId];
    const operation = action.operation;
    if (!Object.hasOwn(state.profiles, action.ownerId) || !staffOperations.has(operation?.type)) {
      throw new Error("Choose a demo order operation.");
    }
    return orderAction(state, owner, operation, now);
  }
  if (action.type === "featureChapter") {
    const chapter = chapters.find((entry) => entry.slug === action.slug);
    const product = state.products.find((entry) => entry.id === action.productId);
    if (!chapter || (action.productId !== null && product?.category !== chapter.category)) {
      throw new Error("Choose a pair from this chapter’s category.");
    }
    const picks = { ...state.chapterPicks };
    if (action.productId === null) delete picks[chapter.slug];
    else picks[chapter.slug] = product.id;
    state.chapterPicks = picks;
    return;
  }
  const index = state.coupons.findIndex((offer) => offer.code === action.code);
  const { minimum, cap, percent, expired } = action;
  if (index < 0 || !Number.isSafeInteger(minimum) || minimum < 0 || minimum > 1000000000 ||
      !Number.isSafeInteger(cap) || cap < 0 || cap > 1000000000 ||
      !Number.isInteger(percent) || percent < 1 || percent > 100 || typeof expired !== "boolean") {
    throw new Error("Check the coupon minimum, cap and percentage.");
  }
  state.coupons[index] = { ...state.coupons[index], minimum, cap, percent, expired };
}

export function orderQueue(profiles, personas) {
  return personas.flatMap(({ id, name }) => profiles[id].orders.map((order) => ({ id, name, order })))
    .sort((a, b) => b.order.receipt.placedAt - a.order.receipt.placedAt || b.order.id.localeCompare(a.order.id));
}

export function staffMetrics(queue, products) {
  let delivered = 0;
  let refunds = 0;
  let collected = 0;
  const counts = new Map();
  for (const { order } of queue) {
    const total = order.receipt.summary.total;
    if (order.fulfilment.status === "delivered") delivered += total;
    const partial = order.returns.reduce((sum, entry) => sum + (entry.refund ?? 0), 0);
    refunds += partial + (order.cancellationRefund ?? 0);
    if (order.payment.status === "paid") collected += total - partial;
    if (order.fulfilment.status === "cancelled") continue;
    for (const item of order.receipt.items) {
      const size = (item.sizeSystem || "Size") + " " + item.size;
      counts.set(size, (counts.get(size) ?? 0) + item.quantity);
    }
  }
  const sizes = [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b, undefined, { numeric: true }));
  const lowStock = products.flatMap((product) => product.variants.filter((v) => v.active && available(v) <= 1)
    .map((variant) => ({ name: product.name, sku: variant.sku, color: variant.color, size: variant.size, count: available(variant) })));
  return { placed: queue.length, delivered, refunds, collected, sizes, lowStock };
}
