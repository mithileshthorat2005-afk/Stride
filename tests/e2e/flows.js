"use strict";

/**
 * STRIDE end-to-end browser flows (flows 1-9 from the brief) plus keyboard,
 * corrupted-storage and responsive layout checks.
 *
 * Runs against an already-built production server (see scripts/run-e2e-prod.js
 * or `npm run test:e2e`). Every flow gets its own isolated browser context so
 * localStorage and history never leak between tests.
 */

const assert = require("node:assert/strict");
const {
  FEEDBACK_SELECTOR,
  addProductToBag,
  assertContentClearOfFixedBar,
  assertControlsClearOfFooter,
  assertFooterHealthy,
  assertSessionClean,
  bodyText,
  changeBagLineSize,
  clickAriaButton,
  clickButtonByText,
  clickCouponCardButton,
  clickLinkByText,
  clickVisiblePayButton,
  dismissToast,
  fillInput,
  getBagLines,
  getBreakdown,
  getCouponSectionCodes,
  getFeedbackText,
  getHeaderBagCount,
  getHeaderBagLabel,
  getInputValue,
  getStoredState,
  getSuccessDetails,
  getVisiblePayButtonInfo,
  goto,
  launchBrowser,
  mainText,
  openBagViaHeader,
  openSession,
  scrollToBottom,
  selectPaymentMethod,
  sleep,
  visibleAlertTexts,
  waitForApp,
  waitForBagLines,
  waitForBreakdownValue,
  waitForHeaderBagCount,
  waitForPath,
  waitForPayButton,
  waitForServer,
  waitForSuccess,
  waitForText,
} = require("./helpers");

const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:3000";
const MINUS = "\u2212";
const DEMO_NOTICE =
  "Demo payment \u2014 no real money will be charged. Use fictional payment details only.";

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

async function withSession(browser, options, fn) {
  const session = await openSession(browser, options);
  try {
    await fn(session);
    assertSessionClean(session);
  } catch (error) {
    error.message += `\n    console errors: ${JSON.stringify(session.errors.console)}\n    network errors: ${JSON.stringify(session.errors.network)}`;
    throw error;
  } finally {
    await session.context.close().catch(() => {});
  }
}

async function expectPricing(page, expected, context = "pricing") {
  const rows = await getBreakdown(page);
  for (const [key, expectedValue] of Object.entries(expected)) {
    assert.ok(
      rows[key],
      `${context}: missing "${key}" row (found ${Object.keys(rows).join(", ")})`,
    );
    if (typeof expectedValue === "string") {
      assert.equal(rows[key].value, expectedValue, `${context}: ${key} value`);
    } else {
      if (expectedValue.value !== undefined) {
        assert.equal(
          rows[key].value,
          expectedValue.value,
          `${context}: ${key} value`,
        );
      }
      if (expectedValue.label !== undefined) {
        assert.equal(
          rows[key].label,
          expectedValue.label,
          `${context}: ${key} label`,
        );
      }
    }
  }
  return rows;
}

async function expectNoOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert.ok(
    metrics.scrollWidth <= metrics.innerWidth + 1,
    `${label}: horizontal overflow (scrollWidth ${metrics.scrollWidth} > innerWidth ${metrics.innerWidth})`,
  );
  assert.ok(
    metrics.bodyScrollWidth <= metrics.innerWidth + 1,
    `${label}: body overflow (${metrics.bodyScrollWidth} > ${metrics.innerWidth})`,
  );
}

async function getMainStatusText(page) {
  return page.evaluate(() => {
    const region = document.querySelector("main [role='status']");
    return (region?.innerText || "").replace(/\s+/g, " ").trim();
  });
}

async function waitForMainStatusText(page, expected, timeout = 8000) {
  await page.waitForFunction(
    (needle) => {
      const region = document.querySelector("main [role='status']");
      return (
        region !== null &&
        (region.innerText || "").replace(/\s+/g, " ").trim().includes(needle)
      );
    },
    { timeout },
    expected,
  );
}

// ---------------------------------------------------------------------------
// Flow 1 — UPI success, confirmation, refresh, continue shopping & fallbacks
// ---------------------------------------------------------------------------

test("Flow 1 · UPI success, confirmation snapshot, refresh and continue shopping", (browser) =>
  withSession(browser, { width: 1440, height: 900 }, async ({ page }) => {
    await goto(page, BASE_URL, "/");
    await waitForText(page, "Made to move.");
    assert.equal(
      await page.$$eval("article", (cards) => cards.length),
      12,
      "catalogue should show 12 products",
    );
    await waitForHeaderBagCount(page, 0);
    assert.equal(await getHeaderBagLabel(page), "Shopping bag, 0 items");
    await assertFooterHealthy(page, "catalogue");

    const landmarks = await page.evaluate(() => ({
      header: document.querySelectorAll("header").length,
      primaryNav: document.querySelectorAll('nav[aria-label="Primary"]').length,
      main: document.querySelectorAll("main").length,
      footer: document.querySelectorAll("footer").length,
      h1: document.querySelectorAll("h1").length,
    }));
    assert.deepEqual(landmarks, {
      header: 1,
      primaryNav: 1,
      main: 1,
      footer: 1,
      h1: 1,
    });

    // Add once; verify the accessible toast, live badge and aria-label.
    const toast = await addProductToBag(page, {
      name: "Drift Low",
      size: 9,
      dismiss: false,
    });
    assert.ok(toast.includes("Added Vayu Drift Low \u00B7 UK 9 to your bag."));
    assert.ok(toast.includes("View bag"));
    await waitForHeaderBagCount(page, 1);
    assert.equal(await getHeaderBagLabel(page), "Shopping bag, 1 item");
    assert.equal(await dismissToast(page), true);
    await waitForHeaderBagCount(page, 1);

    await openBagViaHeader(page);
    await waitForText(page, "Your bag");
    await assertFooterHealthy(page, "bag");
    await waitForBagLines(page, [{ name: "Drift Low", size: 9, quantity: 1 }]);
    await expectPricing(
      page,
      {
        totalMrp: { label: "Total MRP", value: "₹1,299" },
        productDiscount: { label: "Product discount", value: `${MINUS} ₹400` },
        couponDiscount: { label: "Coupon discount", value: "₹0" },
        deliveryFee: { label: "Delivery fee", value: "₹49" },
        payable: { label: "Amount payable", value: "₹948" },
      },
      "bag / 1 item",
    );
    assert.ok(
      (await mainText(page)).includes("Add ₹101 more for free delivery."),
      "delivery progress hint should ask for ₹101 more",
    );

    // Increase quantity in the bag: badge, delivery and pricing all update.
    await clickAriaButton(page, "Increase quantity of Drift Low UK 9");
    await waitForBagLines(page, [{ name: "Drift Low", size: 9, quantity: 2 }]);
    await waitForHeaderBagCount(page, 2);
    await waitForBreakdownValue(page, "payable", "₹1,798");
    assert.equal(await getHeaderBagLabel(page), "Shopping bag, 2 items");
    await expectPricing(
      page,
      {
        totalMrp: "₹2,598",
        productDiscount: `${MINUS} ₹800`,
        couponDiscount: "₹0",
        deliveryFee: "Free",
        payable: "₹1,798",
      },
      "bag / 2 items",
    );
    const bagText = await mainText(page);
    assert.ok(bagText.includes("Free delivery unlocked."));

    await clickLinkByText(page, "Proceed to checkout");
    await waitForPath(page, "/checkout");
    await waitForText(page, "Checkout");
    assert.equal(await page.$eval("h1", (el) => el.textContent.trim()), "Checkout");
    await assertFooterHealthy(page, "checkout");
    assert.ok(
      (await mainText(page)).includes(DEMO_NOTICE),
      "demo payment notice should match the required copy",
    );
    assert.ok((await mainText(page)).includes("Drift Low \u00B7 UK 9 \u00D7 2"));

    let pay = await getVisiblePayButtonInfo(page);
    assert.equal(pay.count, 1);
    assert.equal(pay.variant, "desktop");
    assert.equal(pay.disabled, true);
    assert.equal(pay.hint, "Select a payment method to continue.");

    await selectPaymentMethod(page, "upi");
    await waitForText(page, "Choose a UPI app");
    pay = await getVisiblePayButtonInfo(page);
    assert.equal(pay.disabled, true);
    assert.equal(pay.hint, "Choose a UPI app or enter a UPI ID.");

    await clickButtonByText(page, "Google Pay");
    await page.waitForFunction(() => {
      const buttons = [...document.querySelectorAll("main button")];
      return buttons.some(
        (button) =>
          button.textContent.trim() === "Google Pay" &&
          button.getAttribute("aria-pressed") === "true",
      );
    });
    await waitForPayButton(
      page,
      (info) => info.disabled === false && info.text === "Pay ₹1,798",
    );
    pay = await getVisiblePayButtonInfo(page);
    assert.equal(pay.hint, "Demo payment — no real money is charged.");

    await clickVisiblePayButton(page);
    await waitForPayButton(
      page,
      (info) =>
        info.disabled === true &&
        info.text === "Processing…" &&
        info.ariaBusy === "true",
      4000,
    );
    await waitForSuccess(page);
    await sleep(650);

    const details = await getSuccessDetails(page);
    assert.equal(details.heading, "Thank you for your order.");
    assert.equal(details.hasCheck, true);
    assert.equal(details.checkAnimationName, "stride-check-in");
    assert.match(details.meta["Order ID"], /^STR-[0-9A-Z]+-[0-9A-Z]{5}$/);
    assert.equal(details.meta["Payment method"], "UPI \u00B7 Google Pay");
    assert.equal(details.meta["Payment status"], "Paid (demo)");
    assert.ok(details.meta["Order date"].length > 8);
    assert.ok(details.meta["Estimated delivery"].length > 8);
    assert.equal(details.meta["Amount due on delivery"], undefined);
    assert.equal(details.pricing.payable.label, "Amount paid");
    assert.equal(details.pricing.payable.value, "₹1,798");
    assert.equal(details.pricing.totalMrp.value, "₹2,598");
    assert.equal(details.pricing.productDiscount.value, `${MINUS} ₹800`);
    assert.equal(details.pricing.deliveryFee.value, "Free");
    assert.equal(details.items.length, 1);
    assert.ok(details.items[0].text.includes("Drift Low"));
    assert.ok(details.items[0].text.includes("UK 9 \u00B7 Qty 2"));
    assert.ok(details.items[0].text.includes("₹1,798"));
    assert.ok(details.items[0].imageAlt.length > 5);
    assert.ok(
      details.text.includes(
        "Your demo payment of ₹1,798 was successful. No real money was charged.",
      ),
    );
    assert.ok(
      details.text.includes(
        "Demo order — no real payment was processed and nothing will be shipped.",
      ),
    );
    await assertFooterHealthy(page, "success");
    const orderId = details.meta["Order ID"];
    assert.ok(details.storedOrder, "order snapshot must be persisted");
    assert.equal(details.storedOrder.orderId, orderId);
    assert.equal(details.storedOrder.items.length, 1);
    assert.equal(details.storedOrder.items[0].quantity, 2);
    assert.equal(details.storedOrder.paymentMethod, "upi");
    assert.equal(details.storedOrder.paymentMethodLabel, "UPI \u00B7 Google Pay");
    assert.equal(details.storedOrder.paymentStatus, "paid");
    assert.equal(details.storedOrder.amountDueOnDelivery, 0);
    assert.equal(details.storedOrder.pricing.payable, 1798);
    assert.equal(details.storedOrder.pricing.couponDiscount, 0);
    assert.equal(details.storedOrder.estimatedDeliveryDate.length, 10);
    assert.deepEqual(details.storedBag, {
      version: 1,
      items: [],
      couponCode: null,
    });
    await waitForHeaderBagCount(page, 0);
    const storageKeys = await page.evaluate(() => Object.keys(localStorage).sort());
    assert.deepEqual(storageKeys, ["stride.bag.v1", "stride.order.v1"]);

    // Refresh restores the persisted snapshot.
    await page.reload({ waitUntil: "networkidle0" });
    await waitForApp(page);
    await waitForText(page, "Thank you for your order.");
    assert.equal(await page.$eval("h1", (el) => el.textContent.trim()), "Thank you for your order.");
    const refreshed = await getSuccessDetails(page);
    assert.equal(refreshed.meta["Order ID"], orderId);
    assert.deepEqual(refreshed.meta, details.meta);
    assert.deepEqual(refreshed.pricing, details.pricing);
    assert.deepEqual(refreshed.items, details.items);
    assert.equal(refreshed.storedOrder.orderId, orderId);
    assert.equal(refreshed.storedOrder.createdAt, details.storedOrder.createdAt);
    await waitForHeaderBagCount(page, 0);

    // Continue shopping clears the bag and persisted order.
    await clickButtonByText(page, "Continue shopping");
    await waitForPath(page, "/");
    await waitForText(page, "Made to move.");
    assert.equal(
      await page.evaluate(() => window.location.hash),
      "#catalogue",
    );
    await waitForHeaderBagCount(page, 0);
    const afterContinue = await getStoredState(page);
    assert.equal(afterContinue.order.raw, null);
    assert.deepEqual(afterContinue.bag.value, {
      version: 1,
      items: [],
      couponCode: null,
    });

    // Direct navigation after completion shows safe fallbacks, never a stale order.
    await goto(page, BASE_URL, "/success");
    await waitForText(page, "No recent order");
    assert.equal(await page.$eval("h1", (el) => el.textContent.trim()), "No recent order");
    assert.ok(
      !/STR-[0-9A-Z]+-[0-9A-Z]{5}/.test(await bodyText(page)),
      "fallback page must not show an order id",
    );
    const fallbackLink = await page.$eval(
      'main a[href="/#catalogue"]',
      (el) => el.textContent.trim(),
    );
    assert.equal(fallbackLink, "Continue shopping");
    await assertFooterHealthy(page, "success fallback");

    await goto(page, BASE_URL, "/checkout");
    await waitForText(page, "Your bag is empty");
    assert.equal(
      await page.$eval("h1", (el) => el.textContent.trim()),
      "Your bag is empty",
    );
    assert.equal((await getVisiblePayButtonInfo(page)).count, 0);
    const checkoutEmptyText = await mainText(page);
    assert.ok(checkoutEmptyText.includes("Add a pair to your bag before checking out."));
    assert.ok(checkoutEmptyText.includes("cannot be paid for twice"));
    await assertFooterHealthy(page, "empty checkout");
  }),
);

