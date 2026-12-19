"use strict";

/**
 * Captures the ten submission screenshots from the real production UI:
 * catalogue, bag, coupons, checkout and success at 1440×900 and 390×844.
 *
 * Usage: npm run build && npm run screenshots
 * (Set E2E_BASE_URL to reuse an already-running production server instead of
 * spawning a temporary one on port 3101.)
 */

const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const {
  addProductToBag,
  assertFooterHealthy,
  assertSessionClean,
  clickButtonByText,
  clickCouponCardButton,
  clickLinkByText,
  clickVisiblePayButton,
  getVisiblePayButtonInfo,
  goto,
  launchBrowser,
  openBagViaHeader,
  openSession,
  selectPaymentMethod,
  sleep,
  waitForBagLines,
  waitForBreakdownValue,
  waitForHeaderBagCount,
  waitForPath,
  waitForPayButton,
  waitForServer,
  waitForSuccess,
  waitForText,
} = require("../tests/e2e/helpers");

const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "docs", "screenshots");
const PORT = Number(process.env.SCREENSHOT_PORT || 3101);
const BASE_URL = process.env.E2E_BASE_URL || `http://localhost:${PORT}`;
const NEXT_BIN = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
const BUILD_ID = path.join(ROOT, ".next", "BUILD_ID");

async function isReachable(url) {
  try {
    const response = await fetch(url, { redirect: "manual" });
    return response.status < 500;
  } catch {
    return false;
  }
}

function stopServer(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    child.kill("SIGTERM");
  }
}

