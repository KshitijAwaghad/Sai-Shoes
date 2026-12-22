import assert from "node:assert/strict";
import { test } from "node:test";
import { scenario, open, heading, link, button } from "./support.js";

test("keyboard, slow scene decoding, reduced motion and direct route recovery", { timeout: 60000 }, () =>
  scenario(async (page) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    let release;
    const waitForPhoto = new Promise((resolve) => { release = resolve; });
    await page.route(/shillong-portrait\.(avif|webp)/, async (route) => {
      await waitForPhoto;
      await route.continue();
    });
    await open(page, "/");
    await heading(page, "India on foot.");
    const city = (name) => page.getByRole("tab", { name: new RegExp(name) });
    await city("Chennai").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await page.locator(".scene-notice").getByText(/Shillong.*loading/).waitFor();
    assert.equal(await city("Chennai").getAttribute("aria-selected"), "true");
    await city("Mumbai").click();
    await page.locator(".featured-link").getByText("Night Shift", { exact: true }).waitFor();
    release();
    await page.waitForLoadState("networkidle");
    assert.equal(await city("Mumbai").getAttribute("aria-selected"), "true");
    assert.equal(await page.locator(".scene").count(), 1);
    await page.reload();
    await page.locator(".featured-link").getByText("Night Shift", { exact: true }).waitFor();

    await open(page, "/product/pace-01");
    await heading(page, "Pace 01");
    const zoom = button(page, /^Zoom/);
    await zoom.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await page.getByRole("dialog").getByRole("heading", { name: "Pace 01 · Top" }).waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal(await zoom.evaluate((element) => element === document.activeElement), true);
    await page.reload();
    await heading(page, "Pace 01");
    assert.equal(await button(page, "Add to bag").isDisabled(), true);
    await open(page, "/product/invalid");
    await page.getByText("Product not found.", { exact: true }).waitFor();
    await open(page, "/orders/unknown");
    await heading(page, "Order unavailable");
    await link(page.locator("main"), "My orders").click();
    await heading(page, "My orders");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  }));