// ---------------------------------------------------------------------------
// Flow 2 — Multiple variants, merged size change, card payment and data hygiene
// ---------------------------------------------------------------------------

test("Flow 2 · Multi-variant bag, size-change merge and Mastercard demo payment", (browser) =>
  withSession(browser, { width: 1440, height: 900 }, async ({ page }) => {
    await goto(page, BASE_URL, "/");
    await waitForText(page, "Made to move.");

    await addProductToBag(page, { name: "Drift Low", size: 9 });
    await addProductToBag(page, { name: "Drift Low", size: 9 });
    await addProductToBag(page, { name: "Drift Low", size: 8 });
    await waitForHeaderBagCount(page, 3);
    assert.equal(await getHeaderBagLabel(page), "Shopping bag, 3 items");

    await openBagViaHeader(page);
    await waitForText(page, "Your bag");
    await waitForBagLines(page, [
      { name: "Drift Low", size: 9, quantity: 2 },
      { name: "Drift Low", size: 8, quantity: 1 },
    ]);
    const lines = await getBagLines(page);
    assert.equal(lines.length, 2);
    assert.ok(lines[0].text.includes("₹1,798"));
    assert.ok(lines[1].text.includes("₹899"));
    await expectPricing(
      page,
      {
        totalMrp: "₹3,897",
        productDiscount: `${MINUS} ₹1,200`,
        deliveryFee: "Free",
        payable: "₹2,697",
      },
      "multi-variant bag",
    );

    // Changing UK 9 into the existing UK 8 line merges and caps implicitly at 10.
    await changeBagLineSize(page, "Drift Low", 9, 8);
    await waitForBagLines(page, [{ name: "Drift Low", size: 8, quantity: 3 }]);
    await waitForBreakdownValue(page, "payable", "₹2,697");
    const mergedLines = await getBagLines(page);
    assert.equal(mergedLines.length, 1, "lines should merge after size change");
    assert.ok(mergedLines[0].text.includes("UK 8"));
    assert.ok(mergedLines[0].text.includes("₹2,697"));
    assert.equal(await page.$eval('[aria-label="Quantity: 3"]', (el) => el.textContent.trim()), "3");
    await waitForHeaderBagCount(page, 3);

    await clickLinkByText(page, "Proceed to checkout");
    await waitForPath(page, "/checkout");
    await waitForText(page, "Checkout");
    const summaryText = await mainText(page);
    assert.ok(summaryText.includes("Drift Low \u00B7 UK 8 \u00D7 3"));
    assert.ok(summaryText.includes("₹2,697"));

    await selectPaymentMethod(page, "card");
    await waitForText(page, "Demo cards");
    const demoRows = await page.$$eval("main li", (items) =>
      items
        .filter((item) => item.querySelector("button")?.textContent.includes("Use number"))
        .map((item) => item.innerText.replace(/\s+/g, " ").trim()),
    );
    assert.ok(demoRows.some((row) => row.includes("Visa") && row.includes("4111 1111 1111 1111")));
    assert.ok(demoRows.some((row) => row.includes("Mastercard") && row.includes("5555 5555 5555 4444")));
    assert.ok(demoRows.some((row) => row.includes("RuPay") && row.includes("6076 9000 0000 0000")));

    const useDemoCard = async (number) => {
      const clicked = await page.evaluate((demoNumber) => {
        const row = [...document.querySelectorAll("main li")].find((item) =>
          (item.innerText || "").includes(demoNumber),
        );
        const button = row
          ? [...row.querySelectorAll("button")].find(
              (candidate) => candidate.textContent.trim() === "Use number",
            )
          : null;
        if (!button || button.disabled) return false;
        button.click();
        return true;
      }, number);
      assert.equal(clicked, true, `Use number failed for ${number}`);
    };

    await useDemoCard("5555 5555 5555 4444");
    await page.waitForFunction(
      () => document.querySelector("#card-number")?.value === "5555 5555 5555 4444",
      { timeout: 4000 },
    );
    const brandChip = await page.evaluate(() => {
      const input = document.querySelector("#card-number");
      const container = input?.parentElement;
      return container ? (container.innerText || "").replace(/\s+/g, " ").trim() : "";
    });
    assert.match(brandChip, /mastercard/i, `brand chip missing: ${brandChip}`);

    await fillInput(page, "#card-holder", "Demo Shopper");
    await fillInput(page, "#card-expiry", "1234");
    await fillInput(page, "#card-cvv", "123");
    assert.equal(await getInputValue(page, "#card-number"), "5555 5555 5555 4444");
    assert.equal(await getInputValue(page, "#card-holder"), "Demo Shopper");
    assert.equal(
      await getInputValue(page, "#card-expiry"),
      "12/34",
      "expiry should auto-format as MM/YY",
    );
    assert.equal(await getInputValue(page, "#card-cvv"), "123");
    await waitForPayButton(
      page,
      (info) => info.disabled === false && info.text === "Pay ₹2,697",
    );

    // Switching methods clears transient card data from memory.
    await selectPaymentMethod(page, "upi");
    await waitForText(page, "Choose a UPI app");
    assert.equal(await page.$("#card-number"), null);
    await selectPaymentMethod(page, "card");
    await page.waitForSelector("#card-number");
    assert.equal(await getInputValue(page, "#card-number"), "");
    assert.equal(await getInputValue(page, "#card-holder"), "");
    assert.equal(await getInputValue(page, "#card-expiry"), "");
    assert.equal(await getInputValue(page, "#card-cvv"), "");
    await waitForPayButton(
      page,
      (info) => info.disabled === true && info.text === "Pay ₹2,697",
    );
    const reOpenedChip = await page.evaluate(() => {
      const input = document.querySelector("#card-number");
      return (input?.parentElement?.innerText || "").replace(/\s+/g, " ").trim();
    });
    assert.ok(!/mastercard/i.test(reOpenedChip));

    await useDemoCard("5555 5555 5555 4444");
    await fillInput(page, "#card-holder", "Demo Shopper");
    await fillInput(page, "#card-expiry", "1234");
    await fillInput(page, "#card-cvv", "123");
    await waitForPayButton(
      page,
      (info) => info.disabled === false && info.text === "Pay ₹2,697",
    );

    await clickVisiblePayButton(page);
    await page.waitForFunction(
      () => {
        const input = document.querySelector("#card-number");
        return input instanceof HTMLInputElement && input.matches(":disabled");
      },
      { timeout: 4000 },
    );
    await waitForPayButton(
      page,
      (info) => info.disabled === true && info.text === "Processing…",
      4000,
    );
    await waitForSuccess(page);
    await sleep(500);

    const details = await getSuccessDetails(page);
    assert.equal(details.heading, "Thank you for your order.");
    assert.equal(details.meta["Payment method"], "Card \u00B7 Mastercard ending 4444");
    assert.equal(details.meta["Payment status"], "Paid (demo)");
    assert.equal(details.pricing.payable.label, "Amount paid");
    assert.equal(details.pricing.payable.value, "₹2,697");
    assert.equal(details.items.length, 1);
    assert.ok(details.items[0].text.includes("UK 8 \u00B7 Qty 3"));
    assert.ok(details.items[0].text.includes("₹2,697"));

    const stored = await getStoredState(page);
    assert.equal(stored.order.value.orderId, details.meta["Order ID"]);
    assert.equal(stored.order.value.paymentMethod, "card");
    assert.equal(
      stored.order.value.paymentMethodLabel,
      "Card \u00B7 Mastercard ending 4444",
    );
    assert.equal(stored.order.value.paymentStatus, "paid");
    assert.equal(stored.order.value.amountDueOnDelivery, 0);
    assert.deepEqual(stored.bag.value, { version: 1, items: [], couponCode: null });

    // No sensitive card data is rendered on the confirmation or persisted.
    const pageText = await bodyText(page);
    const orderRaw = stored.order.raw || "";
    for (const forbidden of [
      "Demo Shopper",
      "5555 5555 5555 4444",
      "5555555555554444",
      "12/34",
    ]) {
      assert.ok(!pageText.includes(forbidden), `success page leaked "${forbidden}"`);
      assert.ok(!orderRaw.includes(forbidden), `order storage leaked "${forbidden}"`);
    }
    assert.ok(!orderRaw.includes("cvv"));
    assert.ok(!orderRaw.includes("cardNumber"));
    assert.ok(!orderRaw.includes("expiry"));
    const storedKeys = await page.evaluate(() => Object.keys(localStorage).sort());
    assert.deepEqual(storedKeys, ["stride.bag.v1", "stride.order.v1"]);
    await waitForHeaderBagCount(page, 0);
  }),
);

// ---------------------------------------------------------------------------
// Flow 3 — Delivery threshold, low-value bag and cash on delivery
// ---------------------------------------------------------------------------

