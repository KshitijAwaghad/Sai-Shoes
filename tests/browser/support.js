import assert from "node:assert/strict";
import { chromium } from "playwright-core";

export const origin = new URL(process.env.DEMO_PREVIEW ?? "http://127.0.0.1:41982").origin;

export async function scenario(run) {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "chrome" });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const failures = [];
  context.setDefaultTimeout(10000);
  await context.route("**/*", (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const document = req.resourceType() === "document";
    const asset = /^\/(?:assets|campaign|products)\//.test(url.pathname) &&
      /\.(?:js|css|woff2?|webp|avif|png)$/.test(url.pathname);
    if (url.origin === origin && req.method() === "GET" &&
        (document || asset || url.pathname === "/sai.svg")) return route.continue();
    failures.push(req.method() + " " + req.url());
    return route.abort();
  });
  await context.routeWebSocket(/.*/, (socket) => {
    failures.push("WebSocket " + socket.url());
    socket.close();
  });
  context.on("page", (page) => page.on("pageerror", (error) => failures.push(error.message)));
  try {
    const page = await context.newPage();
    await run(page, context);
    assert.deepEqual(failures, [], "Unexpected browser errors or network traffic");
  } finally {
    await browser.close();
  }
}

export const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" });
export const link = (page, name) => page.getByRole("link", { name, exact: true });
export const heading = (page, name) => page.getByRole("heading", { name, exact: true }).waitFor();
export const open = (page, path) => page.goto(origin + path);
export const total = (page, value) => page.locator(".total span:last-child").getByText(value, { exact: true }).waitFor();

export async function addPace(page, size = 8) {
  await open(page, "/product/pace-01");
  await button(page, String(size)).click();
  await button(page, "Add to bag").click();
  await page.locator(".Toastify__toast--success").first().waitFor();
  await link(page, "View bag").click();
}

export async function coupon(page, code) {
  await page.getByLabel("Coupon code").fill(code);
  await button(page, "Apply").click();
}

export async function startCheckout(page) {
  await page.locator("aside").getByRole("link", { name: "Checkout" }).click();
  await heading(page, "Checkout");
  assert.equal(await page.locator("main input:not([type=radio]), main textarea, main iframe, main form").count(), 0);
}

export async function place(page, outcome) {
  if (outcome) await page.getByLabel("Demo outcome").selectOption(outcome);
  await button(page, "Place demo order").click();
}

export async function staffPage(context) {
  const page = await context.newPage();
  await open(page, "/admin/login");
  await button(page, /^Staff/).click();
  await heading(page, "Admin Dashboard");
  return page;
}
