"use client";

import { useSyncExternalStore } from "react";

import { coupons } from "@/data/coupons";
import { products } from "@/data/products";
import {
  addBagItem,
  changeBagItemVariant as changeBagItemVariantPure,
  clearBag as clearBagPure,
  decrementBagItem as decrementBagItemPure,
  EMPTY_BAG_STATE,
  findProductById,
  findVariantById,
  getSellingSubtotal,
  incrementBagItem as incrementBagItemPure,
  MAX_LINE_QUANTITY,
  removeBagCoupon,
  removeBagItem as removeBagItemPure,
  revalidateAppliedCoupon,
  sanitizeBagState,
  setBagCoupon,
  setBagItemQuantity as setBagItemQuantityPure,
} from "@/lib/bag";
import { formatINR } from "@/lib/currency";
import { resolveCouponEntry } from "@/lib/coupons";
import {
  BAG_STORAGE_KEY,
  getBrowserStorage,
  readJson,
  readStoredText,
  writeJson,
} from "@/lib/storage";
import type { PersistedBagState } from "@/types/bag";

export interface BagFeedback {
  id: number;
  message: string;
}

export interface BagStoreState {
  /** True once localStorage has been read (or found unavailable) on the client. */
  hydrated: boolean;
  bag: PersistedBagState;
  /** Transient add-to-bag announcement for the toast. Never persisted. */
  feedback: BagFeedback | null;
  /** Transient explanation when an applied coupon was removed. */
  couponNotice: string | null;
}

export interface BagActionResult {
  ok: boolean;
  message: string;
}

const SERVER_STATE: BagStoreState = {
  hydrated: false,
  bag: EMPTY_BAG_STATE,
  feedback: null,
  couponNotice: null,
};

let state: BagStoreState = SERVER_STATE;
const listeners = new Set<() => void>();
let feedbackCounter = 0;

function emit(): void {
  for (const listener of Array.from(listeners)) {
    listener();
  }
}

function setState(next: BagStoreState): void {
  state = next;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): BagStoreState {
  return state;
}

function getServerSnapshot(): BagStoreState {
  return SERVER_STATE;
}

/** Reactive bag state for client components; SSR renders the empty snapshot. */
export function useBagStore(): BagStoreState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Imperative snapshot used for synchronous revalidation at payment time. */
export function getBagStoreState(): BagStoreState {
  return state;
}

function persist(bag: PersistedBagState): void {
  writeJson(getBrowserStorage("local"), BAG_STORAGE_KEY, bag);
}

/**
 * Reads persisted state once on the client, sanitizes it against the
 * catalogue and revalidates any applied coupon. Corrupted data is replaced
 * with a clean state and written back.
 */
export function hydrateBagStore(): void {
  if (typeof window === "undefined" || state.hydrated) {
    return;
  }

  const storage = getBrowserStorage("local");
  const rawText = readStoredText(storage, BAG_STORAGE_KEY);
  const raw = readJson(storage, BAG_STORAGE_KEY);
  const sanitized = sanitizeBagState(raw, products);
  const { state: bag, removedMessage } = revalidateAppliedCoupon(
    sanitized,
    products,
    coupons,
    new Date(),
  );

  state = {
    hydrated: true,
    bag,
    feedback: null,
    couponNotice: removedMessage,
  };

  // Rewrite whenever stored data existed but was unreadable or required
  // cleaning, so corrupted entries are replaced by a valid persisted state.
  if (
    rawText !== null &&
    (raw === null || JSON.stringify(raw) !== JSON.stringify(bag))
  ) {
    persist(bag);
  }

  emit();
}

function ensureHydrated(): void {
  if (typeof window !== "undefined" && !state.hydrated) {
    hydrateBagStore();
  }
}

/**
 * Runs a pure bag mutation, revalidates the applied coupon against the new
 * subtotal, persists the result and notifies subscribers. Returning null from
 * the mutator means the action was rejected.
 */
function mutateBag(
  mutator: (current: PersistedBagState) => PersistedBagState | null,
): { ok: boolean; message?: string } {
  ensureHydrated();
  if (!state.hydrated) {
    return { ok: false, message: "Your bag is still loading. Please try again." };
  }

  const previous = state.bag;
  const candidate = mutator(previous);
  if (candidate === null) {
    return { ok: false };
  }
  if (candidate === previous) {
    return { ok: true };
  }

  const { state: nextBag, removedMessage } = revalidateAppliedCoupon(
    candidate,
    products,
    coupons,
    new Date(),
  );

  persist(nextBag);
  setState({
    ...state,
    bag: nextBag,
    couponNotice: removedMessage ?? state.couponNotice,
  });

  return { ok: true };
}