test("Flow 3 · Free-delivery threshold feedback and low-value cash on delivery", (browser) =>
  withSession(browser, { width: 1440, height: 900 }, async ({ page }) => {
    await goto(page, BASE_URL, "/");
    await waitForText(page, "Made to move.");
    await addProductToBag(page, { name: "Drift Low", size: 9 });
    await addProductToBag(page, { name: "Everyday Knit", size: 9 });
    await waitForHeaderBagCount(page, 2);

    await openBagViaHeader(page);
    await waitForText(page, "Your bag");
    await waitForBagLines(page, [
      { name: "Drift Low", size: 9, quantity: 1 },
      { name: "Everyday Knit", size: 9, quantity: 1 },
    ]);
    await expectPricing(
      page,
      {
        totalMrp: "₹2,398",
        productDiscount: `${MINUS} ₹700`,
        couponDiscount: "₹0",
        deliveryFee: "Free",
        payable: "₹1,698",
      },
      "bag above free-delivery threshold",
    );
    assert.ok((await mainText(page)).includes("Free delivery unlocked."));

    await clickAriaButton(page, "Remove Everyday Knit UK 9 from bag");
    await waitForBagLines(page, [{ name: "Drift Low", size: 9, quantity: 1 }]);
    await waitForHeaderBagCount(page, 1);
    await waitForBreakdownValue(page, "payable", "₹948");
    await expectPricing(
      page,
      {
        totalMrp: "₹1,299",
        productDiscount: `${MINUS} ₹400`,
        couponDiscount: "₹0",
        deliveryFee: "₹49",
        payable: "₹948",
      },
      "bag below free-delivery threshold",
    );
    const lowBagText = await mainText(page);
    assert.ok(lowBagText.includes("Add ₹101 more for free delivery."));
    assert.ok(!lowBagText.includes("Everyday Knit"));

    await clickLinkByText(page, "Proceed to checkout");
    await waitForPath(page, "/checkout");
    await waitForText(page, "Checkout");
    assert.ok((await mainText(page)).includes(DEMO_NOTICE));
    assert.ok((await mainText(page)).includes("Drift Low \u00B7 UK 9 \u00D7 1"));

    const codBefore = await page.$eval(
      'input[name="payment-method"][value="cod"]',
      (input) => ({
        disabled: input.disabled,
        checked: input.checked,
      }),
    );
    assert.deepEqual(codBefore, { disabled: false, checked: false });

    await selectPaymentMethod(page, "cod");
    await waitForText(
      page,
      "Cash on delivery is available for orders below ₹5,000.",
    );
    const codPanelText = await page.$eval(
      'section[aria-labelledby="payment-heading"]',
      (section) => (section.innerText || "").replace(/\s+/g, " ").trim(),
    );
    assert.ok(codPanelText.includes("Keep ₹948 ready for the delivery partner."));
    await waitForPayButton(
      page,
      (info) => info.disabled === false && info.text === "Place order · ₹948",
    );

    await clickVisiblePayButton(page);
    await waitForPayButton(
      page,
      (info) => info.disabled === true && info.text === "Processing…" && info.ariaBusy === "true",
      4000,
    );
    await waitForSuccess(page);
    await sleep(500);

    const details = await getSuccessDetails(page);
    assert.equal(details.heading, "Your order is placed.");
    assert.equal(details.meta["Payment method"], "Cash on delivery");
    assert.equal(details.meta["Payment status"], "Payment due on delivery");
    assert.equal(details.meta["Amount due on delivery"], "₹948");
    assert.equal(details.pricing.payable.label, "Amount due on delivery");
    assert.equal(details.pricing.payable.value, "₹948");
    assert.equal(details.pricing.deliveryFee.value, "₹49");
    assert.equal(details.pricing.totalMrp.value, "₹1,299");
    assert.ok(
      details.text.includes(
        "Your order is confirmed. Please pay ₹948 on delivery — payment has not been collected yet.",
      ),
    );
    assert.ok(
      details.text.includes("No payment has been collected yet."),
    );
    assert.ok(details.text.includes("Amount due on delivery"));
    assert.ok(!details.text.includes("Amount paid"));
    assert.ok(!details.text.includes("Paid (demo)"));
    assert.ok(!details.text.includes("was successful"));
    assert.equal(details.items.length, 1);
    assert.ok(details.items[0].text.includes("UK 9 \u00B7 Qty 1"));
    assert.ok(details.items[0].text.includes("₹899"));
    assert.ok(
      details.text.includes(
        "Demo order — no real payment was processed and nothing will be shipped.",
      ),
    );

    const stored = await getStoredState(page);
    assert.equal(stored.order.value.paymentMethod, "cod");
    assert.equal(stored.order.value.paymentMethodLabel, "Cash on delivery");
    assert.equal(stored.order.value.paymentStatus, "due_on_delivery");
    assert.equal(stored.order.value.amountDueOnDelivery, 948);
    assert.equal(stored.order.value.pricing.payable, 948);
    assert.equal(stored.order.value.pricing.deliveryFee, 49);
    assert.deepEqual(stored.bag.value, { version: 1, items: [], couponCode: null });
    await waitForHeaderBagCount(page, 0);
    await assertFooterHealthy(page, "COD success");
  }),
);

// ---------------------------------------------------------------------------
// Flow 4 — High-value COD block, address validation and net banking
// ---------------------------------------------------------------------------

test("Flow 4 · High-value COD block, address edit/add validation and net banking", (browser) =>
  withSession(browser, { width: 1440, height: 900 }, async ({ page }) => {
    await goto(page, BASE_URL, "/");
    await waitForText(page, "Made to move.");
    await addProductToBag(page, { name: "Tempo Runner", size: 9 });
    await addProductToBag(page, { name: "Tempo Runner", size: 9 });
    await waitForHeaderBagCount(page, 2);

    await openBagViaHeader(page);
    await waitForText(page, "Your bag");
    await waitForBagLines(page, [{ name: "Tempo Runner", size: 9, quantity: 2 }]);
    await expectPricing(
      page,
      { deliveryFee: "Free", payable: "₹5,998" },
      "high-value bag",
    );

    await clickLinkByText(page, "Proceed to checkout");
    await waitForPath(page, "/checkout");
    await waitForText(page, "Checkout");

    // ₹5,998 is not strictly below ₹5,000, so COD must be disabled.
    const cod = await page.$eval(
      'input[name="payment-method"][value="cod"]',
      (input) => ({
        disabled: input.disabled,
        checked: input.checked,
        label: (input.closest("label")?.innerText || "").replace(/\s+/g, " ").trim(),
      }),
    );
    assert.equal(cod.disabled, true);
    assert.equal(cod.checked, false);
    assert.ok(cod.label.includes("Cash on delivery"));
    assert.ok(cod.label.includes("Available only for orders below ₹5,000"));
    // A disabled radio cannot be selected, even programmatically.
    await page.$eval('input[name="payment-method"][value="cod"]', (input) => input.click());
    assert.equal(
      await page.$eval('input[name="payment-method"][value="cod"]', (input) => input.checked),
      false,
    );
    let pay = await getVisiblePayButtonInfo(page);
    assert.equal(pay.disabled, true);
    assert.equal(pay.hint, "Select a payment method to continue.");

    // Edit saved address: prefilled, validation errors, save, cancel restore.
    await clickButtonByText(page, "Change selected address");
    await page.waitForSelector("#address-full-name");
    assert.equal(await getInputValue(page, "#address-full-name"), "Aarav Sharma");
    assert.equal(await getInputValue(page, "#address-mobile"), "9876543210");
    assert.equal(await getInputValue(page, "#address-pin"), "411001");
    pay = await getVisiblePayButtonInfo(page);
    assert.equal(pay.hint, "Select or save a delivery address to continue.");

    await fillInput(page, "#address-pin", "011001");
    await fillInput(page, "#address-city", "");
    await clickButtonByText(page, "Save address");
    await waitForText(page, "Enter a valid 6-digit PIN code.");
    assert.ok((await mainText(page)).includes("Enter the city."));
    const fieldAttrs = await page.evaluate(() => {
      const pin = document.querySelector("#address-pin");
      const city = document.querySelector("#address-city");
      return {
        pinInvalid: pin?.getAttribute("aria-invalid"),
        pinDescribedBy: pin?.getAttribute("aria-describedby"),
        pinError: document.querySelector("#address-pin-error")?.textContent?.trim(),
        cityInvalid: city?.getAttribute("aria-invalid"),
        cityDescribedBy: city?.getAttribute("aria-describedby"),
        cityError: document.querySelector("#address-city-error")?.textContent?.trim(),
      };
    });
    assert.deepEqual(fieldAttrs, {
      pinInvalid: "true",
      pinDescribedBy: "address-pin-error",
      pinError: "Enter a valid 6-digit PIN code.",
      cityInvalid: "true",
      cityDescribedBy: "address-city-error",
      cityError: "Enter the city.",
    });
    pay = await getVisiblePayButtonInfo(page);
    assert.equal(pay.disabled, true);
    assert.equal(pay.hint, "Select or save a delivery address to continue.");

    await fillInput(page, "#address-city", "Pune");
    await fillInput(page, "#address-pin", "411001");
    await clickButtonByText(page, "Save address");
    await page.waitForFunction(() => document.querySelector("#address-full-name") === null, {
      timeout: 4000,
    });
    await waitForPayButton(
      page,
      (info) => info.disabled === true && info.hint === "Select a payment method to continue.",
    );
    assert.equal(
      await page.$eval('input[name="delivery-address"]:checked', (input) => input.value),
      "address-home",
    );

    // Cancel discards edits and restores the previously selected address.
    await clickButtonByText(page, "Change selected address");
    await page.waitForSelector("#address-full-name");
    await fillInput(page, "#address-full-name", "Should Not Save");
    await clickButtonByText(page, "Cancel");
    await page.waitForFunction(() => document.querySelector("#address-full-name") === null, {
      timeout: 4000,
    });
    assert.ok(!(await mainText(page)).includes("Should Not Save"));
    assert.equal(
      await page.$eval('input[name="delivery-address"]:checked', (input) => input.value),
      "address-home",
    );

    // Add a new address: empty submission shows every field error.
    await clickButtonByText(page, "Add new address");
    await page.waitForSelector("#address-full-name");
    assert.equal(await getInputValue(page, "#address-full-name"), "");
    await clickButtonByText(page, "Save address");
    await waitForText(page, "Enter the recipient’s full name.");
    const emptyErrors = await page.evaluate(() => {
      const ids = [
        "address-full-name",
        "address-mobile",
        "address-line1",
        "address-city",
        "address-state",
        "address-pin",
      ];
      const result = {};
      for (const id of ids) {
        const input = document.querySelector(`#${id}`);
        result[id] = {
          invalid: input?.getAttribute("aria-invalid"),
          error: document.querySelector(`#${id}-error`)?.textContent?.trim() ?? null,
        };
      }
      return result;
    });
    assert.equal(emptyErrors["address-full-name"].invalid, "true");
    assert.equal(emptyErrors["address-full-name"].error, "Enter the recipient’s full name.");
    assert.equal(emptyErrors["address-mobile"].invalid, "true");
    assert.equal(emptyErrors["address-mobile"].error, "Enter a valid 10-digit Indian mobile number.");
    assert.equal(emptyErrors["address-line1"].invalid, "true");
    assert.equal(emptyErrors["address-line1"].error, "Enter the house number and street.");
    assert.equal(emptyErrors["address-city"].error, "Enter the city.");
    assert.equal(emptyErrors["address-state"].error, "Enter the state.");
    assert.equal(emptyErrors["address-pin"].error, "Enter a valid 6-digit PIN code.");
    pay = await getVisiblePayButtonInfo(page);
    assert.equal(pay.disabled, true);
    assert.equal(pay.hint, "Select or save a delivery address to continue.");

    await fillInput(page, "#address-full-name", "Meera Iyer");
    await fillInput(page, "#address-mobile", "+91 98765 43210");
    await fillInput(page, "#address-line1", "22, Jasmine Apartments, FC Road");
    await fillInput(page, "#address-city", "Pune");
    await fillInput(page, "#address-state", "Maharashtra");
    await fillInput(page, "#address-pin", "411004");
    await page.$eval("#address-full-name", (input) => input.focus());
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("#address-full-name") === null, {
      timeout: 4000,
    });
    await waitForText(page, "Meera Iyer");
    await waitForText(page, "Mobile 9876543210");
    const newAddressState = await page.evaluate(() => ({
      radioCount: document.querySelectorAll('input[name="delivery-address"]').length,
      checkedValue: document.querySelector('input[name="delivery-address"]:checked')?.value,
      checkedLabel: (document
        .querySelector('input[name="delivery-address"]:checked')
        ?.closest("label")?.innerText || "")
        .replace(/\s+/g, " ")
        .trim(),
    }));
    assert.equal(newAddressState.radioCount, 3);
    assert.ok(newAddressState.checkedValue);
    assert.ok(
      newAddressState.checkedValue !== "address-home" &&
        newAddressState.checkedValue !== "address-office",
    );
    assert.ok(newAddressState.checkedLabel.includes("Meera Iyer"));
    assert.ok(newAddressState.checkedLabel.includes("22, Jasmine Apartments, FC Road, Pune, Maharashtra 411004"));
    assert.match(newAddressState.checkedLabel, /saved address/i);
    assert.match(newAddressState.checkedLabel, /selected/i);
    await waitForPayButton(
      page,
      (info) => info.disabled === true && info.hint === "Select a payment method to continue.",
    );

    // Continue with net banking via the popular HDFC Bank quick pick.
    await selectPaymentMethod(page, "netbanking");
    await waitForText(page, "HDFC Bank");
    await waitForText(page, "All banks");
    await clickButtonByText(page, "HDFC Bank");
    await page.waitForFunction(() =>
      [...document.querySelectorAll("main button")].some(
        (button) =>
          button.textContent.trim() === "HDFC Bank" &&
          button.getAttribute("aria-pressed") === "true",
      ),
    );
    await waitForPayButton(
      page,
      (info) => info.disabled === false && info.text === "Pay ₹5,998",
    );
    await clickVisiblePayButton(page);
    await waitForPayButton(
      page,
      (info) => info.disabled === true && info.text === "Processing…",
      4000,
    );
    await waitForSuccess(page);
    await sleep(400);

    const details = await getSuccessDetails(page);
    assert.equal(details.heading, "Thank you for your order.");
    assert.equal(details.meta["Payment method"], "Net banking \u00B7 HDFC Bank");
    assert.equal(details.meta["Payment status"], "Paid (demo)");
    assert.equal(details.pricing.payable.label, "Amount paid");
    assert.equal(details.pricing.payable.value, "₹5,998");
    assert.ok(details.items[0].text.includes("Tempo Runner"));
    assert.ok(details.items[0].text.includes("UK 9 \u00B7 Qty 2"));
    assert.ok(details.items[0].text.includes("₹5,998"));

    const stored = await getStoredState(page);
    assert.equal(stored.order.value.paymentMethod, "netbanking");
    assert.equal(stored.order.value.paymentMethodLabel, "Net banking \u00B7 HDFC Bank");
    assert.equal(stored.order.value.pricing.payable, 5998);
    assert.equal(stored.order.value.paymentStatus, "paid");
    // Addresses stay in component memory and are never written to storage.
    assert.ok(!stored.order.raw.includes("Meera Iyer"));
    assert.ok(!stored.order.raw.includes("411004"));
    assert.deepEqual(stored.bag.value, { version: 1, items: [], couponCode: null });
    await waitForHeaderBagCount(page, 0);
  }),
);

