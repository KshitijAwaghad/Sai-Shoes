import { available, findVariant } from "./catalogue.js";
import { quote, unitPrice } from "./pricing.js";

export const destinations = [
  { pin: "411001", city: "Pune", express: true, cod: true },
  { pin: "600001", city: "Chennai", express: true },
  { pin: "110001", city: "Delhi", express: true, cod: true },
  { pin: "793001", city: "Shillong", express: false },
  { pin: "400001", city: "Mumbai", express: true, cod: true },
  { pin: "unavailable", city: "Unavailable test destination", unavailable: true },
];

export const defaultOptions = { pin: "411001", method: "standard", code: "" };
export const validQuantity = (n) => Number.isSafeInteger(n) && n > 0;

// Line = { key, id, name, size, color, sku, quantity, unit (paise) }.
// Only migrated lines awaiting repair can have missing choices.
export function resolveLine(products, line) {
  const product = products.find((item) => item.id === line.id);
  const variant = findVariant(product, line.size, line.color);
  let issue;
  if (!product) issue = "No longer in the catalogue";
  else if (!variant || variant.sku !== line.sku) issue = "Choose a valid size and colour";
  else if (!validQuantity(line.quantity) || available(variant) < line.quantity) issue = "Quantity unavailable";
  else if (unitPrice(product) !== line.unit) issue = "Price changed. Review this pair";
  return { ...line, product, variant, issue };
}

export function estimate(products, profile, offers, direct = false) {
  const lines = direct ? (profile.buyNow ? [profile.buyNow] : []) : profile.bag;
  const options = (direct ? profile.directOptions : profile.bagOptions) ?? defaultOptions;
  const destination = destinations.find((entry) => entry.pin === options.pin);
  const items = lines.map((line) => resolveLine(products, line));
  const ready = items.filter((item) => !item.issue);
  const summary = quote(ready, options.code, options.method, offers);
  const deliverable = Boolean(destination && !destination.unavailable &&
    (options.method === "standard" || destination.express));
  return { items, summary, options, destination, deliverable,
    canReview: deliverable && items.length > 0 && ready.length === items.length && !summary.error };
}

function setOptions(state, profile, action) {
  const key = action.direct ? "directOptions" : "bagOptions";
  const options = { ...(profile[key] ?? defaultOptions) };
  if (action.pin !== undefined) {
    const destination = destinations.find((entry) => entry.pin === action.pin);
    if (!destination) throw new Error("Choose a sample destination.");
    options.pin = action.pin;
    if (!destination.express) options.method = "standard";
  }
  if (action.method !== undefined) {
    const destination = destinations.find((entry) => entry.pin === options.pin);
    if (action.method !== "standard" && !(action.method === "express" && destination?.express)) {
      throw new Error("Delivery method unavailable.");
    }
    options.method = action.method;
  }
  if (action.code !== undefined) {
    options.code = action.code.trim().toUpperCase();
    const check = estimate(state.products, { ...profile, [key]: options }, state.coupons, action.direct);
    if (check.summary.error) throw new Error(check.summary.error);
  }
  profile[key] = options;
}

function checkedLine(state, action) {
  const product = state.products.find((p) => p.id === action.id);
  const variant = findVariant(product, action.size, action.color);
  if (!variant?.active || (action.sku !== undefined && action.sku !== variant.sku)) {
    throw new Error("Choose a valid size and colour.");
  }
  const unit = unitPrice(product);
  if (action.unit !== unit) throw new Error("The price changed. Review the pair again.");
  const quantity = action.quantity === undefined ? 1 : action.quantity;
  if (!validQuantity(quantity) || quantity > available(variant)) throw new Error("Not enough stock for this size.");
  return { id: product.id, name: product.name, sku: variant.sku, size: variant.size, color: variant.color, unit, quantity };
}

function insert(state, profile, choice, replace) {
  const next = checkedLine(state, choice);
  const match = profile.bag.find((item) => item !== replace && item.sku === next.sku && item.unit === next.unit);
  if (match) {
    const merged = checkedLine(state, { ...next, quantity: match.quantity + next.quantity });
    Object.assign(match, merged);
    if (replace) profile.bag.splice(profile.bag.indexOf(replace), 1);
  } else if (replace) {
    Object.assign(replace, next);
  } else {
    profile.bag.push({ key: "bag-" + state.nextLine++, ...next });
  }
}

export function changeBag(state, profile, action) {
  const { bag } = profile;
  const line = bag.find((item) => item.key === action.key);
  switch (action.type) {
    case "delivery":
      return setOptions(state, profile, action);
    case "buyNow": {
      const next = checkedLine(state, action);
      if (action.key && (profile.buyNow?.key !== action.key || profile.buyNow.id !== action.id)) {
        throw new Error("This selection has changed.");
      }
      if (!action.key) profile.directOptions = { ...(profile.bagOptions ?? defaultOptions), code: "" };
      profile.buyNow = { key: action.key ?? "direct-" + state.nextLine++, ...next };
      return;
    }
    case "add":
      if (action.key != null && (!line || line.id !== action.id)) throw new Error("This item has already changed.");
      return insert(state, profile, action, line);
    case "undo": {
      const removed = profile.removed;
      if (!removed || removed.key !== action.key) throw new Error("This removal can no longer be undone.");
      insert(state, profile, removed);
      delete profile.removed;
      return;
    }
    case "restoreLater":
    case "forgetLater": {
      const later = profile.later ?? [];
      const saved = later.find((entry) => entry.key === action.key);
      if (!saved) throw new Error("This saved pair has changed.");
      if (action.type === "restoreLater") insert(state, profile, saved);
      profile.later = later.filter((entry) => entry !== saved);
      return;
    }
  }

  if (!line) throw new Error("This item has already changed.");
  if (action.type === "quantity") {
    const { issue } = resolveLine(state.products, line);
    if (issue || ![1, -1].includes(action.delta)) throw new Error(issue || "Quantity unavailable");
    return insert(state, profile, { ...line, quantity: line.quantity + action.delta }, line);
  }
  if (action.type === "saveLater") {
    const { issue } = resolveLine(state.products, line);
    if (issue) throw new Error(issue);
    profile.later = [...(profile.later ?? []), line];
  } else if (action.type === "remove") {
    profile.removed = line;
  } else throw new Error("Unsupported bag change.");
  profile.bag = bag.filter((item) => item !== line);
}
