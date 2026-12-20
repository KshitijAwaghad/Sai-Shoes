import { available, buildProduct, catalogue, findVariant } from "./catalogue.js";
import { coupons, unitPrice } from "./pricing.js";

export const personas = [
  { id: "guest", name: "Guest", role: "guest", detail: "Shop without an account" },
  { id: "mira", name: "Mira", role: "user", detail: "Sample shopper · Pune" },
  { id: "kabir", name: "Kabir", role: "user", detail: "Sample shopper · Delhi" },
  { id: "staff", name: "Staff", role: "admin", detail: "Manage the demo catalogue" },
];

const newProfile = () => ({
  bag: [], wishlist: [], recent: [], searches: [], compare: [], alerts: [], addresses: [], orders: [],
});
const validId = (id) => Number.isSafeInteger(id) && id > 0;
const validQuantity = (n) => Number.isSafeInteger(n) && n > 0;

// Bag line = { key, id, name, size, color, sku, quantity, unit (paise) }.
// Only legacy lines awaiting repair can have a missing sku. Derive status on each read.
export function resolveLine(products, line) {
  const product = products.find((item) => item.id === line.id);
  const variant = findVariant(product, line.size, line.color);
  let issue;
  if (!product) issue = "No longer in the catalogue";
  else if (!variant || variant.sku !== line.sku) issue = "Choose a valid size and colour";
  else if (available(variant) < line.quantity) issue = "Quantity unavailable";
  else if (unitPrice(product) !== line.unit) issue = "Price changed. Review this pair";
  return { ...line, product, variant, issue };
}

export function createState(storage) {
  const warnings = new Set();
  function legacy(key) {
    const raw = storage?.getItem("saishoes_" + key);
    if (raw == null) return null;
    try {
      const array = JSON.parse(raw);
      if (Array.isArray(array)) return array;
    } catch { /* Keep unreadable originals intact. */ }
    warnings.add("Some older " + key + " data could not be read.");
    return null;
  }

  const products = catalogue(legacy("products"), warnings);
  const profiles = Object.fromEntries(personas.map(({ id }) => [id, newProfile()]));
  const guest = profiles.guest;
  for (const id of legacy("wishlist") ?? []) {
    if (validId(id)) {
      if (!guest.wishlist.includes(id)) guest.wishlist.push(id);
    } else warnings.add("Some saved items could not be imported.");
  }
  for (const [index, row] of (legacy("cart") ?? []).entries()) {
    if (!validId(row?.id)) {
      warnings.add("Some older cart items could not be imported.");
      continue;
    }
    const product = products.find((p) => p.id === row.id);
    const size = Number.isFinite(row.size) ? row.size : null;
    const color = typeof row.color === "string" ? row.color : null;
    const quantity = validQuantity(row.quantity) ? row.quantity : 1;
    const variant = findVariant(product, size, color);
    const unit = Number.isFinite(row.price) && Number.isFinite(row.discount) ? unitPrice(row) : null;
    const sku = validQuantity(row.quantity) && variant ? variant.sku : null;
    const match = sku && guest.bag.find((line) => line.sku === sku && line.unit === unit);
    if (match && validQuantity(match.quantity + quantity)) match.quantity += quantity;
    else guest.bag.push({ key: "legacy-" + index, id: row.id, size, color, sku, unit, quantity,
      name: typeof row.name === "string" ? row.name : "Older pair" });
  }
  return {
    version: 1, migrationVersion: 1, resetAt: null, revision: 0, nextLine: 1,
    products, profiles, coupons: structuredClone(coupons), warnings: [...warnings],
    theme: storage?.getItem("saishoes_theme") === "dark" ? "dark" : "light",
  };
}

function changeBag(state, profile, action) {
  const { bag } = profile;
  const line = bag.find((item) => item.key === action.key);
  if ((action.type !== "add" || action.key != null) && !line) throw new Error("This item has already changed.");
  if (action.type === "remove") {
    profile.bag = bag.filter((item) => item !== line);
    return;
  }
  if (action.type === "quantity") {
    const { variant, issue } = resolveLine(state.products, line);
    const next = line.quantity + action.delta;
    if (issue || !validQuantity(next) || next > available(variant)) throw new Error(issue || "Quantity unavailable");
    line.quantity = next;
    return;
  }
  const product = state.products.find((item) => item.id === action.id);
  const variant = findVariant(product, action.size, action.color);
  if (!variant || (line && line.id !== action.id)) throw new Error("Choose a valid size and colour.");
  const unit = unitPrice(product);
  if (unit !== action.unit) throw new Error("The price changed. Review the pair again.");
  const existing = bag.find((item) => item !== line && item.sku === variant.sku && item.unit === unit);
  const quantity = (existing?.quantity ?? 0) + (action.quantity ?? 1);
  if (!validQuantity(action.quantity ?? 1) || quantity > available(variant)) throw new Error("Not enough stock for this size.");
  if (line) bag.splice(bag.indexOf(line), 1);
  if (existing) existing.quantity = quantity;
  else bag.push({ key: line?.key ?? "bag-" + state.nextLine++, id: product.id, name: product.name,
    sku: variant.sku, size: variant.size, color: variant.color, unit, quantity });
}