// ---------------------------------------------------------------------------
// Flow 5 — Coupon entry, eligibility lists, replacement, invalidation & removal
// ---------------------------------------------------------------------------

test("Flow 5 · Coupon eligibility, manual entry, apply, invalidation and removal", (browser) =>
  withSession(browser, { width: 1440, height: 900 }, async ({ page }) => {
    await goto(page, BASE_URL, "/");
    await waitForText(page, "Made to move.");
    await addProductToBag(page, { name: "Drift Low", size: 9 });
    await addProductToBag(page, { name: "Drift Low", size: 9 });
    await waitForHeaderBagCount(page, 2);
    await openBagViaHeader(page);
    await waitForText(page, "Your bag");
    await waitForBagLines(page, [{ name: "Drift Low", size: 9, quantity: 2 }]);
    await waitForBreakdownValue(page, "payable", "₹1,798");

    await clickLinkByText(page, "Apply a coupon");
    await waitForPath(page, "/coupons");
    await waitForText(page, "Coupons & offers");
    assert.equal(
      await page.$eval("h1", (el) => el.textContent.trim()),
      "Coupons & offers",
    );

    const available = await getCouponSectionCodes(page, "available");
    const unavailable = await getCouponSectionCodes(page, "unavailable");
    assert.deepEqual(
      available.map((card) => card.code),
      ["WELCOME100", "STRIDE200"],
    );
    assert.deepEqual(
      unavailable.map((card) => card.code),
      ["MOVE15", "RUN20", "PREMIUM750"],
    );

    const welcome = available.find((card) => card.code === "WELCOME100");
    const stride = available.find((card) => card.code === "STRIDE200");
    assert.ok(welcome.text.includes("₹100 off"));
    assert.ok(welcome.text.includes("Min. order ₹799"));
    assert.ok(welcome.text.includes("Valid till 30 Jun 2027"));
    assert.ok(!/best offer/i.test(welcome.text));
    assert.ok(welcome.buttons.some((button) => button.text === "Apply coupon"));
    assert.ok(stride.text.includes("₹200 off"));
    assert.ok(stride.text.includes("Min. order ₹1,499"));
    assert.ok(stride.text.includes("Valid till 30 Sept 2027"));
    assert.match(stride.text, /best offer/i);
    assert.ok(stride.text.includes("You save ₹200"));
    assert.ok(stride.buttons.some((button) => button.text === "Apply coupon"));

    const unavailableByCode = Object.fromEntries(
      unavailable.map((card) => [card.code, card]),
    );
    assert.ok(unavailableByCode.MOVE15.text.includes("Add ₹201 more to unlock."));
    assert.ok(unavailableByCode.RUN20.text.includes("Add ₹1,201 more to unlock."));
    assert.ok(unavailableByCode.PREMIUM750.text.includes("Add ₹4,201 more to unlock."));
    assert.ok(unavailableByCode.MOVE15.text.includes("Valid till 31 Dec 2027"));
    for (const card of unavailable) {
      assert.ok(!card.buttons.some((button) => button.text === "Apply coupon"));
      assert.ok(card.buttons.some((button) => button.text === "Not eligible" && button.disabled));
    }

    // Empty manual entry.
    await clickButtonByText(page, "Apply code");
    await waitForText(page, "Enter a coupon code.");
    let formAttrs = await page.evaluate(() => {
      const input = document.querySelector("#coupon-code");
      const error = document.querySelector("#coupon-code-error");
      return {
        invalid: input?.getAttribute("aria-invalid"),
        describedBy: input?.getAttribute("aria-describedby"),
        errorRole: error?.getAttribute("role"),
        errorText: error?.textContent?.trim(),
        path: window.location.pathname,
      };
    });
    assert.deepEqual(formAttrs, {
      invalid: "true",
      describedBy: "coupon-code-hint coupon-code-error",
      errorRole: "alert",
      errorText: "Enter a coupon code.",
      path: "/coupons",
    });

    // Unknown code is rejected and uppercased while typing.
    await fillInput(page, "#coupon-code", "savings999");
    assert.equal(await getInputValue(page, "#coupon-code"), "SAVINGS999");
    await page.waitForFunction(
      () => document.querySelector("#coupon-code-error") === null,
      { timeout: 4000 },
    );
    await clickButtonByText(page, "Apply code");
    await waitForText(
      page,
      "That coupon code isn’t recognised. Check the code and try again.",
    );
    assert.equal(await page.evaluate(() => window.location.pathname), "/coupons");

    // Valid manual entry: trimmed, case-insensitive, then redirected to /bag.
    await fillInput(page, "#coupon-code", "  stride200  ");
    assert.equal(await getInputValue(page, "#coupon-code"), "  STRIDE200  ");
    await clickButtonByText(page, "Apply code");
    await waitForPath(page, "/bag");
    await waitForText(page, "Your bag");
    await waitForBagLines(page, [{ name: "Drift Low", size: 9, quantity: 2 }]);
    await waitForBreakdownValue(page, "payable", "₹1,598");
    await expectPricing(
      page,
      {
        totalMrp: "₹2,598",
        productDiscount: `${MINUS} ₹800`,
        couponDiscount: { label: "Coupon discount (STRIDE200)", value: `${MINUS} ₹200` },
        deliveryFee: "Free",
        payable: "₹1,598",
      },
      "bag with STRIDE200",
    );
    const appliedBagText = await mainText(page);
    assert.ok(appliedBagText.includes("Coupon STRIDE200"));
    assert.ok(
      await page.evaluate(() =>
        [...document.querySelectorAll("main button")].some(
          (button) => button.textContent.trim() === "Remove",
        ),
      ),
    );
    let stored = await getStoredState(page);
    assert.equal(stored.bag.value.couponCode, "STRIDE200");

    // The applied coupon card shows on /coupons (reached via header Offers);
    // the bag itself swaps the link for an explicit Remove action.
    await clickLinkByText(page, "Offers", { root: "header" });
    await waitForPath(page, "/coupons");
    await waitForText(page, "Coupons & offers");
    assert.ok(
      (await bodyText(page)).includes("STRIDE200 is applied — you save ₹200."),
    );
    const availableWithApplied = await getCouponSectionCodes(page, "available");
    const appliedCard = availableWithApplied.find((card) => card.code === "STRIDE200");
    assert.ok(appliedCard.text.includes("Applied to your bag — saving ₹200"));
    assert.ok(!appliedCard.buttons.some((button) => button.text === "Apply coupon"));
    assert.match(
      appliedCard.text,
      /best offer/i,
      "best offer highlight should still track the highest eligible saving",
    );

    await fillInput(page, "#coupon-code", "stride200");
    await clickButtonByText(page, "Apply code");
    await waitForText(page, "STRIDE200 is already applied to your bag.");
    assert.equal(await page.evaluate(() => window.location.pathname), "/coupons");

    // A valid replacement coupon takes over.
    await fillInput(page, "#coupon-code", "welcome100");
    await clickButtonByText(page, "Apply code");
    await waitForPath(page, "/bag");
    await waitForText(page, "Your bag");
    await waitForBreakdownValue(page, "payable", "₹1,698");
    await expectPricing(
      page,
      {
        couponDiscount: { label: "Coupon discount (WELCOME100)", value: `${MINUS} ₹100` },
        payable: "₹1,698",
      },
      "bag with WELCOME100",
    );
    stored = await getStoredState(page);
    assert.equal(stored.bag.value.couponCode, "WELCOME100");

    // Apply STRIDE200 from a coupon card.
    await clickLinkByText(page, "Offers", { root: "header" });
    await waitForPath(page, "/coupons");
    await waitForText(page, "Coupons & offers");
    await clickCouponCardButton(page, "STRIDE200", "Apply coupon");
    await waitForPath(page, "/bag");
    await waitForText(page, "Your bag");
    await waitForBreakdownValue(page, "payable", "₹1,598");
    await expectPricing(
      page,
      {
        couponDiscount: { label: "Coupon discount (STRIDE200)", value: `${MINUS} ₹200` },
        payable: "₹1,598",
      },
      "bag with card-applied STRIDE200",
    );

    // Reducing quantity below the minimum auto-removes the coupon with a notice.
    await clickAriaButton(page, "Decrease quantity of Drift Low UK 9");
    await waitForBagLines(page, [{ name: "Drift Low", size: 9, quantity: 1 }]);
    await waitForHeaderBagCount(page, 1);
    await waitForMainStatusText(
      page,
      "STRIDE200 was removed because your bag no longer meets its ₹1,499 minimum.",
    );
    assert.equal(
      await getMainStatusText(page),
      "STRIDE200 was removed because your bag no longer meets its ₹1,499 minimum.",
    );
    await waitForBreakdownValue(page, "payable", "₹948");
    await expectPricing(
      page,
      {
        totalMrp: "₹1,299",
        productDiscount: `${MINUS} ₹400`,
        couponDiscount: { label: "Coupon discount", value: "₹0" },
        deliveryFee: "₹49",
        payable: "₹948",
      },
      "bag after coupon invalidation",
    );
    await waitForText(page, "Add ₹101 more for free delivery.");
    assert.ok((await mainText(page)).includes("Apply a coupon"));
    stored = await getStoredState(page);
    assert.equal(stored.bag.value.couponCode, null);
    assert.equal(stored.bag.value.items.length, 1);
    assert.equal(stored.bag.value.items[0].quantity, 1);

    await clickAriaButton(page, "Dismiss coupon notice");
    await page.waitForFunction(
      () => document.querySelector("main [role='status']") === null,
      { timeout: 4000 },
    );

    // Apply WELCOME100 manually, then remove it explicitly from the bag.
    await clickLinkByText(page, "Apply a coupon");
    await waitForPath(page, "/coupons");
    await waitForText(page, "Coupons & offers");
    await clickCouponCardButton(page, "WELCOME100", "Apply coupon");
    await waitForPath(page, "/bag");
    await waitForText(page, "Your bag");
    await waitForBreakdownValue(page, "payable", "₹848");
    await expectPricing(
      page,
      {
        couponDiscount: { label: "Coupon discount (WELCOME100)", value: `${MINUS} ₹100` },
        deliveryFee: "₹49",
        payable: "₹848",
      },
      "bag with WELCOME100 on low subtotal",
    );
    await clickButtonByText(page, "Remove");
    await waitForBreakdownValue(page, "payable", "₹948");
    await expectPricing(
      page,
      {
        couponDiscount: { label: "Coupon discount", value: "₹0" },
        payable: "₹948",
      },
      "bag after manual coupon removal",
    );
    assert.ok((await mainText(page)).includes("Apply a coupon"));
    stored = await getStoredState(page);
    assert.equal(stored.bag.value.couponCode, null);
    await assertFooterHealthy(page, "bag after coupon removal");
  }),
);