/** Waits for fonts and images, removes focus rings and parks the pointer. */
async function settle(page, delay = 260) {
  await page.evaluate(async () => {
    const timeout = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    await Promise.race([document.fonts.ready, timeout(1500)]);
    const pendingImages = Array.from(document.images).filter((image) => {
      if (image.complete) return false;
      if (image.closest("dialog:not([open])")) return false;
      const rect = image.getBoundingClientRect();
      return rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
    });
    await Promise.race([
      Promise.all(
        pendingImages.map(
          (image) =>
            new Promise((resolve) => {
              image.addEventListener("load", resolve, { once: true });
              image.addEventListener("error", resolve, { once: true });
            }),
        ),
      ),
      timeout(2000),
    ]);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
  const width = await page.evaluate(() => window.innerWidth);
  await page.mouse.move(Math.max(0, width - 1), 1);
  await sleep(delay);
}

async function capture(page, name) {
  const file = path.join(OUT_DIR, name);
  await page.screenshot({
    path: file,
    type: "png",
    fullPage: false,
    captureBeyondViewport: false,
  });
  const { size } = fs.statSync(file);
  console.log(`  saved docs/screenshots/${name} (${(size / 1024).toFixed(1)} kB)`);
}

async function captureDesktop(browser) {
  console.log("Desktop flow · 1440×900");
  const session = await openSession(browser, { width: 1440, height: 900 });
  const { page } = session;
  try {
    // 01 — Catalogue
    await goto(page, BASE_URL, "/");
    await waitForText(page, "Made to move.");
    await waitForHeaderBagCount(page, 0);
    await assertFooterHealthy(page, "catalogue desktop");
    await settle(page);
    await capture(page, "01-catalogue-desktop.png");

    // Build a bag that makes RUN20 (20% capped at ₹500) the best offer:
    // Drift Low ×2 (₹899 each) + Arc Low ×1 (₹2,499) = ₹4,297 selling.
    await addProductToBag(page, { name: "Drift Low", size: 9 });
    await addProductToBag(page, { name: "Drift Low", size: 9 });
    await addProductToBag(page, { name: "Arc Low", size: 9 });
    await waitForHeaderBagCount(page, 3);

    await clickLinkByText(page, "Offers", { root: "header" });
    await waitForPath(page, "/coupons");
    await waitForText(page, "Coupons & offers");
    await clickCouponCardButton(page, "RUN20", "Apply coupon");
    await waitForPath(page, "/bag");
    await waitForText(page, "Your bag");
    await waitForBagLines(page, [
      { name: "Drift Low", size: 9, quantity: 2 },
      { name: "Arc Low", size: 9, quantity: 1 },
    ]);
    await waitForBreakdownValue(page, "payable", "₹3,797");
    await assertFooterHealthy(page, "bag desktop");

    // 02 — Bag with applied coupon
    await page.evaluate(() => window.scrollTo(0, 0));
    await settle(page);
    await capture(page, "02-bag-desktop.png");

    // 03 — Coupons page with RUN20 applied and highlighted as best offer
    await clickLinkByText(page, "Offers", { root: "header" });
    await waitForPath(page, "/coupons");
    await waitForText(page, "RUN20 is applied — you save ₹500.");
    // Bring the coupon cards (including RUN20's applied + best-offer state) into view.
    await page.evaluate(() => {
      const heading = document.querySelector("#available-coupons-heading");
      if (heading) {
        window.scrollTo(
          0,
          Math.max(0, heading.getBoundingClientRect().top + window.scrollY - 24),
        );
      }
    });
    await settle(page);
    await capture(page, "03-coupons-desktop.png");

    // 04 — Checkout with UPI / Google Pay ready to pay
    await openBagViaHeader(page);
    await waitForText(page, "Your bag");
    await clickLinkByText(page, "Proceed to checkout");
    await waitForPath(page, "/checkout");
    await waitForText(page, "Checkout");
    await selectPaymentMethod(page, "upi");
    await clickButtonByText(page, "Google Pay");
    await waitForPayButton(
      page,
      (info) => info.disabled === false && info.text === "Pay ₹3,797",
    );
    await page.evaluate(() => {
      const section = document.querySelector(
        'section[aria-labelledby="payment-heading"]',
      );
      if (section) {
        window.scrollTo(
          0,
          Math.max(
            0,
            section.getBoundingClientRect().top + window.scrollY - 16,
          ),
        );
      }
    });
    await settle(page);
    const desktopPay = await getVisiblePayButtonInfo(page);
    console.log(
      `  desktop pay button: ${desktopPay.variant} "${desktopPay.text}" rect=${JSON.stringify(desktopPay.rect)}`,
    );
    await capture(page, "04-checkout-desktop.png");

    // 05 — Success confirmation (check animation finished)
    await clickVisiblePayButton(page);
    await waitForPayButton(
      page,
      (info) => info.disabled === true && info.text === "Processing…",
      4000,
    );
    await waitForSuccess(page);
    await waitForText(page, "Thank you for your order.");
    await sleep(900);
    // Scroll to the end so the demo disclaimer and Continue shopping action
    // sit fully above the fixed footer in the frame.
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    await settle(page, 80);
    await capture(page, "05-success-desktop.png");

    assertSessionClean(session, "desktop screenshots");
  } catch (error) {
    error.message += `\nconsole errors: ${JSON.stringify(session.errors.console)}\nnetwork errors: ${JSON.stringify(session.errors.network)}`;
    throw error;
  } finally {
    await session.context.close().catch(() => {});
  }
}

async function captureMobile(browser) {
  console.log("Mobile flow · 390×844");
  const session = await openSession(browser, {
    width: 390,
    height: 844,
    isMobile: true,
  });
  const { page } = session;
  try {
    // 01 — Catalogue
    await goto(page, BASE_URL, "/");
    await waitForText(page, "Made to move.");
    await waitForHeaderBagCount(page, 0);
    await assertFooterHealthy(page, "catalogue mobile");
    await settle(page);
    await capture(page, "01-catalogue-mobile.png");

    // Drift Low (₹899) + Everyday Knit (₹799) = ₹1,698 before coupon.
    await addProductToBag(page, { name: "Drift Low", size: 9 });
    await addProductToBag(page, { name: "Everyday Knit", size: 9 });
    await waitForHeaderBagCount(page, 2);

    await openBagViaHeader(page);
    await waitForText(page, "Your bag");
    await waitForBagLines(page, [
      { name: "Drift Low", size: 9, quantity: 1 },
      { name: "Everyday Knit", size: 9, quantity: 1 },
    ]);

    // 03 — Coupons before applying STRIDE200
    await clickLinkByText(page, "Apply a coupon");
    await waitForPath(page, "/coupons");
    await waitForText(page, "Coupons & offers");
    await assertFooterHealthy(page, "coupons mobile");
    // Bring the eligible coupon cards into view.
    await page.evaluate(() => {
      const heading = document.querySelector("#available-coupons-heading");
      if (heading) {
        window.scrollTo(
          0,
          Math.max(0, heading.getBoundingClientRect().top + window.scrollY - 20),
        );
      }
    });
    await settle(page);
    await capture(page, "03-coupons-mobile.png");

    // Apply STRIDE200 from its card, returning to the bag.
    await clickCouponCardButton(page, "STRIDE200", "Apply coupon");
    await waitForPath(page, "/bag");
    await waitForText(page, "Your bag");
    await waitForBagLines(page, [
      { name: "Drift Low", size: 9, quantity: 1 },
      { name: "Everyday Knit", size: 9, quantity: 1 },
    ]);
    await waitForBreakdownValue(page, "payable", "₹1,498");
    await assertFooterHealthy(page, "bag mobile");

    // 02 — Bag with STRIDE200 applied (order summary + proceeds action)
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    await settle(page);
    await capture(page, "02-bag-mobile.png");

    // 04 — Checkout with cash on delivery (< ₹5,000) selected
    await clickLinkByText(page, "Proceed to checkout");
    await waitForPath(page, "/checkout");
    await waitForText(page, "Checkout");
    await selectPaymentMethod(page, "cod");
    await waitForPayButton(
      page,
      (info) =>
        info.variant === "mobile" &&
        info.disabled === false &&
        info.text === "Place order · ₹1,498",
    );
    await page.evaluate(() => {
      const section = document.querySelector(
        'section[aria-labelledby="payment-heading"]',
      );
      if (section) {
        window.scrollTo(
          0,
          Math.max(
            0,
            section.getBoundingClientRect().top + window.scrollY - 16,
          ),
        );
      }
    });
    await settle(page);
    const mobilePay = await getVisiblePayButtonInfo(page);
    console.log(
      `  mobile pay button: ${mobilePay.variant} "${mobilePay.text}" rect=${JSON.stringify(mobilePay.rect)}`,
    );
    await capture(page, "04-checkout-mobile.png");

    // 05 — COD order placed confirmation
    await clickVisiblePayButton(page);
    await waitForPayButton(
      page,
      (info) => info.disabled === true && info.text === "Processing…",
      4000,
    );
    await waitForSuccess(page);
    await waitForText(page, "Your order is placed.");
    await sleep(900);
    await page.evaluate(() => window.scrollTo(0, 0));
    await settle(page, 80);
    await capture(page, "05-success-mobile.png");

    assertSessionClean(session, "mobile screenshots");
  } catch (error) {
    error.message += `\nconsole errors: ${JSON.stringify(session.errors.console)}\nnetwork errors: ${JSON.stringify(session.errors.network)}`;
    throw error;
  } finally {
    await session.context.close().catch(() => {});
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  let server = null;
  let stopping = false;
  if (!process.env.E2E_BASE_URL) {
    if (!fs.existsSync(BUILD_ID)) {
      console.error(
        "No production build found (.next/BUILD_ID). Run `npm run build` first.",
      );
      process.exit(1);
    }
    if (await isReachable(BASE_URL)) {
      console.error(
        `Port ${PORT} is already serving. Stop it, set SCREENSHOT_PORT to a free port, or set E2E_BASE_URL.`,
      );
      process.exit(1);
    }
    console.log(`Starting production server on ${BASE_URL} ...`);
    server = spawn(
      process.execPath,
      [NEXT_BIN, "start", "-p", String(PORT)],
      {
        cwd: ROOT,
        env: { ...process.env, NODE_ENV: "production" },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let output = "";
    server.stdout.on("data", (chunk) => {
      output += chunk.toString();
    });
    server.stderr.on("data", (chunk) => {
      output += chunk.toString();
    });
    server.on("exit", (code) => {
      if (!stopping && code !== 0 && code !== null) {
        console.error(`Production server exited with code ${code}:\n${output}`);
      }
    });
    try {
      await waitForServer(BASE_URL, 45000);
    } catch (error) {
      stopping = true;
      stopServer(server);
      throw new Error(`${error.message}\n${output}`);
    }
  }

  const browser = await launchBrowser();
  try {
    await captureDesktop(browser);
    await captureMobile(browser);
    console.log("Screenshots complete.");
  } finally {
    await browser.close().catch(() => {});
    stopping = true;
    stopServer(server);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
