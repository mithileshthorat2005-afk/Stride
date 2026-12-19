"use client";

import { useSyncExternalStore } from "react";

import {
  clearOrderSnapshot,
  loadOrderSnapshot,
  saveOrderSnapshot,
} from "@/lib/order-storage";
import {
  getBrowserStorage,
  ORDER_STORAGE_KEY,
  readStoredText,
} from "@/lib/storage";
import type { OrderSnapshot } from "@/types/order";

export interface OrderStoreState {
  hydrated: boolean;
  /** Most recent completed demo order, kept for refresh recovery. */
  order: OrderSnapshot | null;
}

const SERVER_STATE: OrderStoreState = { hydrated: false, order: null };

let state: OrderStoreState = SERVER_STATE;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of Array.from(listeners)) {
    listener();
  }
}

function setState(next: OrderStoreState): void {
  state = next;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): OrderStoreState {
  return state;
}

function getServerSnapshot(): OrderStoreState {
  return SERVER_STATE;
}

export function useOrderStore(): OrderStoreState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function getOrderStoreState(): OrderStoreState {
  return state;
}

/** Loads a persisted order snapshot (if any) once on the client. */
export function hydrateOrderStore(): void {
  if (typeof window === "undefined" || state.hydrated) {
    return;
  }

  const storage = getBrowserStorage("local");
  const rawText = readStoredText(storage, ORDER_STORAGE_KEY);
  const order = loadOrderSnapshot(storage);
  if (rawText !== null && order === null) {
    // Remove corrupted or invalid snapshots instead of keeping dead data.
    clearOrderSnapshot(storage);
  }
  setState({ hydrated: true, order });
}

/** Stores the single active order snapshot for the confirmation screen. */
export function saveOrder(order: OrderSnapshot): void {
  saveOrderSnapshot(getBrowserStorage("local"), order);
  setState({ hydrated: true, order });
}

/** Removes the active order snapshot when the user continues shopping. */
export function clearOrder(): void {
  clearOrderSnapshot(getBrowserStorage("local"));
  setState({ hydrated: true, order: null });
}

/**
 * Marker used by tests and diagnostics to confirm only the documented keys
 * are written to browser storage.
 */
export const ORDER_STORAGE_KEY_NAME = ORDER_STORAGE_KEY;
