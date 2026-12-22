# India on Foot

A permanently demo-only Sai Shoes storefront built around four campaign scenes in Chennai, Delhi, Shillong and Mumbai. Browse, choose a pair and follow a simulated order through delivery, returns or a size exchange. Inventory, profiles, payments and logistics are local simulations.

## Run locally

Use Node.js 22.12+ or a newer supported LTS release.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The store starts as Guest. The menu and footer link to sample shopper profiles, My orders and Staff view.

## Three-minute walkthrough

1. Open the Chennai chapter, view Pace 01 and try the outsole gallery. Select Chalk / Orange and UK 8, then add the last available unit to the bag.
2. Apply `STEP10` for a total of ₹3,199 with free standard delivery. At checkout, use Pune and select Demo UPI. Try Failure, then Retry and Success. Select **Place demo order** and open tracking.
3. Choose **Simulate delivery**, then **Delivered**. Request a UK 9 size exchange for the original UK 8. Use the controls on the order, or switch to Staff view in another tab and open the order queue. Approve, simulate pickup, pass inspection, dispatch and deliver the replacement.
4. Open Pace 01 again. UK 8 returns to stock at inspection, and the UK 9 hold is consumed at dispatch. Revisit My orders for the receipt and notifications. **Reset demo data** in Staff view restores the sample catalogue and clears the demo records in that browser after confirmation.

## Architecture

- React and React Router render the campaign, catalogue, checkout, order history and staff dashboard. Vite bundles the app, fonts and local media. The Vercel rewrite serves direct SPA URLs.
- `StoreContext` provides the current persona and dispatches actions to the IndexedDB adapter. Profiles have separate bags and histories. The browser shares its sample catalogue and inventory across personas.
- The pure store modules calculate prices in integer paise and validate stock, coupon and order transitions. Checkout saves the order snapshot, stock change and bag update in one write transaction. A checkout attempt ID makes retries safe.
- BroadcastChannel updates open tabs after a committed write. If storage is unavailable, the store labels the session as temporary. Legacy catalogue and bag migration preserves the original browser keys.
- The staff dashboard uses the shopper order records for metrics and aftercare. Purchased receipts retain their product snapshots across catalogue edits.

## Before and after

| Original Sai Shoes homepage | India on Foot campaign |
| --- | --- |
| ![Original Sai Shoes homepage with a split layout](docs/demo/home-before.webp) | ![India on Foot Chennai hero with city selector](docs/demo/home-after.webp) |

## Production checks

```sh
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 41982 --strictPort
```

Keep the preview running and use a second terminal for the Playwright checks. They use an installed Chrome browser by default. Set `PLAYWRIGHT_CHANNEL` to another installed Chromium channel such as `msedge` if needed. `DEMO_PREVIEW` can point the checks at another local production preview origin.

```sh
npm run test:browser
node tests/browser/capture.js
node tests/browser/mobile-performance.js
```

The browser suite exercises offline checkout, duplicate attempts, two-tab inventory contention, staff-assisted exchange, partial refunds, COD cancellation, keyboard navigation, delayed scenes and stale links. The network check allows same-origin pages and static assets and rejects external requests, submissions and WebSockets. The capture script creates 56 images in the ignored `test-results/demo-previews` directory. The performance script makes three fresh Chrome navigations with controlled network and CPU throttling.

## Demo limits

The store uses preset addresses, local notifications and simulated payment and delivery outcomes. Staff and shopper roles are selectable demo personas. The four campaign shoes have illustrative photography and size guides. The original catalogue uses unbranded generated studio photos for its sample colourways. Staff can assign separate local photos to edited products and colours. In-app actions work offline once the app has loaded. A cold offline launch and images the browser has yet to load depend on network access. Clearing browser storage removes local demo history.
