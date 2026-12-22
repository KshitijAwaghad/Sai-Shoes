import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("Vercel config keeps deep links on the SPA and excludes the demo branch from Git deployments", () => {
  const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.equal(config.git?.deploymentEnabled?.["feat/india-on-foot"], false);
  assert.ok(config.rewrites?.some((rule) => rule.source === "/(.*)" && rule.destination === "/"));
});
