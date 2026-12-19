// Catalogue prices are whole rupees. All calculations after the unit markdown use paise.
export const unitPrice = ({ price, discount = 0 }) => Math.round(price * (100 - discount) / 100) * 100;

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 });
export const money = (paise) => inr.format(paise / 100);

export const coupons = [
  { code: "STEP10", minimum: 199900, percent: 10, cap: 30000, expired: false },
  { code: "PAST10", minimum: 199900, percent: 10, cap: 30000, expired: true },
];

export function promotion(subtotal, code = "", offers = coupons) {
  const key = code.trim().toUpperCase();
  if (!key) return { discount: 0 };
  const offer = offers.find((item) => item.code === key);
  if (!offer) return { discount: 0, error: "Invalid code" };
  if (offer.expired) return { discount: 0, error: "Expired code" };
  if (subtotal < offer.minimum) return { discount: 0, error: "Minimum spend is " + money(offer.minimum) };
  return { discount: Math.min(offer.cap, Math.round(subtotal * offer.percent / 100)) };
}

export function shipping(merchandise, method = "standard") {
  if (!merchandise) return 0;
  if (method === "express") return 14900;
  if (method !== "standard") throw new Error("Unknown delivery method");
  return merchandise >= 299900 ? 0 : 9900;
}

// Largest remainders first, then original bag order for equal fractions.
export function allocateDiscount(units, discount) {
  const total = units.reduce((sum, value) => sum + value, 0);
  if (!total || !discount) return units.map(() => 0);
  const parts = units.map((value) => Math.floor(value * discount / total));
  const order = units.map((value, index) => ({ index, remainder: (value * discount) % total }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  const left = discount - parts.reduce((sum, amount) => sum + amount, 0);
  for (let i = 0; i < left; i++) parts[order[i].index]++;
  return parts;
}

export function quote(lines, code, method, offers) {
  const subtotal = lines.reduce((sum, line) => sum + line.unit * line.quantity, 0);
  const { discount, error } = promotion(subtotal, code, offers);
  const delivery = shipping(subtotal - discount, method);
  return { subtotal, discount, error, delivery, total: subtotal - discount + delivery };
}