// ---------------------------------------------------------------------------
// Flow 6 — Persistence, refresh, corrupted storage revalidation
// ---------------------------------------------------------------------------

test("Flow 6 · Refresh persistence, payment draft reset and corrupted storage handling", (browser) =>
  withSession(browser, { width: 1440, height: 900 }, async ({ page }) => {
    await goto(page, BASE_URL, "/");
    await waitForText(page, "Made to move.");
    await addProductToBag(page, { name: "Drift Low", size: 9 });
    await addProductToBag(page, { name: "Drift Low", size: 9 });
    await addProductToBag(page, { name: "Everyday Knit", size: 9 });
    await waitForHeaderBagCount(page, 3);
    await openBagViaHeader(page);
    await waitForText(page, "Your bag");
    await waitForBagLines(page, [
      { name: "Drift Low", size: 9, quantity: 2 },
      { name: "Everyday Knit", size: 9, quantity: 1 },
    ]);

    // Subtotal ₹2,597 (+delivery free); MOVE15 is the best eligible offer at ₹300.
    await clickLinkByText(page, "Apply a coupon");
    await waitForPath(page, "/coupons");
    await waitForText(page, "Coupons & offers");
    assert.ok((await bodyText(page)).includes("worth ₹2,597 before discounts"));
    const available = await getCouponSectionCodes(page, "available");
    const unavailable = await getCouponSectionCodes(page, "unavailable");
    assert.deepEqual(
      available.map((card) => card.code),
      ["WELCOME100", "STRIDE200", "MOVE15"],
    );
    assert.deepEqual(
      unavailable.map((card) => card.code),
      ["RUN20", "PREMIUM750"],
    );
    const move15 = available.find((card) => card.code === "MOVE15");
    assert.match(move15.text, /best offer/i);
    assert.ok(move15.text.includes("You save ₹300"));
    assert.ok(unavailable[0].text.includes("Add ₹402 more to unlock."));
    assert.ok(unavailable[1].text.includes("Add ₹3,402 more to unlock."));

    await fillInput(page, "#coupon-code", "move15");
    await clickButtonByText(page, "Apply code");
    await waitForPath(page, "/bag");
    await waitForText(page, "Your bag");
    await waitForBreakdownValue(page, "payable", "₹2,297");
    await expectPricing(
      page,
      {
        totalMrp: "₹3,697",
        productDiscount: `${MINUS} ₹1,100`,
        couponDiscount: { label: "Coupon discount (MOVE15)", value: `${MINUS} ₹300` },
        deliveryFee: "Free",
        payable: "₹2,297",
      },
      "bag before refresh",
    );
    assert.deepEqual((await getStoredState(page)).bag.value, {
      version: 1,
      items: [
        { productId: "vayu-drift-low", variantId: "vayu-drift-low-uk-9", quantity: 2 },
        { productId: "stride-everyday-knit", variantId: "stride-everyday-knit-uk-9", quantity: 1 },
      ],
      couponCode: "MOVE15",
    });

    // Refresh the bag: state is restored after hydration without mismatch.
    await page.reload({ waitUntil: "networkidle0" });
    await waitForApp(page);
    await waitForText(page, "Your bag");
    await waitForBagLines(page, [
      { name: "Drift Low", size: 9, quantity: 2 },
      { name: "Everyday Knit", size: 9, quantity: 1 },
    ]);
    await waitForHeaderBagCount(page, 3);
    await expectPricing(
      page,
      {
        totalMrp: "₹3,697",
        productDiscount: `${MINUS} ₹1,100`,
        couponDiscount: { label: "Coupon discount (MOVE15)", value: `${MINUS} ₹300` },
        deliveryFee: "Free",
        payable: "₹2,297",
      },
      "bag after refresh",
    );

    await clickLinkByText(page, "Proceed to checkout");
    await waitForPath(page, "/checkout");
    await waitForText(page, "Checkout");
    let checkoutText = await mainText(page);
    assert.ok(checkoutText.includes("Drift Low \u00B7 UK 9 \u00D7 2"));
    assert.ok(checkoutText.includes("Everyday Knit \u00B7 UK 9 \u00D7 1"));
    await expectPricing(
      page,
      {
        couponDiscount: { label: "Coupon discount (MOVE15)", value: `${MINUS} ₹300` },
        payable: "₹2,297",
      },
      "checkout before refresh",
    );

    // Payment choice is transient: it resets on refresh, unlike the bag/coupon.
    await selectPaymentMethod(page, "upi");
    await clickButtonByText(page, "Google Pay");
    await waitForPayButton(
      page,
      (info) => info.disabled === false && info.text === "Pay ₹2,297",
    );
    await page.reload({ waitUntil: "networkidle0" });
    await waitForApp(page);
    await waitForText(page, "Checkout");
    assert.equal(await page.$eval("h1", (el) => el.textContent.trim()), "Checkout");
    let pay = await getVisiblePayButtonInfo(page);
    assert.equal(pay.disabled, true);
    assert.equal(pay.hint, "Select a payment method to continue.");
    const paymentState = await page.evaluate(() => ({
      checkedMethods: document.querySelectorAll('input[name="payment-method"]:checked').length,
      selectedAddress: document.querySelector('input[name="delivery-address"]:checked')?.value,
    }));
    assert.deepEqual(paymentState, {
      checkedMethods: 0,
      selectedAddress: "address-home",
    });
    checkoutText = await mainText(page);
    assert.ok(checkoutText.includes("Drift Low \u00B7 UK 9 \u00D7 2"));
    assert.ok(checkoutText.includes("Everyday Knit \u00B7 UK 9 \u00D7 1"));
    await expectPricing(
      page,
      {
        couponDiscount: { label: "Coupon discount (MOVE15)", value: `${MINUS} ₹300` },
        payable: "₹2,297",
      },
      "checkout after refresh",
    );

    // Complete with a typed UPI ID.
    await selectPaymentMethod(page, "upi");
    await fillInput(page, "#upi-id", "demo@upi");
    await waitForPayButton(
      page,
      (info) => info.disabled === false && info.text === "Pay ₹2,297",
    );
    await clickVisiblePayButton(page);
    await waitForPayButton(
      page,
      (info) => info.disabled === true && info.text === "Processing…",
      4000,
    );
    await waitForSuccess(page);
    await sleep(500);
    const details = await getSuccessDetails(page);
    assert.equal(details.meta["Payment method"], "UPI \u00B7 demo@upi");
    assert.equal(details.meta["Payment status"], "Paid (demo)");
    assert.equal(details.pricing.couponDiscount.label, "Coupon discount (MOVE15)");
    assert.equal(details.pricing.couponDiscount.value, `${MINUS} ₹300`);
    assert.equal(details.pricing.payable.value, "₹2,297");
    assert.equal(details.items.length, 2);
    assert.equal(details.storedOrder.couponCode, "MOVE15");
    assert.equal(details.storedOrder.paymentStatus, "paid");
    assert.equal(details.storedOrder.amountDueOnDelivery, 0);
    assert.deepEqual(details.storedBag, { version: 1, items: [], couponCode: null });

    // Refresh the success route: the immutable snapshot is restored.
    await page.reload({ waitUntil: "networkidle0" });
    await waitForApp(page);
    await waitForText(page, "Thank you for your order.");
    const reloaded = await getSuccessDetails(page);
    assert.deepEqual(reloaded.meta, details.meta);
    assert.deepEqual(reloaded.pricing, details.pricing);
    assert.deepEqual(reloaded.items, details.items);
    assert.equal(reloaded.storedOrder.orderId, details.meta["Order ID"]);
    assert.equal(reloaded.storedOrder.createdAt, details.storedOrder.createdAt);
    await waitForHeaderBagCount(page, 0);

    // Corrupted persisted order/item data is ignored or cleaned, never trusted.
    await page.evaluate(() => {
      localStorage.setItem("stride.order.v1", '{"orderId":"BROKEN"}');
      localStorage.setItem(
        "stride.bag.v1",
        JSON.stringify({
          version: 1,
          items: [
            { productId: "vayu-drift-low", variantId: "vayu-drift-low-uk-9", quantity: 99 },
            { productId: "ghost-product", variantId: "ghost-variant", quantity: 1 },
            { productId: "vayu-drift-low", variantId: "vayu-drift-low-uk-6", quantity: 1 },
          ],
          couponCode: "GHOST",
        }),
      );
    });
    await goto(page, BASE_URL, "/success");
    await waitForText(page, "No recent order");
    assert.ok(!(await bodyText(page)).includes("BROKEN"));
    assert.equal((await getStoredState(page)).order.raw, null);
    await goto(page, BASE_URL, "/bag");
    await waitForText(page, "Your bag is empty");
    const cleanedBag = await getStoredState(page);
    assert.deepEqual(cleanedBag.bag.value, {
      version: 1,
      items: [],
      couponCode: null,
    });

    // Corrupted JSON falls back safely as well.
    await page.evaluate(() => {
      localStorage.setItem("stride.order.v1", "{not-json");
      localStorage.setItem("stride.bag.v1", "{not-json");
    });
    await goto(page, BASE_URL, "/bag");
    await waitForText(page, "Your bag is empty");
    assert.deepEqual((await getStoredState(page)).bag.value, {
      version: 1,
      items: [],
      couponCode: null,
    });

    // A structurally valid bag with a now-ineligible coupon cleans the coupon
    // on hydration and explains why.
    await page.evaluate(() => {
      localStorage.setItem(
        "stride.bag.v1",
        JSON.stringify({
          version: 1,
          items: [
            { productId: "vayu-drift-low", variantId: "vayu-drift-low-uk-9", quantity: 1 },
          ],
          couponCode: "STRIDE200",
        }),
      );
    });
    await goto(page, BASE_URL, "/bag");
    await waitForText(page, "Your bag");
    await waitForBagLines(page, [{ name: "Drift Low", size: 9, quantity: 1 }]);
    await waitForMainStatusText(
      page,
      "STRIDE200 was removed because your bag no longer meets its ₹1,499 minimum.",
    );
    await expectPricing(
      page,
      {
        couponDiscount: { label: "Coupon discount", value: "₹0" },
        deliveryFee: "₹49",
        payable: "₹948",
      },
      "hydrated bag with invalid coupon",
    );
    const revalidated = await getStoredState(page);
    assert.deepEqual(revalidated.bag.value, {
      version: 1,
      items: [
        { productId: "vayu-drift-low", variantId: "vayu-drift-low-uk-9", quantity: 1 },
      ],
      couponCode: null,
    });
  }),
);

