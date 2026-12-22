import { initialProducts } from "../data/products.js";

// Stable slugs keep campaign links independent of legacy numeric IDs and staff timestamps.
export const campaign = [
  { id: "pace-01", name: "Pace 01", color: "Chalk / Orange", category: "Sports", price: 3499,
    alt: "Chalk mesh running shoe with orange overlays and a sculpted sole", stock: [3, 3, 1, 2, 3] },
  { id: "ledger-derby", name: "Ledger Derby", color: "Chestnut", category: "Formal", price: 2999,
    alt: "Chestnut leather Derby with open lacing and a stacked heel", stock: [2, 4, 3, 2, 1] },
  { id: "ridge-mid", name: "Ridge Mid", color: "Moss / Charcoal", category: "Boots", price: 4499,
    alt: "Olive hiking boot with orange loops and a charcoal lug sole", stock: [1, 3, 2, 2, 0] },
  { id: "night-shift", name: "Night Shift", color: "Black / Gum", category: "Sneakers", price: 3299,
    alt: "Black suede low-top sneaker with an amber gum sole", stock: [3, 2, 4, 2, 2] },
];

export function available(variant) {
  return variant?.active ? Math.max(0, variant.stock - variant.held) : 0;
}

export function findVariant(product, size, color) {
  return product?.variants.find((variant) => variant.size === size && variant.color === color);
}

export const localImage = (path) => typeof path === "string" &&
  /^\/products\/[a-z0-9_-]+\.(webp|avif|png|jpe?g)$/i.test(path);

const legacyModels = new Map(initialProducts.map((product) => [product.id, product]));

function samplePhoto(product, color) {
  const original = legacyModels.get(product.id);
  if (original?.image !== product.image || original?.brand !== product.brand ||
      original?.category !== product.category || !original?.colors.includes(color)) return undefined;
  return "/products/catalogue-" + product.id + "-" + color.toLowerCase() + ".webp";
}

export function isSamplePhoto(product, src) {
  return Boolean(src && product.colors.some((color) => samplePhoto(product, color) === src));
}

// The starter records keep their IDs and original metadata. Apply a default
// only where a variant lacks a photo and staff has left its colour unassigned.
export function withSamplePhotos(product) {
  let changed = false;
  const usedPhotos = new Map(product.variants.flatMap((variant) => variant.images.map((src) => [src, variant.color])));
  const variants = product.variants.map((variant) => {
    const photo = samplePhoto(product, variant.color);
    if (!photo || (usedPhotos.has(photo) && usedPhotos.get(photo) !== variant.color) || variant.images.length ||
        product.colorImages?.some((entry) => entry.color === variant.color)) return variant;
    changed = true;
    return { ...variant, images: [photo] };
  });
  return changed ? { ...product, variants } : product;
}

export function photoAlt(product, src) {
  const color = product.variants?.find((variant) => variant.images.includes(src))?.color;
  const custom = product.colorImages?.some((entry) => entry.color === color && entry.src === src);
  return custom || (color && samplePhoto(product, color) === src) ? product.name + " · " + color : product.alt;
}

const text = (value) => typeof value === "string" ? value.trim() : "";
const unique = (values) => [...new Set(values)];

// Product retains original media metadata. Only verified local files may be rendered.
// Variant = { sku, size, color, stock, held, active, images: string[] }.
export function buildProduct(fields, previous, colorImages) {
  const { id, price, discount = 0, rating = null } = fields;
  const name = text(fields.name);
  const brand = text(fields.brand);
  const category = text(fields.category);
  const sizes = unique(Array.isArray(fields.sizes) ? fields.sizes.filter((s) => Number.isFinite(s) && s > 0) : []);
  const colors = unique(Array.isArray(fields.colors) ? fields.colors.map(text).filter(Boolean) : []);
  if (!name || !brand || !category || !sizes.length || !colors.length ||
    !Number.isSafeInteger(price) || price <= 0 || price > 10000000 ||
    !Number.isFinite(discount) || discount < 0 || discount > 100 ||
    (rating !== null && (!Number.isFinite(rating) || rating < 1 || rating > 5))) {
    throw new Error("Check product details, price, discount, sizes and colours.");
  }
  const image = text(fields.image);
  const gallery = unique([image, ...(Array.isArray(fields.gallery) ? fields.gallery.map(text) : [])].filter(Boolean));
  const model = campaign.find((entry) => entry.id === id);
  if (colorImages !== undefined && !Array.isArray(colorImages)) throw new Error("Check the colour image assignments.");
  const assignments = colorImages ?? previous?.colorImages?.filter((entry) => colors.includes(entry.color)) ?? [];
  const assigned = new Map();
  for (const { color, src } of assignments) {
    if (!colors.includes(color) || assigned.has(color) || typeof src !== "string" || (src && !localImage(src))) {
      throw new Error("Use one local product image path per colour.");
    }
    if (src && colors.some((other) => other !== color && samplePhoto({ id, image, brand, category }, other) === src)) {
      throw new Error("That catalogue photo belongs to a different colour.");
    }
    if (src && model && color !== model.color && src.startsWith("/products/" + model.id + ".")) {
      throw new Error("The original studio photo belongs to " + model.color + ".");
    }
    assigned.set(color, src);
  }
  const imagesByColor = new Map(colors.map((color) => {
    const verified = model ? color === model.color && image === "/products/" + id + ".webp" : colors.length === 1;
    return [color, assigned.has(color) ? [assigned.get(color)].filter(Boolean) : verified ? gallery.filter(localImage) : []];
  }));
  const paths = [...imagesByColor.values()].flat();
  if (new Set(paths).size !== paths.length) throw new Error("Choose a different photo for each colour.");
  const variants = colors.flatMap((color) => sizes.map((size) => {
    const old = findVariant(previous, size, color);
    return {
      sku: [id, encodeURIComponent(color), size].join(":"),
      color, size, stock: old?.stock ?? model?.stock[size - 6] ?? 5,
      held: old?.held ?? 0, active: old?.active ?? true,
      images: imagesByColor.get(color),
    };
  }));
  return withSamplePhotos({ id, name, brand, price, discount, category, sizes, colors, rating, image, gallery, variants,
    sizeSystem: model ? "UK" : "", alt: model?.alt || name,
    colorImages: assignments });
}

export function catalogue(saved, warnings) {
  const models = campaign.map(({ id, name, color, price, category }) => buildProduct({
    id, name, price, category, brand: "Sai Shoes", sizes: [6, 7, 8, 9, 10],
    colors: [color], image: "/products/" + id + ".webp",
  }));
  const records = new Map();
  for (const row of saved ?? initialProducts) {
    try {
      if (!Number.isSafeInteger(row?.id) || row.id < 1 || records.has(row.id)) throw new Error("Invalid ID");
      records.set(row.id, buildProduct(row));
    } catch {
      warnings.add("Some older products could not be imported.");
    }
  }
  // A deliberately empty catalogue records staff deletions. A wholly unreadable one needs a fallback.
  if (saved?.length && !records.size) return catalogue(null, warnings);
  return [...models, ...records.values()];
}
