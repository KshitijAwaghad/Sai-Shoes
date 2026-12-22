import { chromium } from "playwright-core";
import { origin } from "./support.js";

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "chrome" });
try {
  // Cache and storage start empty for each independent navigation.
  for (let run = 1; run <= 3; run++) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 2,
      hasTouch: true, serviceWorkers: "block",
    });
    try {
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750, connectionType: "cellular4g",
      });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await page.addInitScript(() => {
        window.demoMetrics = { lcp: 0, cls: 0 };
        new PerformanceObserver((list) => {
          window.demoMetrics.lcp = list.getEntries().at(-1)?.startTime ?? 0;
        }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.demoMetrics.cls += entry.value;
        }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto(origin, { waitUntil: "networkidle" });
      await page.locator(".billboard img").first().evaluate((img) => img.decode());
      await page.evaluate(() => document.fonts.ready);
      const result = await page.evaluate(() => ({
        fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
        lcp: Math.round(window.demoMetrics.lcp),
        cls: +window.demoMetrics.cls.toFixed(4),
        transferredKiB: Math.round([...performance.getEntriesByType("navigation"), ...performance.getEntriesByType("resource")]
          .reduce((sum, entry) => sum + entry.transferSize, 0) / 1024),
      }));
      if (!result.fcp || !result.lcp) throw new Error("Chrome did not report paint timings.");
      console.log(JSON.stringify({ run, ...result }));
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