// ---------------------------------------------------------------------------
// Flow 7 — Simulated failure preserves bag, retry succeeds
// ---------------------------------------------------------------------------

test("Flow 7 · fail@upi simulated failure preserves the bag and retry succeeds", (browser) =>
  withSession(browser, { width: 1440, height: 900 }, async ({ page }) => {
    await goto(page, BASE_URL, "/");
    await waitForText(page, "Made to move.");
    await addProductToBag(page, { name: "Everyday Knit", size: 9 });
    await waitForHeaderBagCount(page, 1);

    await openBagViaHeader(page);
    await waitForText(page, "Your bag");
    await waitForBagLines(page, [{ name: "Everyday Knit", size: 9, quantity: 1 }]);
    await expectPricing(
      page,
      {
        totalMrp: "₹1,099",
        productDiscount: `${MINUS} ₹300`,
        couponDiscount: "₹0",
        deliveryFee: "₹49",
        payable: "₹848",
      },
      "bag for failure flow",
    );

    await clickLinkByText(page, "Proceed to checkout");
    await waitForPath(page, "/checkout");
    await waitForText(page, "Checkout");

    await selectPaymentMethod(page, "upi");
    await fillInput(page, "#upi-id", "fail@upi");
    await waitForPayButton(
      page,
      (info) => info.disabled === false && info.text === "Pay ₹848",
    );
    await clickVisiblePayButton(page);
    await waitForPayButton(
      page,
      (info) =>
        info.disabled === true &&
        info.text === "Processing…" &&
        info.ariaBusy === "true",
      4000,
    );

    const expectedFailure =
      "Payment failed (simulated). You have not been charged and your bag is unchanged — try again or choose another method.";
    await waitForText(page, expectedFailure);
    assert.deepEqual(await visibleAlertTexts(page), [expectedFailure]);
    assert.equal(await page.evaluate(() => window.location.pathname), "/checkout");

    // No order was created, bag and badge are untouched, retry is possible.
    let stored = await getStoredState(page);
    assert.equal(stored.order.raw, null, "failed payment must not persist an order");
    assert.equal(stored.bag.value.items.length, 1);
    assert.equal(stored.bag.value.items[0].quantity, 1);
    await waitForHeaderBagCount(page, 1);
    await waitForPayButton(
      page,
      (info) =>
        info.disabled === false &&
        info.text === "Pay ₹848" &&
        info.ariaBusy !== "true",
    );
    assert.equal(await getInputValue(page, "#upi-id"), "fail@upi");
    assert.equal(
      await page.$eval('input[name="payment-method"][value="upi"]', (input) => input.checked),
      true,
    );

    // Choosing a UPI app clears the failed state and lets the user retry.
    await clickButtonByText(page, "PhonePe");
    await page.waitForFunction(
      () => document.querySelectorAll('[role="alert"]').length === 0,
      { timeout: 4000 },
    );
    assert.equal(await getInputValue(page, "#upi-id"), "");
    await waitForPayButton(
      page,
      (info) => info.disabled === false && info.text === "Pay ₹848",
    );

    await clickVisiblePayButton(page);
    await waitForPayButton(
      page,
      (info) => info.disabled === true && info.text === "Processing…",
      4000,
    );
    await waitForSuccess(page);
    await sleep(400);

    const details = await getSuccessDetails(page);
    assert.equal(details.heading, "Thank you for your order.");
    assert.equal(details.meta["Payment method"], "UPI \u00B7 PhonePe");
    assert.equal(details.meta["Payment status"], "Paid (demo)");
    assert.equal(details.pricing.totalMrp.value, "₹1,099");
    assert.equal(details.pricing.productDiscount.value, `${MINUS} ₹300`);
    assert.equal(details.pricing.deliveryFee.value, "₹49");
    assert.equal(details.pricing.payable.label, "Amount paid");
    assert.equal(details.pricing.payable.value, "₹848");
    assert.ok(details.items[0].text.includes("Everyday Knit"));
    assert.ok(details.items[0].text.includes("UK 9 \u00B7 Qty 1"));
    assert.ok(details.items[0].text.includes("₹799"));

    stored = await getStoredState(page);
    assert.ok(stored.order.value && !Array.isArray(stored.order.value));
    assert.equal(stored.order.value.orderId, details.meta["Order ID"]);
    assert.equal(stored.order.value.paymentMethodLabel, "UPI \u00B7 PhonePe");
    assert.equal(stored.order.value.pricing.payable, 848);
    assert.deepEqual(stored.bag.value, { version: 1, items: [], couponCode: null });
    await waitForHeaderBagCount(page, 0);
  }),
);

// ---------------------------------------------------------------------------
// Flow 8 — Empty checkout, direct success and browser-back guards
// ---------------------------------------------------------------------------

test("Flow 8 · Empty checkout/success fallbacks and back-navigation guards", (browser) =>
  withSession(browser, { width: 1440, height: 900 }, async ({ page }) => {
    await goto(page, BASE_URL, "/checkout");
    await waitForText(page, "Your bag is empty");
    assert.equal(
      await page.$eval("h1", (el) => el.textContent.trim()),
      "Your bag is empty",
    );
    assert.equal((await getVisiblePayButtonInfo(page)).count, 0);
    const emptyCheckoutText = await mainText(page);
    assert.ok(emptyCheckoutText.includes("Add a pair to your bag before checking out."));
    assert.ok(emptyCheckoutText.includes("it has been cleared so it cannot be paid for twice"));
    assert.equal(
      await page.$eval('main a[href="/#catalogue"]', (el) => el.textContent.trim()),
      "Continue shopping",
    );
    await assertFooterHealthy(page, "empty checkout");

    await goto(page, BASE_URL, "/success");
    await waitForText(page, "No recent order");
    assert.equal(
      await page.$eval("h1", (el) => el.textContent.trim()),
      "No recent order",
    );
    assert.ok(!/STR-[0-9A-Z]+-[0-9A-Z]{5}/.test(await bodyText(page)));
    assert.equal(
      await page.$eval('main a[href="/#catalogue"]', (el) => el.textContent.trim()),
      "Continue shopping",
    );
    await assertFooterHealthy(page, "empty success");

    await goto(page, BASE_URL, "/bag");
    await waitForText(page, "Your bag is empty");
    assert.equal(
      await page.$eval("h1", (el) => el.textContent.trim()),
      "Your bag is empty",
    );
    assert.equal(
      await page.$eval('main a[href="/#catalogue"]', (el) => el.textContent.trim()),
      "Continue shopping",
    );
    await assertFooterHealthy(page, "empty bag");

    // Complete a real order to test history back after leaving confirmation.
    await goto(page, BASE_URL, "/");
    await waitForText(page, "Made to move.");
    await addProductToBag(page, { name: "Drift Low", size: 9 });
    await openBagViaHeader(page);
    await waitForText(page, "Your bag");
    await clickLinkByText(page, "Proceed to checkout");
    await waitForPath(page, "/checkout");
    await waitForText(page, "Checkout");
    await selectPaymentMethod(page, "upi");
    await clickButtonByText(page, "Paytm");
    await waitForPayButton(
      page,
      (info) => info.disabled === false && info.text === "Pay ₹948",
    );
    await clickVisiblePayButton(page);
    await waitForSuccess(page);
    const details = await getSuccessDetails(page);
    const orderId = details.meta["Order ID"];
    assert.equal(details.meta["Payment method"], "UPI \u00B7 Paytm");

    await clickButtonByText(page, "Continue shopping");
    await waitForPath(page, "/");
    await waitForText(page, "Made to move.");
    const cleared = await getStoredState(page);
    assert.equal(cleared.order.raw, null);
    assert.deepEqual(cleared.bag.value, { version: 1, items: [], couponCode: null });

    // Back → /success fallback (not the completed order).
    await page.goBack();
    await waitForPath(page, "/success");
    await waitForText(page, "No recent order");
    assert.equal(await page.evaluate(() => window.location.pathname), "/success");
    assert.ok(!(await bodyText(page)).includes(orderId));
    assert.equal((await getStoredState(page)).order.raw, null);

    // Back again → /checkout must be empty and unpayable.
    await page.goBack();
    await waitForPath(page, "/checkout");
    await waitForText(page, "Your bag is empty");
    assert.equal(
      await page.$eval("h1", (el) => el.textContent.trim()),
      "Your bag is empty",
    );
    assert.equal((await getVisiblePayButtonInfo(page)).count, 0);
    await assertFooterHealthy(page, "back to checkout guard");
  }),
);

// ---------------------------------------------------------------------------
// Flow 9 — Rapid repeated pay clicks create exactly one order
// ---------------------------------------------------------------------------

test("Flow 9 · Repeated rapid pay clicks create exactly one order", (browser) =>
  withSession(browser, { width: 1440, height: 900 }, async ({ page }) => {
    await goto(page, BASE_URL, "/");
    await waitForText(page, "Made to move.");
    await addProductToBag(page, { name: "Arc Low", size: 9 });
    await openBagViaHeader(page);
    await waitForText(page, "Your bag");
    await waitForBagLines(page, [{ name: "Arc Low", size: 9, quantity: 1 }]);
    await expectPricing(page, { deliveryFee: "Free", payable: "₹2,499" }, "Arc Low bag");

    await clickLinkByText(page, "Proceed to checkout");
    await waitForPath(page, "/checkout");
    await waitForText(page, "Checkout");
    await selectPaymentMethod(page, "upi");
    await clickButtonByText(page, "Google Pay");
    await waitForPayButton(
      page,
      (info) => info.disabled === false && info.text === "Pay ₹2,499",
    );

    // Three synchronous clicks in the same task: the ref lock must swallow 2 & 3.
    const fired = await page.evaluate(() => {
      const button = [...document.querySelectorAll("[data-pay-variant]")].find(
        (candidate) => candidate.getClientRects().length > 0,
      );
      if (!button || button.disabled) return false;
      button.click();
      button.click();
      button.click();
      return true;
    });
    assert.equal(fired, true);
    await waitForPayButton(
      page,
      (info) =>
        info.disabled === true &&
        info.text === "Processing…" &&
        info.ariaBusy === "true",
      4000,
    );

    // No order exists yet while the simulated timer runs.
    assert.equal((await getStoredState(page)).order.raw, null);
    assert.equal(await page.evaluate(() => window.location.pathname), "/checkout");

    // Additional clicks during processing must be ignored (button is disabled).
    await page.evaluate(() => {
      const button = [...document.querySelectorAll("[data-pay-variant]")].find(
        (candidate) => candidate.getClientRects().length > 0,
      );
      button?.click();
      button?.click();
    });
    await waitForSuccess(page);
    await sleep(600);

    const details = await getSuccessDetails(page);
    assert.equal(details.heading, "Thank you for your order.");
    assert.match(details.meta["Order ID"], /^STR-[0-9A-Z]+-[0-9A-Z]{5}$/);
    assert.equal(details.meta["Payment method"], "UPI \u00B7 Google Pay");
    assert.equal(details.pricing.payable.value, "₹2,499");
    assert.equal(details.items.length, 1);
    assert.ok(details.items[0].text.includes("Arc Low"));
    assert.ok(details.items[0].text.includes("UK 9 \u00B7 Qty 1"));

    const stored = await getStoredState(page);
    assert.ok(stored.order.raw && stored.order.raw.trim().startsWith("{"));
    assert.ok(!Array.isArray(stored.order.value));
    assert.equal(stored.order.value.orderId, details.meta["Order ID"]);
    assert.equal(stored.order.value.pricing.payable, 2499);
    assert.deepEqual(stored.bag.value, { version: 1, items: [], couponCode: null });
    const keys = await page.evaluate(() => Object.keys(localStorage).sort());
    assert.deepEqual(keys, ["stride.bag.v1", "stride.order.v1"]);

    // Nothing changes after the timer window and checkout cannot be paid again.
    const rawBefore = stored.order.raw;
    await sleep(1600);
    assert.equal((await getStoredState(page)).order.raw, rawBefore);
    await goto(page, BASE_URL, "/checkout");
    await waitForText(page, "Your bag is empty");
    assert.equal((await getVisiblePayButtonInfo(page)).count, 0);
  }),
);

