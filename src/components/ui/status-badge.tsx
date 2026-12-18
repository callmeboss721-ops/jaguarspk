type Status =
  | "live-sync"
  | "ocr-verified"
  | "low-stock"
  | "drawer-balanced"
  | "telegram-sent"
  | "pin-locked";

const statusConfig: Record<
  Status,
  { label: string; className: string; dot?: string }
> = {
  "live-sync": {
    label: "LIVE SYNC",
    className:
      "bg-emerald-500/15 text-emerald-400 border-emerald-400/40 shadow-[0_0_12px_rgba(52,211,153,0.35)]",
    dot: "bg-emerald-400 animate-pulse",
  },
  "ocr-verified": {
    label: "OCR VERIFIED",
    className: "bg-emerald-500/15 text-emerald-300 border-emerald-400/40",
  },
  "low-stock": {
    label: "LOW STOCK",
    className:
      "bg-red-500/15 text-red-400 border-red-400/40 shadow-[0_0_12px_rgba(248,113,113,0.3)]",
    dot: "bg-red-400",
  },
  "drawer-balanced": {
    label: "DRAWER BALANCED",
    className: "bg-amber-500/15 text-amber-300 border-amber-400/40",
  },
  "telegram-sent": {
    label: "TELEGRAM SENT",
    className: "bg-lime-500/15 text-lime-300 border-lime-400/40",
  },
  "pin-locked": {
    label: "PIN LOCKED",
    className: "bg-amber-500/15 text-amber-300 border-amber-400/50",
  },
};

export function StatusBadge({ status }: { status: Status }) {
  const config = statusConfig[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium tracking-wide ${config.className}`}
    >
      {config.dot && <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />}
      {config.label}
    </span>
  );
}