// Called synchronously on an isolated transaction snapshot. Failed actions never commit.
export function applyAction(state, actor, action) {
  const profile = state.profiles[actor];
  if (!profile) throw new Error("Choose a demo profile.");
  switch (action.type) {
    case "theme":
      state.theme = state.theme === "dark" ? "light" : "dark";
      break;
    case "wishlist":
      if (profile.wishlist.includes(action.id)) profile.wishlist = profile.wishlist.filter((id) => id !== action.id);
      else if (state.products.some((p) => p.id === action.id)) profile.wishlist.push(action.id);
      else throw new Error("This product is no longer available.");
      break;
    case "view":
      if (state.products.some((p) => p.id === action.id)) {
        profile.recent = [action.id, ...(profile.recent ?? []).filter((id) => id !== action.id)].slice(0, 8);
      }
      break;
    case "search": {
      const query = action.query.trim().slice(0, 70);
      if (query) profile.searches = [query, ...(profile.searches ?? [])
        .filter((q) => q.toLowerCase() !== query.toLowerCase())].slice(0, 6);
      break;
    }
    case "clearHistory":
      if (!["recent", "searches", "compare"].includes(action.list)) throw new Error("Unknown list.");
      profile[action.list] = [];
      break;
    case "compare": {
      const list = profile.compare ?? [];
      if (list.includes(action.id)) profile.compare = list.filter((id) => id !== action.id);
      else {
        if (!state.products.some((p) => p.id === action.id)) throw new Error("Pair no longer available.");
        if (list.length >= 3) throw new Error("Remove a pair to compare another. The limit is three.");
        profile.compare = [...list, action.id];
      }
      break;
    }
    case "alert": {
      const alerts = profile.alerts ?? [];
      if (alerts.some((a) => a.sku === action.sku)) {
        profile.alerts = alerts.filter((a) => a.sku !== action.sku);
        break;
      }
      const product = state.products.find((p) => p.id === action.id);
      const variant = product?.variants.find((v) => v.sku === action.sku);
      if (!variant?.active || available(variant)) throw new Error("This size is no longer awaiting stock.");
      profile.alerts = [...alerts, { id: product.id, name: product.name, sku: variant.sku,
        size: variant.size, color: variant.color }];
      break;
    }
    case "stock": {
      if (actor !== "staff") throw new Error("Switch to the staff demo first.");
      const product = state.products.find((p) => p.id === action.id);
      const variant = product?.variants.find((v) => v.sku === action.sku);
      if (!variant?.active || !Number.isSafeInteger(action.stock) || action.stock < variant.held) {
        throw new Error("Check the size and stock. Held units must stay reserved.");
      }
      variant.stock = action.stock;
      break;
    }
    case "add":
    case "remove":
    case "quantity":
      changeBag(state, profile, action);
      break;
    case "saveProduct":
    case "deleteProduct": {
      if (actor !== "staff") throw new Error("Switch to the staff demo first.");
      const index = state.products.findIndex((p) => p.id === action.id);
      const previous = state.products[index];
      if (action.id != null && !previous) throw new Error("This product has been removed.");
      if (action.type === "deleteProduct") {
        if (!previous) throw new Error("Choose a product.");
        state.products.splice(index, 1);
        for (const owner of Object.values(state.profiles)) {
          owner.compare = (owner.compare ?? []).filter((id) => id !== action.id);
          owner.recent = (owner.recent ?? []).filter((id) => id !== action.id);
        }
        break;
      }
      const id = previous?.id ?? Math.max(Date.now(), ...state.products.map((p) => Number(p.id) + 1 || 0));
      const fields = action.fields;
      const gallery = previous && previous.image === fields.image ? previous.gallery : [];
      const next = buildProduct({ ...fields, id, gallery }, previous);
      if (previous) state.products[index] = next;
      else state.products.unshift(next);
      break;
    }
    case "reset": {
      const fresh = createState();
      return { ...fresh, theme: state.theme, revision: state.revision, resetAt: Date.now(), nextLine: state.nextLine };
    }
    default:
      throw new Error("Unsupported store action.");
  }
  return state;
}
