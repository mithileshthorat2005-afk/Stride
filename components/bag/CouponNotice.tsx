import { X } from "lucide-react";

/** Explains why an applied coupon was removed after a bag change. */
export function CouponNotice({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className="flex items-start justify-between gap-3 border border-line bg-surface px-4 py-1.5 text-sm"
    >
      <p className="min-w-0 flex-1 py-2.5 leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss coupon notice"
        className="-mr-2 grid h-11 w-11 shrink-0 place-items-center text-muted transition-colors hover:text-ink"
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}
