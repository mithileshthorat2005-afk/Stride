"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const puppeteer = require("puppeteer-core");

const FOOTER_TEXT = "Made with \u2764\uFE0F by Mithilesh Thorat";
const FEEDBACK_SELECTOR =
  'div[role="status"][aria-live="polite"][aria-atomic="true"]';
const PRODUCT_SELECTOR_CARD = "article";

const BROWSER_CANDIDATES = [
  process.env.E2E_BROWSER_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
].filter(Boolean);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveBrowserPath() {
  const match = BROWSER_CANDIDATES.find((candidate) => fs.existsSync(candidate));
  if (!match) {
    throw new Error(
      "No Chromium browser found. Set E2E_BROWSER_PATH to a Chrome/Edge/Chromium executable.",
    );
  }
  return match;
}

async function launchBrowser() {
  return puppeteer.launch({
    executablePath: resolveBrowserPath(),
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--force-device-scale-factor=1",
      "--hide-scrollbars",
    ],
  });
}

async function waitForServer(baseUrl, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(baseUrl, { redirect: "manual" });
      if (response.status < 500) {
        return;
      }
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await sleep(300);
  }
  throw new Error(
    `Server at ${baseUrl} did not respond within ${timeoutMs}ms (${lastError?.message ?? "unknown error"})`,
  );
}

/**
 * Isolated browser context + page with console and HTTP error collection.
 */
