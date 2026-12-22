import { changeBag } from "./bag.js";
import { available } from "./catalogue.js";
import { unitPrice } from "./pricing.js";

export const day = 86400000;
export const journey = ["placed", "packed", "in transit", "out for delivery", "delivered"];
export const statuses = {
  placed: "Order placed", packed: "Packed", "in transit": "In transit",
  "out for delivery": "Out for delivery", delivered: "Delivered", cancelled: "Cancelled",
  none: "Eligible pair", requested: "Requested", approved: "Approved", "picked up": "Picked up",
  inspected: "Inspected", refunded: "Refund completed", rejected: "Rejected",
  dispatched: "Replacement dispatched", exchanged: "Replacement delivered",
};
export const reasons = ["Fit issue", "Changed my mind", "Sample defect"];
export const fits = ["Runs small", "True to size", "Runs large"];
export const topics = ["Delivery status", "Refund status", "Size exchange", "Order help"];
const rejectedReasons = ["Inspection did not pass", "Replacement size is unavailable", "Demo approval declined"];
const path = (type) => type === "return"
  ? ["requested", "approved", "picked up", "inspected", "refunded"]
  : ["requested", "approved", "picked up", "inspected", "dispatched", "exchanged"];

export function clock(state, now) {
  return Math.max(now, state.demoTime ?? 0);
}

export function eligible(order, time) {
  return order.fulfilment.status === "delivered" && time - order.fulfilment.deliveredAt <= 7 * day;
}

export function canCancel(order) {
  return ["placed", "packed"].includes(order.fulfilment.status);
}

function currentVariant(products, line, sku = line.sku) {
  return products.find((p) => p.id === line.id)?.variants.find((v) => v.sku === sku);
}

export function replacements(products, line) {
  const product = products.find((p) => p.id === line.id);
  if (!product || unitPrice(product) !== line.unit) return [];
  return product.variants.filter((variant) => variant.color === line.color && variant.size !== line.size && variant.active);
}

function event(profile, order, label, at) {
  const events = order.history ??= [];
  const id = order.id + "-" + events.length;
  events.push({ id, label, at });
  (profile.notifications ??= []).push({ id, orderId: order.id, label, at, read: false });
}

function updateJourney(state, profile, order, action, at) {
  const from = journey.indexOf(order.fulfilment.status);
  const to = journey.indexOf(action.target);
  if (order.fulfilment.status !== action.expected || from < 0 || to <= from) {
    throw new Error("Delivery has changed. Check the latest status.");
  }
  const offsets = order.receipt.options.method === "express" ? [0, 0, 1, 1, 2] : [0, 0, 1, 2, 3];
  for (let i = from + 1; i <= to; i++) {
    const status = journey[i];
    at = Math.max(at, order.receipt.placedAt + offsets[i] * day);
    order.fulfilment.events.push({ status, at });
    event(profile, order, statuses[status], at);
  }
  state.demoTime = at;
  order.fulfilment.status = action.target;
  if (action.target === "delivered") {
    order.fulfilment.deliveredAt = at;
    if (order.payment.status === "due") {
      order.payment.status = "paid";
      event(profile, order, "Demo cash on delivery collected", at);
    }
  }
}

function cancelOrder(state, profile, order, at) {
  if (!canCancel(order)) throw new Error("Cancellation is available until dispatch.");
  for (const line of order.receipt.items) {
    const variant = currentVariant(state.products, line);
    if (variant) variant.stock += line.quantity;
  }
  order.fulfilment.status = "cancelled";
  order.fulfilment.events.push({ status: "cancelled", at });
  const prepaid = order.payment.status === "paid";
  order.payment.status = prepaid ? "refunded" : "void";
  order.cancellationRefund = prepaid ? order.receipt.summary.total : 0;
  event(profile, order, prepaid ? "Order cancelled · full demo refund completed" :
    "Order cancelled · unpaid cash on delivery voided", at);
}

function requestCase(state, profile, order, line, index, action, at) {
  const current = order.returns[index];
  if (!eligible(order, at)) throw new Error("Requests close seven simulated days after delivery.");
  if (!["none", "rejected", "cancelled"].includes(current.status) || !reasons.includes(action.reason)) {
    throw new Error("This pair already has a request or needs a sample reason.");
  }
  if (!["return", "exchange"].includes(action.kind)) throw new Error("Choose return or exchange.");
  let replacement;
  if (action.kind === "exchange") {
    const variant = replacements(state.products, line).find((v) => v.sku === action.sku);
    if (!available(variant)) throw new Error("Replacement size unavailable. Choose another size or request a return.");
    replacement = { sku: variant.sku, size: variant.size, shipmentId: order.id + "-X" + (index + 1) };
  }
  const id = (order.history?.length ?? 0) + 1;
  order.returns[index] = { id, status: "requested", kind: action.kind, reason: action.reason, replacement };
  event(profile, order, (action.kind === "return" ? "Return" : "Exchange") + " requested · " + unitLabel(line, index), at);
}

