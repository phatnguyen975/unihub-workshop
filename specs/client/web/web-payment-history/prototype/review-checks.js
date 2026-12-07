const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { chromium } = require("playwright");

function assert(cond, msg) {
  if (!cond) throw new Error("Assertion failed: " + msg);
}

(async () => {
  const outDir = path.join(os.tmpdir(), "unihub-payment-history-review");
  fs.mkdirSync(outDir, { recursive: true });

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch {
    browser = await chromium.launch({ channel: "msedge", headless: true });
  }

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();

  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.goto("http://127.0.0.1:4185/", { waitUntil: "networkidle" });
  await page.waitForSelector(".payment-card");

  // 1. Initial happy state: 3 items on page 1, Load more visible
  let count = await page.locator(".payment-card").count();
  assert(count === 3, `Expected 3 initial cards, got ${count}`);
  await page.screenshot({
    path: path.join(outDir, "list-1440-light.png"),
    fullPage: true,
  });

  // 2. Load more appends page 2 (total 6)
  await page.click('[data-action="load-more"]');
  await page.waitForFunction(
    () => document.querySelectorAll(".payment-card").length === 6,
  );

  // 3. Filter by COMPLETED -> resets & shows 3 completed items
  await page.click('[data-filter="COMPLETED"]');
  await page.waitForFunction(() => {
    const cards = document.querySelectorAll(".payment-card");
    return (
      cards.length === 3 &&
      Array.from(cards).every((c) => c.textContent.includes("Completed"))
    );
  });

  // 4. Open detail & return preserves filter
  await page.locator(".payment-card-link").first().click();
  await page.waitForSelector(".payment-detail-card");
  await page.screenshot({
    path: path.join(outDir, "detail-1440-light.png"),
    fullPage: true,
  });
  await page.click('a[href="#/payments"]');
  await page.waitForSelector(".payment-card");
  const completedPressed = await page
    .locator('[data-filter="COMPLETED"]')
    .getAttribute("aria-pressed");
  assert(completedPressed === "true", "Filter state should persist on back");

  // 5. Switch to VI + Dark mode and verify at 390px and 320px (no horizontal overflow)
  await page.click("#theme");
  await page.click("#locale");
  await page.click('[data-lang="vi"]');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(100);
  const overflow390 = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  assert(!overflow390, "Horizontal overflow detected at 390px");
  await page.screenshot({
    path: path.join(outDir, "list-390-vi-dark.png"),
    fullPage: true,
  });

  await page.setViewportSize({ width: 320, height: 720 });
  await page.waitForTimeout(100);
  const overflow320 = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  assert(!overflow320, "Horizontal overflow detected at 320px");

  // 6. Test error, empty, missing, session-expired, and non-student role
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.selectOption("#scenario", "error");
  await page.waitForSelector('[data-action="retry-list"]');

  await page.selectOption("#scenario", "empty");
  await page.waitForSelector(".payment-state-panel");

  await page.selectOption("#scenario", "session-expired");
  await page.waitForSelector('[data-action="reauth"]');
  await page.click('[data-action="reauth"]');
  await page.waitForSelector(".payment-card");

  await page.selectOption("#scenario", "missing");
  await page.waitForSelector(".payment-state-panel");

  await page.selectOption("#role", "ORGANIZER");
  await page.waitForSelector('[data-action="reset-role"]');

  assert(
    consoleErrors.length === 0,
    "Console/page errors detected: " + consoleErrors.join("; "),
  );

  console.log("web-payment-history prototype checks passed");
  console.log("Screenshots saved in:", outDir);
  await browser.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
