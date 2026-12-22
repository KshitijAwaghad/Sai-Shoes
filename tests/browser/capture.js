import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { scenario, open, addPace, startCheckout, place, staffPage, heading, link, button } from "./support.js";

const output = "test-results/demo-previews";
await mkdir(output, { recursive: true });
await scenario(async (page, context) => {
  const capture = async (target, name) => {
    const theme = await target.locator("html").getAttribute("data-theme");
    for (const [width, height] of [[320, 740], [390, 844], [768, 1024], [1440, 900]]) {
      await target.setViewportSize({ width, height });
      await target.evaluate(async () => {
        scrollTo(0, 0);
        await document.fonts.ready;
        await Promise.all([...document.images].filter((img) => img.loading !== "lazy").map((img) => img.decode().catch(() => {})));
      });
      assert.equal(await target.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, name + " at " + width);
      await target.screenshot({ path: output + "/" + name + "-" + theme + "-" + width + ".png", animations: "disabled" });
    }
  };
  for (const theme of ["light", "dark"]) {
    if (theme === "dark") {
      await open(page, "/");
      await page.getByRole("contentinfo").getByRole("button", { name: "Dark mode" }).click();
      await page.locator("html[data-theme=dark]").waitFor({ state: "attached" });
    }
    await open(page, "/");
    await page.locator(".billboard h1").waitFor();
    await capture(page, "home");
    await open(page, "/shop");
    await page.locator(".product-card").first().waitFor();
    await capture(page, "shop");
    await open(page, "/product/pace-01");
    await heading(page, "Pace 01");
    await capture(page, "product");
    await addPace(page, theme === "light" ? 8 : 9);
    await page.locator(".Toastify__toast--success").waitFor({ state: "detached" });
    await capture(page, "bag");
    await startCheckout(page);
    await capture(page, "checkout");
    await place(page);
    await heading(page, "Order placed");
    await link(page, "Track demo order").click();
    await button(page, "Simulate delivery").click();
    await page.getByRole("dialog").getByRole("button", { name: "In transit", exact: true }).click();
    await heading(page, "In transit");
    await capture(page, "tracking");
    const staff = await staffPage(context);
    await capture(staff, "admin");
    await staff.close();
  }
});
console.log("Captured 56 production previews in " + output);
