import { available } from "./catalogue.js";
import { unitPrice } from "./pricing.js";

// Editorial groupings also work on migrated catalogues without adding stored fields.
const occasions = new Map([
  ["Sports", ["Running", "Training"]],
  ["Formal", ["Office", "Occasions"]],
  ["Boots", ["Outdoor"]],
  ["Casual", ["Everyday", "Walking"]],
  ["Sneakers", ["Everyday"]],
  ["Sandals", ["Leisure", "Everyday"]],
]);
export const activities = (product) => occasions.get(product.category) ?? [product.category];
export const sorts = {
  featured: "Featured", "price-asc": "Price, low to high", "price-desc": "Price, high to low",
  rating: "Sample rating", name: "Name, A to Z",
};
const unique = (values) => [...new Set(values)].sort((a, b) => a.localeCompare(b));
export function choices(products) {
  const variants = products.flatMap((p) => p.variants.filter((v) => v.active));
  return {
    category: unique(products.map((p) => p.category)),
    activity: unique(products.flatMap(activities)),
    brand: unique(products.map((p) => p.brand)),
    color: unique(variants.map((v) => v.color)),
    size: [...new Set(variants.map((v) => v.size))].sort((a, b) => a - b),
    ceiling: Math.max(10000, ...products.map((p) => Math.ceil(unitPrice(p) / 10000) * 100)),
  };
}

function amount(value) {
  return /^\d{1,8}$/.test(value ?? "") ? String(Number(value)) : "";
}

export function readFilters(params) {
  const value = (name) => params.get(name)?.trim() ?? "";
  return {
    q: value("q").slice(0, 70), category: value("category"), activity: value("activity"),
    size: value("size"), brand: value("brand"), color: value("color") || value("colour"),
    min: amount(value("min")), max: amount(value("max") || value("price")),
    available: ["1", "true"].includes(value("available")),
    sort: Object.hasOwn(sorts, value("sort")) ? value("sort") : "featured",
    page: /^\d{1,8}$/.test(value("page")) ? Math.max(1, Number(value("page"))) : 1,
    finder: value("finder") === "1",
  };
}

export function shopUrl(filters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === "" || value == null || value === false || (key === "page" && Number(value) === 1) ||
      (key === "sort" && value === "featured")) continue;
    params.set(key, value === true ? "1" : value);
  }
  const query = params.toString();
  return query ? "/shop?" + query : "/shop";
}

export function matchesSearch(product, query) {
  const text = [product.name, product.brand, product.category, ...activities(product), ...product.colors]
    .join(" ").toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

// Size, colour and stock must all match the same active SKU.
export function matchingVariants(product, filters) {
  return product.variants.filter((v) => v.active && (!filters.size || v.size === Number(filters.size)) &&
    (!filters.color || v.color === filters.color) && (!filters.available || available(v) > 0));
}

export function discover(products, filters) {
  const { q, category, brand, activity, min, max, sort, page } = filters;
  const results = products.filter((p) =>
    (!q || matchesSearch(p, q)) && (!category || category === p.category) &&
    (!brand || brand === p.brand) && (!activity || activities(p).includes(activity)) &&
    (!min || unitPrice(p) >= Number(min) * 100) &&
    (max == null || max === "" || unitPrice(p) <= Number(max) * 100) &&
    matchingVariants(p, filters).length
  );
  if (sort === "price-asc") results.sort((a, b) => unitPrice(a) - unitPrice(b));
  if (sort === "price-desc") results.sort((a, b) => unitPrice(b) - unitPrice(a));
  if (sort === "rating") results.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  if (sort === "name") results.sort((a, b) => a.name.localeCompare(b.name));
  const pages = Math.ceil(results.length / 8);
  const current = Math.min(page || 1, pages || 1);
  return { count: results.length, pages, current, items: results.slice((current - 1) * 8, current * 8) };
}

export function resolveAlerts(products, alerts = []) {
  return alerts.map((alert) => {
    const product = products.find((p) => p.id === alert.id);
    const variant = product?.variants.find((v) => v.sku === alert.sku);
    return { ...alert, product, variant, ready: available(variant) > 0 };
  });
}