async function openSession(browser, { width = 1440, height = 900, isMobile = false } = {}) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({
    width,
    height,
    deviceScaleFactor: 1,
    isMobile,
    hasTouch: isMobile,
  });

  const errors = { console: [], network: [] };
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.console.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    errors.console.push(`pageerror: ${error.message}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      errors.network.push(`HTTP ${response.status()} ${response.url()}`);
    }
  });

  return { context, page, errors };
}

function assertSessionClean(session, label = "session") {
  assert.deepEqual(
    session.errors.console,
    [],
    `${label}: unexpected console/page errors`,
  );
  assert.deepEqual(
    session.errors.network,
    [],
    `${label}: unexpected failed network responses`,
  );
}

async function waitForApp(page) {
  await page.waitForFunction(
    () => document.querySelector('[role="status"][aria-busy="true"]') === null,
    { timeout: 10000 },
  );
}

async function goto(page, baseUrl, pathname, options = {}) {
  await page.goto(`${baseUrl}${pathname}`, {
    waitUntil: options.waitUntil ?? "networkidle0",
  });
  await waitForApp(page);
}

async function waitForPath(page, pathname, timeout = 10000) {
  await page.waitForFunction(
    (expected) => window.location.pathname === expected,
    { timeout },
    pathname,
  );
  await waitForApp(page);
}

function normalizeText(value) {
  return value.replace(/\s+/g, " ").trim();
}

async function waitForText(page, text, { timeout = 10000, root = "body" } = {}) {
  const needle = normalizeText(text);
  await page.waitForFunction(
    (expected, rootSelector) => {
      const scope = document.querySelector(rootSelector);
      if (!scope) return false;
      const haystack = (scope.innerText || "").replace(/\s+/g, " ").trim();
      return haystack.includes(expected);
    },
    { timeout },
    needle,
    root,
  );
}

async function bodyText(page) {
  return page.evaluate(() =>
    (document.body.innerText || "").replace(/\s+/g, " ").trim(),
  );
}

async function mainText(page) {
  return page.evaluate(() =>
    (document.querySelector("main")?.innerText || "")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

async function visibleAlertTexts(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('[role="alert"]')]
      .filter((element) => element.getClientRects().length > 0)
      .map((element) => (element.innerText || "").replace(/\s+/g, " ").trim()),
  );
}

// ---------------------------------------------------------------------------
// Header, footer and feedback region
// ---------------------------------------------------------------------------

async function getHeaderBagCount(page) {
  return page.evaluate(() => {
    const link = document.querySelector('header a[href="/bag"]');
    const badge = link?.querySelector("span");
    return badge ? Number(badge.textContent.trim()) : NaN;
  });
}

async function getHeaderBagLabel(page) {
  return page.evaluate(
    () => document.querySelector('header a[href="/bag"]')?.getAttribute("aria-label") ?? "",
  );
}

async function waitForHeaderBagCount(page, count, timeout = 8000) {
  await page.waitForFunction(
    (expected) => {
      const badge = document.querySelector('header a[href="/bag"] span');
      return badge !== null && Number(badge.textContent.trim()) === expected;
    },
    { timeout },
    count,
  );
}

async function getFooterMetrics(page) {
  return page.evaluate(() => {
    const footer = document.querySelector("footer");
    if (!footer) return null;
    const rect = footer.getBoundingClientRect();
    const style = getComputedStyle(footer);
    return {
      text: footer.querySelector("p")?.textContent ?? "",
      position: style.position,
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      right: rect.right,
      height: rect.height,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    };
  });
}

async function assertFooterHealthy(page, label = "page") {
  const metrics = await getFooterMetrics(page);
  assert.ok(metrics, `${label}: footer is missing`);
  assert.equal(metrics.text, FOOTER_TEXT, `${label}: footer text mismatch`);
  assert.equal(metrics.position, "fixed", `${label}: footer must be fixed`);
  assert.ok(
    Math.abs(metrics.bottom - metrics.viewportHeight) <= 1.5,
    `${label}: footer bottom ${metrics.bottom} is not pinned to viewport ${metrics.viewportHeight}`,
  );
  assert.ok(
    Math.abs(metrics.left) <= 1 && Math.abs(metrics.right - metrics.viewportWidth) <= 1,
    `${label}: footer does not span the viewport`,
  );
  assert.ok(metrics.height >= 40, `${label}: footer height unexpectedly small`);
}

async function getFeedbackText(page) {
  return page.evaluate((selector) => {
    const region = document.querySelector(selector);
    return (region?.innerText || "").replace(/\s+/g, " ").trim();
  }, FEEDBACK_SELECTOR);
}

async function dismissToast(page) {
  const dismissed = await page.evaluate((selector) => {
    const region = document.querySelector(selector);
    const button = region?.querySelector('button[aria-label="Dismiss notification"]');
    if (!button) return false;
    button.click();
    return true;
  }, FEEDBACK_SELECTOR);
  if (dismissed) {
    await page.waitForFunction(
      (selector) =>
        !(document.querySelector(selector)?.innerText || "").includes("View bag"),
      { timeout: 4000 },
      FEEDBACK_SELECTOR,
    );
  }
  return dismissed;
}

// ---------------------------------------------------------------------------
// Catalogue & add-to-bag
// ---------------------------------------------------------------------------

async function findProductCard(page, name) {
  const cards = await page.$$(PRODUCT_SELECTOR_CARD);
  for (const card of cards) {
    const title = await card.$eval("h3", (element) =>
      (element.textContent || "").replace(/\s+/g, " ").trim(),
    );
    if (title === name) {
      return card;
    }
    await card.dispose();
  }
  throw new Error(`Product card "${name}" not found`);
}

/**
 * Real mouse/keyboard-free DOM click with centering so fixed bars/footers
 * cannot intercept the pointer.
 */
async function clickCentered(handle) {
  await handle.evaluate((element) =>
    element.scrollIntoView({ block: "center", inline: "center" }),
  );
  await sleep(40);
  await handle.click();
}

async function addProductToBag(
  page,
  { name, size, dismiss = true, verifyToast = true },
) {
  const card = await findProductCard(page, name);
  const trigger = await card.$('button[aria-haspopup="dialog"]');
  await card.dispose();
  if (!trigger) {
    throw new Error(`Size selector trigger missing for "${name}"`);
  }

  await clickCentered(trigger);
  await trigger.dispose();

  await page.waitForFunction(
    () => document.querySelector("dialog[open]") !== null,
    { timeout: 5000 },
  );

  const dialog = await page.$("dialog[open]");
  const sizeButtons = await dialog.$$("button");
  let sizeButton = null;
  for (const button of sizeButtons) {
    const info = await button.evaluate((element) => ({
      text: (element.textContent || "").replace(/\s+/g, " ").trim(),
      disabled: element.disabled,
    }));
    if (info.text === `UK ${size}`) {
      if (info.disabled) {
        await button.dispose();
        await dialog.dispose();
        throw new Error(`Size UK ${size} is unavailable for "${name}"`);
      }
      sizeButton = button;
      break;
    }
    await button.dispose();
  }
  if (!sizeButton) {
    await dialog.dispose();
    throw new Error(`Size UK ${size} not found in dialog for "${name}"`);
  }

  await sizeButton.click();
  await sizeButton.dispose();
  await page.waitForFunction(
    (expected) => {
      const open = document.querySelector("dialog[open]");
      if (!open) return false;
      const selected = open.querySelector('button[aria-pressed="true"]');
      return (
        selected !== null &&
        (selected.textContent || "").replace(/\s+/g, " ").trim() === expected
      );
    },
    { timeout: 4000 },
    `UK ${size}`,
  );

  const dialogButtons = await dialog.$$("button");
  let addButton = null;
  for (const button of dialogButtons) {
    const info = await button.evaluate((element) => ({
      text: (element.textContent || "").replace(/\s+/g, " ").trim(),
      disabled: element.disabled,
    }));
    if (info.text.startsWith("Add to bag")) {
      if (info.disabled) {
        await button.dispose();
        await dialog.dispose();
        throw new Error(`Add to bag button is disabled for "${name}" UK ${size}`);
      }
      addButton = button;
      break;
    }
    await button.dispose();
  }
  await dialog.dispose();
  if (!addButton) {
    throw new Error(`Add to bag button not found for "${name}"`);
  }

  await addButton.click();
  await addButton.dispose();

  await page.waitForFunction(
    () => document.querySelector("dialog[open]") === null,
    { timeout: 5000 },
  );

  await page.waitForFunction(
    (selector, productName, variantSize) => {
      const region = document.querySelector(selector);
      if (!region) return false;
      const text = (region.innerText || "").replace(/\s+/g, " ").trim();
      return (
        text.includes(`Added `) &&
        text.includes(productName) &&
        text.includes(`UK ${variantSize}`) &&
        text.includes("to your bag.")
      );
    },
    { timeout: 5000 },
    FEEDBACK_SELECTOR,
    name,
    size,
  );

  const toastText = await getFeedbackText(page);
  assert.ok(toastText.includes("View bag"), "Toast should include a View bag shortcut");

  if (verifyToast) {
    // Callers may assert the concrete brand/name message from toastText.
  }
  if (dismiss) {
    await dismissToast(page);
  }
  return toastText;
}

async function openBagViaHeader(page) {
  const link = await page.$('header a[href="/bag"]');
  if (!link) {
    throw new Error("Header bag link not found");
  }
  await link.click();
  await link.dispose();
  await waitForPath(page, "/bag");
}

// ---------------------------------------------------------------------------
// Bag screen
// ---------------------------------------------------------------------------

async function getBreakdown(page) {
  return page.evaluate(() => {
    const row = document.querySelector("[data-breakdown-row]");
    const list = row?.closest("dl");
    const result = {};
    if (!list) return result;
    for (const item of list.querySelectorAll("[data-breakdown-row]")) {
      const key = item.getAttribute("data-breakdown-row");
      result[key] = {
        label: (item.querySelector("dt")?.textContent || "")
          .replace(/\s+/g, " ")
          .trim(),
        value: (item.querySelector("dd")?.textContent || "")
          .replace(/\s+/g, " ")
          .trim(),
      };
    }
    return result;
  });
}

async function getBagLines(page) {
  return page.evaluate(() => {
    const section = document.querySelector(
      'section[aria-labelledby="bag-items-heading"]',
    );
    if (!section) return [];
    return [...section.querySelectorAll(":scope > ul > li")].map((item) => {
      const text = (item.innerText || "").replace(/\s+/g, " ").trim();
      const meta = text.match(/UK (\d+) · (\d+)% off/);
      const quantityLabel = item
        .querySelector('[aria-label^="Quantity: "]')
        ?.getAttribute("aria-label");
      return {
        brand: (item.querySelector("h3")?.previousElementSibling?.textContent || "").trim(),
        name: (item.querySelector("h3")?.textContent || "").trim(),
        size: meta ? Number(meta[1]) : null,
        discountPercent: meta ? Number(meta[2]) : null,
        quantity: quantityLabel ? Number(quantityLabel.split(":")[1].trim()) : null,
        text,
      };
    });
  });
}

async function waitForBagLines(page, expected, timeout = 8000) {
  const normalized = expected.map(({ name, size, quantity }) => ({
    name,
    size,
    quantity,
  }));
  await page.waitForFunction(
    (targets) => {
      const section = document.querySelector(
        'section[aria-labelledby="bag-items-heading"]',
      );
      if (!section) return false;
      const lines = [...section.querySelectorAll(":scope > ul > li")].map(
        (item) => {
          const text = (item.innerText || "").replace(/\s+/g, " ").trim();
          const meta = text.match(/UK (\d+) · (\d+)% off/);
          const quantityLabel = item
            .querySelector('[aria-label^="Quantity: "]')
            ?.getAttribute("aria-label");
          return {
            name: (item.querySelector("h3")?.textContent || "").trim(),
            size: meta ? Number(meta[1]) : null,
            quantity: quantityLabel
              ? Number(quantityLabel.split(":")[1].trim())
              : null,
          };
        },
      );
      if (lines.length !== targets.length) return false;
      return targets.every(
        (target, index) =>
          lines[index].name === target.name &&
          lines[index].size === target.size &&
          lines[index].quantity === target.quantity,
      );
    },
    { timeout },
    normalized,
  );
}

async function clickAriaButton(page, ariaLabel) {
  const selector = `button[aria-label="${ariaLabel}"]`;
  const handle = await page.$(selector);
  if (!handle) {
    throw new Error(`Button with aria-label "${ariaLabel}" not found`);
  }
  await clickCentered(handle);
  await handle.dispose();
}

async function waitForBreakdownValue(page, row, expectedValue, timeout = 8000) {
  await page.waitForFunction(
    (key, expected) => {
      const element = document.querySelector(
        `[data-breakdown-row="${key}"] dd`,
      );
      return (
        element !== null &&
        (element.textContent || "").replace(/\s+/g, " ").trim() === expected
      );
    },
    { timeout },
    row,
    expectedValue,
  );
}

async function changeBagLineSize(page, lineName, currentSize, nextSize) {
  const opened = await page.evaluate(
    (name, size) => {
      const section = document.querySelector(
        'section[aria-labelledby="bag-items-heading"]',
      );
      if (!section) return false;
      const item = [...section.querySelectorAll(":scope > ul > li")].find(
        (li) =>
          (li.querySelector("h3")?.textContent || "").trim() === name &&
          new RegExp(`UK ${size}(?!\\d)`).test(li.innerText || ""),
      );
      if (!item) return false;
      const button = [...item.querySelectorAll("button")].find(
        (candidate) => candidate.textContent.trim() === "Change size",
      );
      if (!button) return false;
      button.click();
      return true;
    },
    lineName,
    currentSize,
  );
  if (!opened) {
    throw new Error(`Could not open Change size for ${lineName} UK ${currentSize}`);
  }
  await page.waitForFunction(() => document.querySelector("dialog[open]") !== null, {
    timeout: 5000,
  });

  const dialog = await page.$("dialog[open]");
  const buttons = await dialog.$$("button");
  let target = null;
  let currentPressed = false;
  for (const button of buttons) {
    const info = await button.evaluate((element) => ({
      text: (element.textContent || "").replace(/\s+/g, " ").trim(),
      pressed: element.getAttribute("aria-pressed") === "true",
      disabled: element.disabled,
    }));
    if (info.pressed && info.text.startsWith(`UK ${currentSize}`)) {
      currentPressed = true;
    }
    if (
      !target &&
      info.text === `UK ${nextSize}` &&
      !info.pressed
    ) {
      if (info.disabled) {
        await button.dispose();
        await dialog.dispose();
        throw new Error(`Size UK ${nextSize} is disabled in change-size dialog`);
      }
      target = button;
      continue;
    }
    await button.dispose();
  }
  await dialog.dispose();
  assert.ok(currentPressed, "Current size should be marked aria-pressed");
  if (!target) {
    throw new Error(`Size UK ${nextSize} not found in change-size dialog`);
  }
  await target.click();
  await target.dispose();
  await page.waitForFunction(() => document.querySelector("dialog[open]") === null, {
    timeout: 5000,
  });
}

// ---------------------------------------------------------------------------
// Coupons
// ---------------------------------------------------------------------------

async function getCouponSectionCodes(page, section) {
  return page.evaluate((sectionId) => {
    const region = document.querySelector(
      `section[aria-labelledby="${sectionId}-coupons-heading"]`,
    );
    if (!region) return [];
    return [...region.querySelectorAll(":scope > ul > li")].map((item) => ({
      code: (item.querySelector("h3")?.textContent || "").trim(),
      text: (item.innerText || "").replace(/\s+/g, " ").trim(),
      buttons: [...item.querySelectorAll("button")].map((button) => ({
        text: (button.textContent || "").replace(/\s+/g, " ").trim(),
        disabled: button.disabled,
      })),
    }));
  }, section);
}

async function clickCouponCardButton(page, code, buttonText) {
  const clicked = await page.evaluate(
    (couponCode, wantedText) => {
      const items = [...document.querySelectorAll("main li")];
      const card = items.find(
        (item) => (item.querySelector("h3")?.textContent || "").trim() === couponCode,
      );
      if (!card) return { ok: false, reason: "card-not-found" };
      const button = [...card.querySelectorAll("button")].find(
        (candidate) => candidate.textContent.replace(/\s+/g, " ").trim() === wantedText,
      );
      if (!button) return { ok: false, reason: "button-not-found" };
      if (button.disabled) return { ok: false, reason: "button-disabled" };
      button.click();
      return { ok: true };
    },
    code,
    buttonText,
  );
  if (!clicked.ok) {
    throw new Error(
      `Could not click "${buttonText}" on coupon ${code}: ${clicked.reason}`,
    );
  }
}

// ---------------------------------------------------------------------------
// Inputs, buttons, links, checkout
// ---------------------------------------------------------------------------

async function clickButtonByText(page, text, options = {}) {
  const { root = "main", exact = true, requireVisible = true } = options;
  const buttons = await page.$$(`${root} button`);
  for (const button of buttons) {
    const info = await button.evaluate((element) => ({
      text: (element.textContent || "").replace(/\s+/g, " ").trim(),
      disabled: element.disabled,
      visible: element.getClientRects().length > 0,
    }));
    const matches = exact ? info.text === text : info.text.includes(text);
    if (matches && (!requireVisible || info.visible)) {
      if (info.disabled) {
        await button.dispose();
        throw new Error(`Button "${text}" is disabled`);
      }
      await clickCentered(button);
      await button.dispose();
      return info.text;
    }
    await button.dispose();
  }
  throw new Error(`Button with text "${text}" not found under ${root}`);
}

async function clickLinkByText(page, text, options = {}) {
  const { root = "main", exact = true } = options;
  const links = await page.$$(`${root} a`);
  for (const link of links) {
    const info = await link.evaluate((element) => ({
      text: (element.textContent || "").replace(/\s+/g, " ").trim(),
      href: element.getAttribute("href"),
      visible: element.getClientRects().length > 0,
    }));
    const matches = exact ? info.text === text : info.text.includes(text);
    if (matches && info.visible) {
      await clickCentered(link);
      await link.dispose();
      return info;
    }
    await link.dispose();
  }
  throw new Error(`Link with text "${text}" not found under ${root}`);
}

async function fillInput(page, selector, value) {
  const handle = await page.$(selector);
  if (!handle) {
    throw new Error(`Input "${selector}" not found`);
  }
  await handle.evaluate((element) =>
    element.scrollIntoView({ block: "center", inline: "center" }),
  );
  await sleep(30);
  await handle.click();
  await handle.dispose();
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyA");
  await page.keyboard.up("Control");
  if (value.length === 0) {
    await page.keyboard.press("Backspace");
  } else {
    await page.keyboard.type(value, { delay: 8 });
  }
}

async function getInputValue(page, selector) {
  return page.$eval(selector, (element) => element.value);
}

async function selectPaymentMethod(page, method) {
  const selector = `input[name="payment-method"][value="${method}"]`;
  const handle = await page.$(selector);
  if (!handle) {
    throw new Error(`Payment method radio "${method}" not found`);
  }
  const info = await handle.evaluate((element) => ({
    disabled: element.disabled,
    label: (element.closest("label")?.innerText || "").replace(/\s+/g, " ").trim(),
  }));
  if (info.disabled) {
    await handle.dispose();
    throw new Error(`Payment method "${method}" is disabled: ${info.label}`);
  }
  await handle.evaluate((element) =>
    element.closest("label").scrollIntoView({ block: "center", inline: "center" }),
  );
  await sleep(30);
  await handle.click();
  await handle.dispose();
  await page.waitForFunction(
    (selectorToCheck) => document.querySelector(selectorToCheck)?.checked === true,
    { timeout: 4000 },
    selector,
  );
}

async function isVisible(page, selector) {
  return page.$eval(
    selector,
    (element) => element.getClientRects().length > 0,
  ).catch(() => false);
}

async function getVisiblePayButtonInfo(page) {
  return page.evaluate(() => {
    const buttons = [...document.querySelectorAll("[data-pay-variant]")];
    const visible = buttons.filter((button) => button.getClientRects().length > 0);
    if (visible.length !== 1) {
      return { count: visible.length, variants: visible.map((b) => b.dataset.payVariant) };
    }
    const button = visible[0];
    const hintId = button.getAttribute("aria-describedby");
    return {
      count: 1,
      variant: button.dataset.payVariant,
      text: (button.textContent || "").replace(/\s+/g, " ").trim(),
      disabled: button.disabled,
      ariaBusy: button.getAttribute("aria-busy"),
      hint: hintId ? (document.getElementById(hintId)?.textContent || "").trim() : "",
      rect: (() => {
        const rect = button.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
      })(),
    };
  });
}

async function getVisiblePayButtonHandle(page) {
  const handles = await page.$$("[data-pay-variant]");
  for (const handle of handles) {
    const visible = await handle.evaluate(
      (element) => element.getClientRects().length > 0,
    );
    if (visible) {
      return handle;
    }
    await handle.dispose();
  }
  throw new Error("No visible pay button found");
}

async function waitForPayButton(page, predicate, timeout = 8000) {
  const deadline = Date.now() + timeout;
  let last = null;
  while (Date.now() < deadline) {
    last = await getVisiblePayButtonInfo(page);
    if (last.count === 1 && predicate(last)) {
      return last;
    }
    await sleep(50);
  }
  throw new Error(
    `Pay button condition not met within ${timeout}ms. Last state: ${JSON.stringify(last)}`,
  );
}

async function clickVisiblePayButton(page) {
  const handle = await getVisiblePayButtonHandle(page);
  await handle.evaluate((element) =>
    element.scrollIntoView({ block: "center", inline: "center" }),
  );
  await sleep(30);
  await handle.click();
  await handle.dispose();
}

async function waitForSuccess(page, timeout = 10000) {
  await waitForPath(page, "/success", timeout);
  await page.waitForFunction(
    () => {
      const heading = document.querySelector("h1");
      return (
        heading !== null &&
        ["Thank you for your order.", "Your order is placed."].includes(
          heading.textContent.trim(),
        )
      );
    },
    { timeout },
  );
}

async function getSuccessDetails(page) {
  return page.evaluate(() => {
    const pricingDl = document
      .querySelector("[data-breakdown-row]")
      ?.closest("dl");
    const meta = {};
    for (const dl of document.querySelectorAll("main dl")) {
      if (dl === pricingDl) continue;
      for (const item of dl.children) {
        const label = item.querySelector("dt")?.textContent?.trim();
        const value = item.querySelector("dd")?.textContent?.trim();
        if (label && value) meta[label] = value;
      }
    }
    const pricing = {};
    if (pricingDl) {
      for (const item of pricingDl.querySelectorAll("[data-breakdown-row]")) {
        pricing[item.getAttribute("data-breakdown-row")] = {
          label: item.querySelector("dt")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
          value: item.querySelector("dd")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
        };
      }
    }
    const items = [
      ...document.querySelectorAll(
        'section[aria-labelledby="order-items-heading"] li',
      ),
    ].map((item) => ({
      text: (item.innerText || "").replace(/\s+/g, " ").trim(),
      imageAlt: item.querySelector("img")?.getAttribute("alt") ?? "",
    }));
    const check = document.querySelector(".animate-check-in");
    const checkStyle = check ? getComputedStyle(check) : null;
    return {
      heading: document.querySelector("h1")?.textContent?.trim() ?? "",
      text: (document.querySelector("main")?.innerText || "")
        .replace(/\s+/g, " ")
        .trim(),
      meta,
      pricing,
      items,
      hasCheck: check !== null,
      checkAnimationName: checkStyle?.animationName ?? null,
      storedOrder: JSON.parse(
        localStorage.getItem("stride.order.v1") ?? "null",
      ),
      storedBag: JSON.parse(localStorage.getItem("stride.bag.v1") ?? "null"),
    };
  });
}

async function getStoredState(page) {
  return page.evaluate(() => {
    const read = (key) => {
      const raw = localStorage.getItem(key);
      if (raw === null) return { raw: null, value: null };
      try {
        return { raw, value: JSON.parse(raw) };
      } catch {
        return { raw, value: undefined };
      }
    };
    return {
      bag: read("stride.bag.v1"),
      order: read("stride.order.v1"),
    };
  });
}

async function scrollToBottom(page) {
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await sleep(180);
}

async function assertControlsClearOfFooter(page, label = "page") {
  const report = await page.evaluate(() => {
    const footerTop = document
      .querySelector("footer")
      .getBoundingClientRect().top;
    const controls = [
      ...document.querySelectorAll(
        "main a, main button, main input, main select, main textarea",
      ),
    ].filter((element) => element.getClientRects().length > 0);
    const offending = controls
      .filter((element) => {
        if (element.closest("[data-mobile-paybar]")) return false;
        return element.getBoundingClientRect().bottom > footerTop + 0.5;
      })
      .map((element) => {
        const rect = element.getBoundingClientRect();
        const name = (
          element.innerText ||
          element.getAttribute("aria-label") ||
          element.id ||
          ""
        )
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 32);
        return `<${element.tagName.toLowerCase()}> "${name}" bottom=${rect.bottom.toFixed(1)}`;
      });
    return { footerTop, offending };
  });
  assert.ok(
    report.offending.length === 0,
    `${label}: controls extend behind the fixed footer (footer top=${report.footerTop.toFixed(1)}): ${report.offending.join("; ")}`,
  );
}

async function assertContentClearOfFixedBar(page, selector, label = "page") {
  const report = await page.evaluate((fixedSelector) => {
    const bar = document.querySelector(fixedSelector);
    const barTop = bar.getBoundingClientRect().top;
    const controls = [
      ...document.querySelectorAll(
        "main a, main button, main input, main select, main textarea",
      ),
    ].filter(
      (element) =>
        element.getClientRects().length > 0 && !element.closest(fixedSelector),
    );
    const offending = controls
      .filter((element) => element.getBoundingClientRect().bottom > barTop + 0.5)
      .map((element) => {
        const rect = element.getBoundingClientRect();
        const name = (
          element.innerText ||
          element.getAttribute("aria-label") ||
          element.id ||
          ""
        )
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 32);
        return `<${element.tagName.toLowerCase()}> "${name}" bottom=${rect.bottom.toFixed(1)}`;
      });
    return { barTop, offending };
  }, selector);
  assert.ok(
    report.offending.length === 0,
    `${label}: controls extend behind ${selector} (bar top=${report.barTop.toFixed(1)}): ${report.offending.join("; ")}`,
  );
}

async function waitForDocumentReady(page) {
  await page.waitForFunction(
    () =>
      document.readyState === "complete" &&
      document.querySelector('[role="status"][aria-busy="true"]') === null,
    { timeout: 10000 },
  );
}

module.exports = {
  FOOTER_TEXT,
  FEEDBACK_SELECTOR,
  assertContentClearOfFixedBar,
  assertControlsClearOfFooter,
  assertFooterHealthy,
  assertSessionClean,
  addProductToBag,
  bodyText,
  changeBagLineSize,
  clickAriaButton,
  clickButtonByText,
  clickCentered,
  clickCouponCardButton,
  clickLinkByText,
  clickVisiblePayButton,
  dismissToast,
  fillInput,
  findProductCard,
  getBagLines,
  getBreakdown,
  getCouponSectionCodes,
  getFeedbackText,
  getFooterMetrics,
  getHeaderBagCount,
  getHeaderBagLabel,
  getInputValue,
  getStoredState,
  getSuccessDetails,
  getVisiblePayButtonHandle,
  getVisiblePayButtonInfo,
  goto,
  isVisible,
  launchBrowser,
  mainText,
  normalizeText,
  openBagViaHeader,
  openSession,
  resolveBrowserPath,
  scrollToBottom,
  selectPaymentMethod,
  sleep,
  visibleAlertTexts,
  waitForApp,
  waitForBagLines,
  waitForBreakdownValue,
  waitForDocumentReady,
  waitForHeaderBagCount,
  waitForPath,
  waitForPayButton,
  waitForServer,
  waitForSuccess,
  waitForText,
};