// ---------------------------------------------------------------------------
// Flow 10 — Keyboard, dialog focus management, live regions and reduced motion
// ---------------------------------------------------------------------------

test("Flow 10 · Keyboard operation, dialog focus trap and reduced-motion support", (browser) =>
  withSession(browser, { width: 1440, height: 900 }, async ({ page }) => {
    await goto(page, BASE_URL, "/");
    await waitForText(page, "Made to move.");

    // Landmarks & image alternatives.
    const semantics = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      viewport: document.querySelector('meta[name="viewport"]')?.getAttribute("content"),
      h1: [...document.querySelectorAll("h1")].map((el) => el.textContent.trim()),
      navLabel: document.querySelector("nav")?.getAttribute("aria-label"),
      bagLinkLabel: document.querySelector('header a[href="/bag"]')?.getAttribute("aria-label"),
      demoImagesWithoutAlt: [...document.querySelectorAll("article img")].filter(
        (img) => !(img.getAttribute("alt") || "").trim(),
      ).length,
      productCards: document.querySelectorAll("article").length,
      liveRegion: (() => {
        const region = document.querySelector(
          'div[role="status"][aria-live="polite"][aria-atomic="true"]',
        );
        return region
          ? {
              role: region.getAttribute("role"),
              live: region.getAttribute("aria-live"),
              atomic: region.getAttribute("aria-atomic"),
              text: (region.innerText || "").trim(),
            }
          : null;
      })(),
    }));
    assert.equal(semantics.lang, "en");
    assert.ok(semantics.viewport.includes("width=device-width"));
    assert.deepEqual(semantics.h1, ["Made to move."]);
    assert.equal(semantics.navLabel, "Primary");
    assert.equal(semantics.bagLinkLabel, "Shopping bag, 0 items");
    assert.equal(semantics.demoImagesWithoutAlt, 0);
    assert.equal(semantics.productCards, 12);
    assert.deepEqual(semantics.liveRegion, {
      role: "status",
      live: "polite",
      atomic: "true",
      text: "",
    });

    // Tab to the first product's "Select size" button using real key presses.
    let reached = null;
    for (let index = 0; index < 40; index += 1) {
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => {
        const element = document.activeElement;
        if (!(element instanceof HTMLElement)) return null;
        const style = getComputedStyle(element);
        return {
          text: (element.innerText || "").trim(),
          ariaLabel: element.getAttribute("aria-label"),
          focusVisible: element.matches(":focus-visible"),
          outlineStyle: style.outlineStyle,
          outlineWidth: style.outlineWidth,
          isFirstCardTrigger:
            element.getAttribute("aria-haspopup") === "dialog" &&
            element.closest("article") === document.querySelector("article"),
        };
      });
      if (focused?.isFirstCardTrigger) {
        reached = focused;
        break;
      }
    }
    assert.ok(reached, "Tab did not reach the first product's Select size button");
    assert.equal(reached.text, "Select size");
    assert.equal(reached.ariaLabel, "Select size for Vayu Drift Low");
    assert.equal(reached.focusVisible, true, "keyboard focus should match :focus-visible");
    assert.notEqual(reached.outlineStyle, "none");
    assert.ok(parseFloat(reached.outlineWidth) >= 2, `outline width ${reached.outlineWidth}`);

    // Enter opens the native modal dialog and moves focus inside it.
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("dialog[open]") !== null, {
      timeout: 4000,
    });
    const dialogState = await page.evaluate(() => {
      const dialog = document.querySelector("dialog[open]");
      if (!dialog) return null;
      const active = document.activeElement;
      const labelledBy = dialog.getAttribute("aria-labelledby");
      return {
        open: dialog.open,
        focusInside: dialog.contains(active),
        activeLabel: active?.getAttribute("aria-label") ?? null,
        activeTag: active?.tagName ?? null,
        title: labelledBy ? document.getElementById(labelledBy)?.textContent?.trim() : null,
        bodyOverflow: document.body.style.overflow,
      };
    });
    assert.ok(dialogState.open);
    assert.equal(dialogState.focusInside, true);
    assert.equal(dialogState.title, "Drift Low");
    assert.equal(dialogState.bodyOverflow, "hidden");

    // Native dialog focus trap: 18 Tabs never escape the dialog.
    for (let index = 0; index < 18; index += 1) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(() => {
        const dialog = document.querySelector("dialog[open]");
        return dialog !== null && dialog.contains(document.activeElement);
      });
      assert.equal(inside, true, `focus escaped the dialog on Tab ${index + 1}`);
    }

    // Escape closes and restores focus to the trigger plus scroll state.
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector("dialog[open]") === null, {
      timeout: 4000,
    });
    // The scroll-lock effect cleanup runs after React commits the closed state.
    await page.waitForFunction(
      () => document.body.style.overflow !== "hidden",
      { timeout: 4000 },
    );
    const afterEscape = await page.evaluate(() => ({
      activeLabel: document.activeElement?.getAttribute("aria-label"),
      activeText: (document.activeElement?.innerText || "").trim(),
      bodyOverflow: document.body.style.overflow,
    }));
    assert.equal(afterEscape.activeLabel, "Select size for Vayu Drift Low");
    assert.equal(afterEscape.activeText, "Select size");
    assert.notEqual(afterEscape.bodyOverflow, "hidden");

    // Reopen with the keyboard; verify disabled sizes, aria-pressed and add.
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("dialog[open]") !== null, {
      timeout: 4000,
    });
    const variantInfo = await page.evaluate(() => {
      const dialog = document.querySelector("dialog[open]");
      const buttons = [...dialog.querySelectorAll("button")];
      const byText = (text) =>
        buttons.find((button) => button.textContent.replace(/\s+/g, " ").trim() === text);
      const add = buttons.find((button) => button.textContent.includes("Add to bag"));
      return {
        uk6: byText("UK 6 (unavailable)")?.disabled ?? null,
        uk10: byText("UK 10 (unavailable)")?.disabled ?? null,
        uk9Pressed: dialog
          .querySelector('button[data-variant-id="vayu-drift-low-uk-9"]')
          ?.getAttribute("aria-pressed"),
        uk9Disabled: dialog.querySelector(
          'button[data-variant-id="vayu-drift-low-uk-9"]',
        )?.disabled,
        addDisabled: add?.disabled ?? null,
        legend: dialog.querySelector("fieldset legend")?.textContent?.trim(),
      };
    });
    assert.deepEqual(variantInfo, {
      uk6: true,
      uk10: true,
      uk9Pressed: "false",
      uk9Disabled: false,
      addDisabled: true,
      legend: "Select UK size",
    });

    await page.evaluate(() =>
      document
        .querySelector('dialog[open] button[data-variant-id="vayu-drift-low-uk-9"]')
        .focus(),
    );
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () =>
        document
          .querySelector('dialog[open] button[data-variant-id="vayu-drift-low-uk-9"]')
          ?.getAttribute("aria-pressed") === "true",
      { timeout: 4000 },
    );
    const addReady = await page.evaluate(() => {
      const add = [...document.querySelectorAll("dialog[open] button")].find((button) =>
        button.textContent.includes("Add to bag"),
      );
      return add ? { disabled: add.disabled, text: add.textContent.replace(/\s+/g, " ").trim() } : null;
    });
    assert.deepEqual(addReady, { disabled: false, text: "Add to bag \u00B7 ₹899" });

    await page.evaluate(() => {
      const add = [...document.querySelectorAll("dialog[open] button")].find((button) =>
        button.textContent.includes("Add to bag"),
      );
      add.focus();
    });
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("dialog[open]") === null, {
      timeout: 4000,
    });
    await waitForText(page, "Added Vayu Drift Low \u00B7 UK 9 to your bag.");
    await waitForHeaderBagCount(page, 1);
    assert.equal(await getHeaderBagLabel(page), "Shopping bag, 1 item");
    assert.ok((await getFeedbackText(page)).includes("View bag"));

    // Dismiss the live announcement with the keyboard.
    await page.evaluate(() =>
      document.querySelector('button[aria-label="Dismiss notification"]').focus(),
    );
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      (selector) => !(document.querySelector(selector)?.innerText || "").includes("View bag"),
      { timeout: 4000 },
      FEEDBACK_SELECTOR,
    );

    // Coupons form: labelled input, error semantics and Enter submission.
    await goto(page, BASE_URL, "/coupons");
    await waitForText(page, "Coupons & offers");
    const couponA11y = await page.evaluate(() => {
      const input = document.querySelector("#coupon-code");
      return {
        label: document.querySelector('label[for="coupon-code"]')?.textContent?.trim(),
        describedBy: input?.getAttribute("aria-describedby"),
        hint: document.querySelector("#coupon-code-hint")?.textContent?.trim(),
      };
    });
    assert.deepEqual(couponA11y, {
      label: "Have a coupon code?",
      describedBy: "coupon-code-hint",
      hint: "Codes are not case-sensitive. Only one coupon can be applied at a time.",
    });
    await page.focus("#coupon-code");
    await page.keyboard.type("bad-code", { delay: 8 });
    assert.equal(await getInputValue(page, "#coupon-code"), "BAD-CODE");
    await page.keyboard.press("Enter");
    await waitForText(
      page,
      "That coupon code isn’t recognised. Check the code and try again.",
    );
    const couponError = await page.evaluate(() => {
      const input = document.querySelector("#coupon-code");
      const error = document.querySelector("#coupon-code-error");
      return {
        invalid: input?.getAttribute("aria-invalid"),
        describedBy: input?.getAttribute("aria-describedby"),
        role: error?.getAttribute("role"),
        path: window.location.pathname,
      };
    });
    assert.deepEqual(couponError, {
      invalid: "true",
      describedBy: "coupon-code-hint coupon-code-error",
      role: "alert",
      path: "/coupons",
    });

    // Reduced motion disables the success check animation; default keeps it.
    await page.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
    await goto(page, BASE_URL, "/checkout");
    await waitForText(page, "Checkout");
    await selectPaymentMethod(page, "cod");
    await waitForPayButton(
      page,
      (info) => info.disabled === false && info.text === "Place order · ₹948",
    );
    await clickVisiblePayButton(page);
    await waitForSuccess(page);
    await waitForText(page, "Your order is placed.");
    const reduced = await page.evaluate(() => {
      const check = document.querySelector(".animate-check-in");
      const style = check ? getComputedStyle(check) : null;
      return {
        animationName: style?.animationName ?? null,
        opacity: style?.opacity ?? null,
        heading: document.querySelector("h1")?.textContent?.trim(),
      };
    });
    assert.deepEqual(reduced, {
      animationName: "none",
      opacity: "1",
      heading: "Your order is placed.",
    });

    await page.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "no-preference" },
    ]);
    await page.reload({ waitUntil: "networkidle0" });
    await waitForApp(page);
    await waitForText(page, "Your order is placed.");
    const motion = await page.evaluate(() => {
      const check = document.querySelector(".animate-check-in");
      const style = check ? getComputedStyle(check) : null;
      return {
        animationName: style?.animationName ?? null,
        animationDuration: style?.animationDuration ?? null,
      };
    });
    assert.equal(motion.animationName, "stride-check-in");
    assert.equal(motion.animationDuration, "0.42s");
  }),
);

