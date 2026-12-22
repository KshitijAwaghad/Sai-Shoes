import { available } from "../store/catalogue.js";

export const chapters = [
  {
    slug: "chennai", city: "Chennai", time: "06:12", occasion: "Running", category: "Sports",
    productId: "pace-01", color: "Chalk / Orange",
    alt: "A chalk and orange runner meets the Chennai promenade as a red bus passes at sunrise.",
    wideFocus: "72% 84%", portraitFocus: "92% 50%", portraitScale: 1.035,
  },
  {
    slug: "delhi", city: "Delhi", time: "09:10", occasion: "Formals", category: "Formal",
    productId: "ledger-derby", color: "Chestnut",
    alt: "A chestnut leather Derby steps onto sunlit sandstone in Delhi.",
    wideFocus: "72% 81%", wideScale: 1.045, portraitFocus: "50% 68%",
  },
  {
    slug: "shillong", city: "Shillong", time: "15:30", occasion: "Outdoor", category: "Boots",
    productId: "ridge-mid", color: "Moss / Charcoal",
    alt: "An olive hiking boot grips a mossy rock on a misty forest trail in Shillong.",
    wideFocus: "72% 85%", portraitFocus: "82% 0%", portraitScale: 1.04,
  },
  {
    slug: "mumbai", city: "Mumbai", time: "19:42", occasion: "Sneakers", category: "Sneakers",
    productId: "night-shift", color: "Black / Gum",
    alt: "A black suede sneaker with a gum sole steps onto a rain-wet Mumbai street at night.",
    wideFocus: "72% 84%", portraitFocus: "17% 100%", portraitScale: 1.052,
  },
].map((chapter) => ({
  ...chapter,
  cta: "Shop " + chapter.occasion.toLowerCase(),
  url: "/shop?category=" + encodeURIComponent(chapter.category),
  image: "/campaign/" + chapter.slug,
}));

// Staff can remove a product, change its colour or move it out of its original edit.
// Only attach a direct link when the pictured variant is still in this category.
export function resolveChapters(products, picks) {
  return chapters.flatMap((chapter) => {
    const edit = products.filter((item) => item.category === chapter.category);
    if (!edit.length) return [];
    const featured = edit.find((item) => item.id === chapter.productId && item.variants.some((variant) =>
      variant.active && variant.color === chapter.color && variant.images.includes("/products/" + item.id + ".webp")
    ));
    const lead = edit.find((item) => item.id === picks?.[chapter.slug]) ?? featured;
    const rest = edit.filter((item) => item !== lead);
    const shelf = (lead ? [lead, ...rest] : rest).slice(0, 4);
    const sizes = [...new Set(edit.flatMap((item) =>
      item.variants.filter(available).map((variant) => variant.size)
    ))].sort((a, b) => a - b);
    return [{ ...chapter, featured, shelf, sizes }];
  });
}
