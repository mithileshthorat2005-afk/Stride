/**
 * Small, dependency-free persistence helpers. Every browser storage access
 * is guarded because localStorage can be missing, full or blocked by privacy
 * settings; failures must never crash the application.
 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const BAG_STORAGE_KEY = "stride.bag.v1";
export const ORDER_STORAGE_KEY = "stride.order.v1";

/** Returns window storage, or null during SSR or when access throws. */
export function getBrowserStorage(kind: "local" | "session"): StorageLike | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Raw stored string for a key; null when missing or storage is blocked. */
export function readStoredText(
  storage: StorageLike | null,
  key: string,
): string | null {
  if (!storage) {
    return null;
  }

  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

/** Reads and parses JSON; corrupted or missing values return null. */
export function readJson(storage: StorageLike | null, key: string): unknown {
  const raw = readStoredText(storage, key);
  if (raw === null) {
    return null;
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

/** Writes JSON; returns false instead of throwing on quota/security errors. */
export function writeJson(
  storage: StorageLike | null,
  key: string,
  value: unknown,
): boolean {
  if (!storage) {
    return false;
  }

  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeStoredItem(
  storage: StorageLike | null,
  key: string,
): void {
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(key);
  } catch {
    // Storage unavailable: nothing to clear.
  }
}
