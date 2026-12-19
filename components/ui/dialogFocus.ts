const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

interface TabKeyEvent<T extends HTMLElement> {
  key: string;
  shiftKey: boolean;
  currentTarget: T;
  preventDefault: () => void;
}

/**
 * Keeps Tab / Shift+Tab cycling through a native modal dialog's enabled
 * controls. Browsers already make the rest of the page inert while a dialog is
 * open, but some platforms let keyboard focus slip to the browser chrome after
 * the last control; wrapping explicitly keeps focus inside on every engine.
 */
export function trapTabKeyWithin<T extends HTMLElement>(
  event: TabKeyEvent<T>,
): void {
  if (event.key !== "Tab") {
    return;
  }

  const dialog = event.currentTarget;
  const focusable = Array.from(
    dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(
    (element) =>
      element.getClientRects().length > 0 &&
      !element.hasAttribute("inert") &&
      element.closest("[inert]") === null,
  );
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) {
    event.preventDefault();
    return;
  }

  const active = dialog.ownerDocument.activeElement;
  if (
    !(active instanceof HTMLElement) ||
    active === dialog ||
    !dialog.contains(active)
  ) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
    return;
  }

  if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}
