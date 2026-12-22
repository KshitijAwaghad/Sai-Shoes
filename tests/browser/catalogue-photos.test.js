import assert from "node:assert/strict";
import { test } from "node:test";
import { initialProducts } from "../../src/data/products.js";
import { scenario, button, heading, open } from "./support.js";

test("every original catalogue model has a local photograph for each colour", { timeout: 120000 }, () =>
  scenario(async (page) => {
    await open(page, "/shop");
    for (const index of [1, 2, 3]) {
      if (index > 1) await page.getByRole("link", { name: String(index), exact: true }).click();
      const cards = page.locator(".product-card");
      await cards.last().scrollIntoViewIfNeeded();
      assert.equal(await cards.locator(".sketch").count(), 0);
      assert.equal(await cards.locator("img.product-image").count(), 8);
      assert.equal(await cards.locator("img.product-image").evaluateAll(async (images) => {
        for (const image of images) image.loading = "eager";
        await Promise.all(images.map((image) => image.decode()));
        return images.every((image) => image.naturalWidth > 0);
      }), true);
    }

    for (const product of initialProducts) {
      await open(page, "/product/" + product.id);
      await heading(page, product.name);
      for (const color of product.colors) {
        if (product.colors.length > 1) await button(page, color).click();
        const image = page.locator(".open-photo img");
        const path = "/products/catalogue-" + product.id + "-" + color.toLowerCase() + ".webp";
        assert.equal(await image.getAttribute("src"), path);
        assert.match(await image.getAttribute("alt"), new RegExp(color, "i"));
        assert.ok(await image.evaluate(async (element) => {
          await element.decode();
          return element.naturalWidth;
        }));
      }
    }
  }));