// ---------------------------------------------------------------------------
// Responsive layout matrix (360 / 390 / 768 / 1024 / 1440)
// ---------------------------------------------------------------------------

function responsiveCase(browser, width, height) {
  return withSession(
    browser,
    { width, height, isMobile: width < 768 },
    async ({ page }) => {
      const tag = `${width}×${height}`;

      // Catalogue
      await goto(page, BASE_URL, "/");
      await waitForText(page, "Made to move.");
      await expectNoOverflow(page, `${tag} catalogue`);
      await assertFooterHealthy(page, `${tag} catalogue`);
      const bagRect = await page.$eval('header a[href="/bag"]', (element) => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, height: rect.height, left: rect.left, right: rect.right };
      });
      assert.ok(
        bagRect.width >= 44 && bagRect.height >= 44,
        `${tag}: bag link target ${bagRect.width}×${bagRect.height} < 44px`,
      );
      assert.ok(bagRect.left >= 0 && bagRect.right <= width + 0.5);
      await scrollToBottom(page);
      await expectNoOverflow(page, `${tag} catalogue bottom`);
      await assertControlsClearOfFooter(page, `${tag} catalogue`);
      await page.evaluate(() => window.scrollTo(0, 0));

      await addProductToBag(page, { name: "Drift Low", size: 9 });
      await addProductToBag(page, { name: "Everyday Knit", size: 9 });
      await waitForHeaderBagCount(page, 2);

      // Bag
      await openBagViaHeader(page);
      await waitForText(page, "Your bag");
      await waitForBagLines(page, [
        { name: "Drift Low", size: 9, quantity: 1 },
        { name: "Everyday Knit", size: 9, quantity: 1 },
      ]);
      await expectNoOverflow(page, `${tag} bag`);
      await assertFooterHealthy(page, `${tag} bag`);
      await expectPricing(
        page,
        { deliveryFee: "Free", payable: "₹1,698" },
        `${tag} bag`,
      );
      const bagLayout = await page.evaluate(() => {
        const aside = document.querySelector('aside[aria-labelledby="bag-summary-heading"]');
        const items = document.querySelector('section[aria-labelledby="bag-items-heading"]');
        return {
          position: getComputedStyle(aside).position,
          asideTop: aside.getBoundingClientRect().top,
          asideLeft: aside.getBoundingClientRect().left,
          itemsTop: items.getBoundingClientRect().top,
          itemsLeft: items.getBoundingClientRect().left,
        };
      });
      if (width >= 1024) {
        assert.equal(bagLayout.position, "sticky", `${tag}: bag summary should be sticky`);
        assert.ok(bagLayout.asideLeft > bagLayout.itemsLeft, `${tag}: bag summary should sit beside items`);
        assert.ok(Math.abs(bagLayout.asideTop - bagLayout.itemsTop) <= 2, `${tag}: summary should start aligned with items`);
      } else {
        assert.equal(bagLayout.position, "static", `${tag}: bag summary should stack`);
        assert.ok(bagLayout.asideTop > bagLayout.itemsTop, `${tag}: bag summary should appear below items`);
      }
      await scrollToBottom(page);
      await assertControlsClearOfFooter(page, `${tag} bag`);
      await page.evaluate(() => window.scrollTo(0, 0));

      // Coupons
      await clickLinkByText(page, "Apply a coupon");
      await waitForPath(page, "/coupons");
      await waitForText(page, "Coupons & offers");
      await expectNoOverflow(page, `${tag} coupons`);
      await assertFooterHealthy(page, `${tag} coupons`);
      const available = await getCouponSectionCodes(page, "available");
      const unavailable = await getCouponSectionCodes(page, "unavailable");
      assert.equal(available.length, 2);
      assert.equal(unavailable.length, 3);
      await scrollToBottom(page);
      await assertControlsClearOfFooter(page, `${tag} coupons`);
      await page.evaluate(() => window.scrollTo(0, 0));

      await clickLinkByText(page, "Back to bag");
      await waitForPath(page, "/bag");
      await waitForText(page, "Your bag");
      await clickLinkByText(page, "Proceed to checkout");
      await waitForPath(page, "/checkout");
      await waitForText(page, "Checkout");
      await expectNoOverflow(page, `${tag} checkout`);
      await assertFooterHealthy(page, `${tag} checkout`);

      // Order summary visibility & pay placement.
      const payInfo = await getVisiblePayButtonInfo(page);
      assert.equal(payInfo.count, 1, `${tag}: exactly one pay action should be visible`);
      const asidePosition = await page.$eval(
        'aside[aria-labelledby="checkout-summary-heading"]',
        (element) => getComputedStyle(element).position,
      );
      if (width >= 1024) {
        assert.equal(payInfo.variant, "desktop", `${tag}: desktop pay button`);
        assert.equal(asidePosition, "sticky", `${tag}: checkout summary should be sticky`);
        assert.equal(
          await page.$eval("[data-mobile-paybar]", (el) => el.getClientRects().length),
          0,
          `${tag}: mobile bar should be hidden on desktop`,
        );
        assert.equal(
          await page.$eval('[data-pay-variant="desktop"]', (el) => el.getClientRects().length > 0),
          true,
        );
        assert.ok(payInfo.rect.width > 100 && payInfo.rect.height >= 44);
        assert.ok(payInfo.rect.right <= width + 0.5 && payInfo.rect.left >= 0);
      } else {
        assert.equal(payInfo.variant, "mobile", `${tag}: mobile pay button`);
        assert.equal(asidePosition, "static", `${tag}: checkout summary stacks`);
        assert.equal(
          await page.$eval('[data-pay-variant="desktop"]', (el) => el.getClientRects().length),
          0,
          `${tag}: desktop pay button hidden`,
        );
        const barLayout = await page.evaluate(() => {
          const bar = document.querySelector("[data-mobile-paybar]");
          const barRect = bar.getBoundingClientRect();
          const footerRect = document.querySelector("footer").getBoundingClientRect();
          return {
            top: barRect.top,
            bottom: barRect.bottom,
            left: barRect.left,
            right: barRect.right,
            height: barRect.height,
            footerTop: footerRect.top,
            footerBottom: footerRect.bottom,
            innerWidth: window.innerWidth,
            position: getComputedStyle(bar).position,
          };
        });
        assert.equal(barLayout.position, "fixed");
        assert.ok(
          Math.abs(barLayout.bottom - barLayout.footerTop) <= 1.5,
          `${tag}: mobile pay bar bottom ${barLayout.bottom} should sit on footer top ${barLayout.footerTop}`,
        );
        assert.ok(
          Math.abs(barLayout.footerBottom - height) <= 1.5,
          `${tag}: footer should remain at viewport bottom below the pay bar`,
        );
        assert.ok(barLayout.left >= -0.5 && barLayout.right <= width + 0.5);
        assert.ok(
          payInfo.rect.left >= 0 &&
            payInfo.rect.right <= width + 0.5 &&
            payInfo.rect.width >= 44 &&
            payInfo.rect.bottom <= barLayout.footerTop + 0.5,
          `${tag}: mobile pay action ${JSON.stringify(payInfo.rect)} should fit within the viewport above the footer`,
        );
      }

      // Complete an order through UPI to check the success page at this width.
      await selectPaymentMethod(page, "upi");
      await clickButtonByText(page, "Google Pay");
      await waitForPayButton(
        page,
        (info) => info.disabled === false && info.text === "Pay ₹1,698",
      );
      await scrollToBottom(page);
      await expectNoOverflow(page, `${tag} checkout expanded`);
      await assertControlsClearOfFooter(page, `${tag} checkout expanded`);
      if (width < 1024) {
        await assertContentClearOfFixedBar(page, "[data-mobile-paybar]", `${tag} checkout`);
      } else {
        await assertControlsClearOfFooter(page, `${tag} checkout expanded desktop`);
      }
      await clickVisiblePayButton(page);
      await waitForPayButton(
        page,
        (info) => info.disabled === true && info.text === "Processing…",
        4000,
      );
      await waitForSuccess(page);
      await sleep(500);
      assert.equal(
        await page.$eval("h1", (el) => el.textContent.trim()),
        "Thank you for your order.",
      );
      await expectNoOverflow(page, `${tag} success`);
      await assertFooterHealthy(page, `${tag} success`);
      await scrollToBottom(page);
      await assertControlsClearOfFooter(page, `${tag} success`);
      const successDetails = await getSuccessDetails(page);
      assert.equal(successDetails.pricing.payable.value, "₹1,698");
      assert.equal(successDetails.meta["Payment method"], "UPI \u00B7 Google Pay");
      await waitForHeaderBagCount(page, 0);
    },
  );
}

test("Layout 360×800 · mobile overflow, footer clearance and fixed pay bar", (browser) =>
  responsiveCase(browser, 360, 800),
);
test("Layout 390×844 · mobile overflow, footer clearance and fixed pay bar", (browser) =>
  responsiveCase(browser, 390, 844),
);
test("Layout 768×1024 · tablet overflow, footer clearance and fixed pay bar", (browser) =>
  responsiveCase(browser, 768, 1024),
);
test("Layout 1024×768 · desktop breakpoint, sticky summary and pay placement", (browser) =>
  responsiveCase(browser, 1024, 768),
);
test("Layout 1440×900 · desktop overflow, sticky summary and pay placement", (browser) =>
  responsiveCase(browser, 1440, 900),
);

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------

async function main() {
  const startedAt = Date.now();
  await waitForServer(BASE_URL, Number(process.env.E2E_SERVER_TIMEOUT_MS || 30000));
  const browser = await launchBrowser();
  const results = [];

  console.log(`STRIDE E2E · ${BASE_URL} · ${tests.length} scenarios`);
  try {
    for (const [index, entry] of tests.entries()) {
      const scenarioStart = Date.now();
      try {
        await entry.fn(browser);
        const ms = Date.now() - scenarioStart;
        results.push({ name: entry.name, ok: true, ms });
        console.log(
          `  ✓ ${String(index + 1).padStart(2, "0")} ${entry.name} (${(ms / 1000).toFixed(1)}s)`,
        );
      } catch (error) {
        const ms = Date.now() - scenarioStart;
        results.push({ name: entry.name, ok: false, ms, error });
        console.log(
          `  ✗ ${String(index + 1).padStart(2, "0")} ${entry.name} (${(ms / 1000).toFixed(1)}s)`,
        );
        console.error(`\n${error.stack || error.message}\n`);
      }
    }
  } finally {
    await browser.close().catch(() => {});
  }

  const passed = results.filter((result) => result.ok);
  const failed = results.filter((result) => !result.ok);
  const totalSeconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(
    `\nE2E summary: ${passed.length}/${results.length} scenarios passed, ${failed.length} failed in ${totalSeconds}s`,
  );
  if (failed.length > 0) {
    console.error("Failed scenarios:");
    for (const failure of failed) {
      console.error(`  - ${failure.name}: ${failure.error.message.split("\n")[0]}`);
    }
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("E2E runner crashed:", error);
    process.exit(1);
  });
}

module.exports = { tests };