/**
 * Adds one or more pairs of an in-stock variant and publishes feedback. The
 * dialog closes on success and the toast offers a link to the bag.
 */
export function addToBag(
  productId: string,
  variantId: string,
  quantity = 1,
): BagActionResult {
  ensureHydrated();
  if (!state.hydrated) {
    return { ok: false, message: "Your bag is still loading. Please try again." };
  }

  const product = findProductById(products, productId);
  const variant = product ? findVariantById(product, variantId) : null;
  if (!product || !variant || !variant.inStock) {
    return { ok: false, message: "That size is not available right now." };
  }

  const before = state.bag;
  const outcome = mutateBag((bag) =>
    addBagItem(bag, products, productId, variantId, quantity),
  );
  if (!outcome.ok) {
    return {
      ok: false,
      message: outcome.message ?? "That size is not available right now.",
    };
  }

  feedbackCounter += 1;
  const message =
    before === state.bag
      ? `${product.name} · UK ${variant.size} is already at the ${MAX_LINE_QUANTITY}-pair limit.`
      : `Added ${product.brand} ${product.name} · UK ${variant.size} to your bag.`;
  setState({ ...state, feedback: { id: feedbackCounter, message } });

  return { ok: true, message };
}

export function removeFromBag(productId: string, variantId: string): void {
  mutateBag((bag) => removeBagItemPure(bag, productId, variantId));
}

export function incrementBagItem(productId: string, variantId: string): void {
  mutateBag((bag) => incrementBagItemPure(bag, productId, variantId));
}

export function decrementBagItem(productId: string, variantId: string): void {
  mutateBag((bag) => decrementBagItemPure(bag, productId, variantId));
}

export function setBagItemQuantity(
  productId: string,
  variantId: string,
  quantity: number,
): void {
  mutateBag((bag) =>
    setBagItemQuantityPure(bag, productId, variantId, quantity),
  );
}

export function changeBagItemVariant(
  productId: string,
  fromVariantId: string,
  toVariantId: string,
): BagActionResult {
  const outcome = mutateBag((bag) =>
    changeBagItemVariantPure(bag, products, productId, fromVariantId, toVariantId),
  );

  if (!outcome.ok) {
    return {
      ok: false,
      message: outcome.message ?? "That size is not available right now.",
    };
  }

  return { ok: true, message: "Size updated." };
}

/**
 * Applies a coupon by code. A valid code replaces any previous coupon; all
 * validation (empty, unknown, expired, minimum order, already applied) is
 * delegated to the pure coupon engine.
 */
export function applyBagCoupon(input: string): BagActionResult {
  ensureHydrated();
  if (!state.hydrated) {
    return { ok: false, message: "Your bag is still loading. Please try again." };
  }

  const subtotal = getSellingSubtotal(state.bag, products);
  const result = resolveCouponEntry(
    input,
    coupons,
    subtotal,
    state.bag.couponCode,
    new Date(),
  );

  if (result.status === "invalid" || result.status === "already-applied") {
    return { ok: false, message: result.message };
  }

  const nextBag = setBagCoupon(state.bag, result.coupon.code);
  persist(nextBag);
  setState({ ...state, bag: nextBag, couponNotice: null });

  return {
    ok: true,
    message: `${result.coupon.code} applied — you save ${formatINR(result.discount)}.`,
  };
}

export function removeAppliedCoupon(): void {
  ensureHydrated();
  if (!state.hydrated) {
    return;
  }

  const nextBag = removeBagCoupon(state.bag);
  if (nextBag !== state.bag) {
    persist(nextBag);
  }
  setState({ ...state, bag: nextBag, couponNotice: null });
}

/** Clears every bag line, the coupon and transient feedback. */
export function clearBag(): void {
  ensureHydrated();
  if (!state.hydrated) {
    return;
  }

  const nextBag = clearBagPure(state.bag);
  persist(nextBag);
  setState({ ...state, bag: nextBag, feedback: null, couponNotice: null });
}

export function dismissBagFeedback(): void {
  if (state.feedback === null) {
    return;
  }
  setState({ ...state, feedback: null });
}

export function dismissCouponNotice(): void {
  if (state.couponNotice === null) {
    return;
  }
  setState({ ...state, couponNotice: null });
}