function stepCase(state, profile, order, unit, line, index, action, at) {
  const entry = order.returns[index];
  if (entry.id !== action.caseId || entry.status !== action.expected || !entry.kind) {
    throw new Error("This request has changed. Check the latest status.");
  }
  const label = unitLabel(line, index);
  const replacement = entry.replacement && currentVariant(state.products, line, entry.replacement.sku);
  if (["reject", "cancel"].includes(action.step)) {
    const allowed = action.step === "reject" ? ["requested", "approved", "picked up"] : ["requested", "approved"];
    if (!allowed.includes(entry.status)) throw new Error("This request is past that step.");
    if (entry.held && replacement) replacement.held--;
    entry.held = false;
    entry.status = action.step === "reject" ? "rejected" : "cancelled";
    entry.resolution = entry.status === "rejected" ? rejectedReasons[0] : "Cancelled in this demo";
    event(profile, order, label + " · " + statuses[entry.status] + " · " + entry.resolution, at);
    return;
  }
  const steps = path(entry.kind);
  const next = steps[steps.indexOf(entry.status) + 1];
  if (action.step !== "advance" || !next) throw new Error("This request is complete.");
  if (next === "approved" && entry.kind === "exchange") {
    const eligibleReplacement = replacements(state.products, line).some((v) => v === replacement);
    if (!eligibleReplacement || !available(replacement)) {
      entry.status = "rejected";
      entry.resolution = rejectedReasons[1] + ". You can request a return.";
      event(profile, order, label + " · " + entry.resolution, at);
      return;
    }
    replacement.held++;
    entry.held = true;
  }
  if (next === "inspected") {
    const original = currentVariant(state.products, line);
    if (original) original.stock++;
  }
  if (next === "refunded") entry.refund = unit.net;
  if (next === "dispatched") {
    if (!replacement || !entry.held || replacement.held < 1 || replacement.stock < 1) {
      throw new Error("Replacement inventory is unavailable.");
    }
    replacement.held--;
    replacement.stock--;
    entry.held = false;
  }
  entry.status = next;
  event(profile, order, label + " · " + statuses[next], at);
}

export function unitLabel(line, index) {
  return line.name + " · " + (line.sizeSystem || "Size") + " " + line.size + " · Pair " + (index + 1);
}

export function orderAction(state, profile, action, now) {
  const at = clock(state, now);
  if (action.type === "advanceDemoDay") {
    state.demoTime = at + day;
    return;
  }
  if (action.type === "readOrderNotifications") {
    for (const notification of profile.notifications ?? []) notification.read = true;
    return;
  }
  const order = profile.orders.find((entry) => entry.id === action.orderId);
  if (!order) throw new Error("Order unavailable in this profile.");
  switch (action.type) {
    case "advanceDelivery":
      return updateJourney(state, profile, order, action, at);
    case "cancelOrder":
      return cancelOrder(state, profile, order, at);
    case "buyAgain": {
      const line = order.receipt.items.find((item) => item.key === action.key);
      if (!line) throw new Error("This pair is unavailable.");
      return changeBag(state, profile, { type: "add", ...line, key: undefined, quantity: 1, unit: action.unit });
    }
    case "orderSupport": {
      if (!topics.includes(action.topic)) throw new Error("Choose a sample support topic.");
      const tickets = order.tickets ??= [];
      if (tickets.some((ticket) => ticket.topic === action.topic && ticket.status === "open")) {
        throw new Error("An open ticket already covers this topic.");
      }
      const ticket = { id: order.id + "-T" + (tickets.length + 1), topic: action.topic, status: "open", at };
      tickets.push(ticket);
      return event(profile, order, "Support ticket opened · " + ticket.topic, at);
    }
    case "resolveTicket": {
      const ticket = order.tickets?.find((entry) => entry.id === action.ticketId);
      if (ticket?.status !== "open") throw new Error("This ticket is already closed or unavailable.");
      ticket.status = "resolved";
      ticket.resolvedAt = at;
      return event(profile, order, "Support ticket resolved · " + ticket.topic, at);
    }
    default:
      break;
  }
  const unit = order.receipt.units[action.index];
  const line = unit && order.receipt.items.find((item) => item.key === unit.key);
  if (!line) throw new Error("Select a pair from this order.");
  if (action.type === "requestAftercare") return requestCase(state, profile, order, line, action.index, action, at);
  if (action.type === "stepAftercare") return stepCase(state, profile, order, unit, line, action.index, action, at);
  if (action.type === "fitReview") {
    if (order.fulfilment.status !== "delivered" || !fits.includes(action.fit) ||
      ![1, 2, 3, 4, 5].includes(action.stars)) throw new Error("Choose a rating and fit after delivery.");
    const reviews = order.reviews ??= {};
    if (reviews[action.index]) throw new Error("This pair already has a fit review.");
    reviews[action.index] = { fit: action.fit, stars: action.stars, at };
    event(profile, order, "Fit review saved · " + unitLabel(line, action.index), at);
  }
}
