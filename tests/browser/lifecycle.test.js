import assert from "node:assert/strict";
import { test } from "node:test";
import { scenario, button, link, heading, open, total, addPace, coupon, startCheckout, place, staffPage } from "./support.js";

test("offline checkout, persistent confirmation and staff-assisted last-pair exchange", { timeout: 80000 }, () =>
  scenario(async (page, context) => {
    await addPace(page);
    await coupon(page, "PAST10");
    await page.getByRole("alert").getByText("Expired code").waitFor();
    await coupon(page, "STEP10");
    await total(page, "₹3,199");
    await page.getByLabel(/Express/).click();
    await total(page, "₹3,348");
    await startCheckout(page);
    await place(page, "failure");
    await heading(page, "Demo payment failed");
    await button(page, "Retry").click();
    await place(page, "pending");
    await heading(page, "Payment pending");
    await page.reload();
    await heading(page, "Payment pending");

    await context.setOffline(true);
    await button(page, "Resolve success").evaluate((element) => { element.click(); element.click(); });
    await heading(page, "Order placed");
    await total(page, "₹3,348");
    await link(page, "Track demo order").click();
    await heading(page, "Track order");
    await context.setOffline(false);
    await page.reload();
    await heading(page, "Track order");
    const orderPath = new URL(page.url()).pathname;

    const staff = await staffPage(context);
    const row = staff.locator(".staff-order");
    await row.locator("summary").click();
    await button(row, "Delivered").click();
    await heading(page, "Delivered");
    await button(page, "Request return or exchange").click();
    await page.getByLabel("Request type").selectOption("exchange");
    await page.getByLabel("Replacement size").selectOption({ label: "9" });
    await page.getByLabel("Sample reason").selectOption("Fit issue");
    await button(page, "Submit request").click();
    for (const [action, result] of [["Approve", "Approved"], ["Simulate pickup", "Picked up"],
      ["Pass inspection", "Inspected"], ["Dispatch replacement", "Replacement dispatched"],
      ["Deliver replacement", "Replacement delivered"]]) {
      await button(row, action).click();
      await page.getByText("Size exchange · " + result, { exact: true }).waitFor();
    }
    await page.reload();
    await page.getByText("Size exchange · Replacement delivered", { exact: true }).waitFor();
    await open(page, "/product/pace-01");
    assert.equal(await button(page, "8").isEnabled(), true);
    await open(page, "/orders");
    assert.equal(await page.locator(".orders-card").count(), 1);
    await open(page, "/login");
    await button(page, /^Mira/).click();
    await open(page, orderPath);
    await heading(page, "Order unavailable");
  }));

test("two profiles cannot purchase the same last UK 8", { timeout: 60000 }, () =>
  scenario(async (guest, context) => {
    await addPace(guest);
    await startCheckout(guest);
    const mira = await context.newPage();
    await open(mira, "/login");
    await button(mira, /^Mira/).click();
    await mira.waitForURL("**/shop");
    await addPace(mira);
    await startCheckout(mira);
    await Promise.all([guest, mira].map((page) =>
      button(page, "Place demo order").evaluate((element) => element.click())));
    const results = await Promise.all([guest, mira].map(async (page) => {
      const result = page.getByRole("heading", { name: /^(Order placed|Selection changed)$/ });
      await result.waitFor();
      return result.innerText();
    }));
    assert.deepEqual(results.sort(), ["Order placed", "Selection changed"]);
  }));

test("discounted partial refund and unpaid cash-on-delivery cancellation", { timeout: 80000 }, () =>
  scenario(async (page) => {
    await addPace(page);
    await addPace(page, 9);
    await coupon(page, "STEP10");
    await total(page, "₹6,698");
    await startCheckout(page);
    await place(page);
    await heading(page, "Order placed");
    await link(page, "Track demo order").click();
    await button(page, "Simulate delivery").click();
    await button(page.getByRole("dialog"), "Delivered").click();
    await heading(page, "Delivered");
    const first = page.locator(".aftercare-unit").first();
    await button(first, "Request return or exchange").click();
    await page.getByLabel("Sample reason").selectOption("Fit issue");
    await button(page, "Submit request").click();
    for (const step of ["Approve", "Simulate pickup", "Pass inspection", "Complete refund"]) {
      await button(first, step).click();
    }
    await first.getByText("Demo refund completed · ₹3,349", { exact: true }).waitFor();
    await page.reload();
    await page.getByText("Demo refunds completed · ₹3,349", { exact: true }).waitFor();
    assert.equal(await button(page.locator(".aftercare-unit").last(), "Request return or exchange").isVisible(), true);

    await addPace(page);
    await startCheckout(page);
    await page.getByLabel("Cash on delivery").click();
    await place(page);
    await heading(page, "Order placed");
    await link(page, "Track demo order").click();
    await button(page, "Cancel order").click();
    await button(page, "Confirm cancellation").click();
    await page.getByText("Cash on delivery · Voided · ₹0 refund", { exact: true }).waitFor();
    await open(page, "/product/pace-01");
    assert.equal(await button(page, "8").isEnabled(), true);
  }));
