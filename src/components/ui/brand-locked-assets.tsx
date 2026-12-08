import { useEffect, useState, type CSSProperties } from "react";
import { Loader2 } from "lucide-react";

export type BrandStatusKind =
  | "pending"
  | "preparing"
  | "ready"
  | "paid"
  | "unpaid"
  | "low-stock"
  | "out-stock"
  | "cancelled";

export type BrandButtonAsset =
  | "approve-neon"
  | "reject-bill"
  | "stamp-plus"
  | "bottle-return"
  | "enable-write"
  | "close-shift"
  | "ocr-slip"
  | "telegram-send"
  | "export-csv"
  | "add-stock"
  | "log-expense"
  | "logout";

export type BrandCardSkin = "jaguar-green" | "crown-gold" | "alert-crimson";

export type BrandBackdropId = "console-dark" | "jaguar-neon" | "crown-gold";

export const BRAND_STATUS_META: Record<
  BrandStatusKind,
  { src: string; label: string; width: number; height: number }
> = {
  pending: {
    src: "/brand/locked/status-pending.png",
    label: "รอยืนยัน",
    width: 221,
    height: 80,
  },
  preparing: {
    src: "/brand/locked/status-preparing.png",
    label: "กำลังเตรียม",
    width: 263,
    height: 80,
  },
  ready: {
    src: "/brand/locked/status-ready.png",
    label: "พร้อมส่ง",
    width: 221,
    height: 80,
  },
  paid: {
    src: "/brand/locked/status-paid.png",
    label: "ชำระแล้ว",
    width: 221,
    height: 81,
  },
  unpaid: {
    src: "/brand/locked/status-unpaid.png",
    label: "ค้างชำระ",
    width: 218,
    height: 81,
  },
  "low-stock": {
    src: "/brand/locked/status-low-stock.png",
    label: "สต็อกใกล้หมด",
    width: 282,
    height: 79,
  },
  "out-stock": {
    src: "/brand/locked/status-out-stock.png",
    label: "สินค้าหมด",
    width: 231,
    height: 79,
  },
  cancelled: {
    src: "/brand/locked/status-cancelled.png",
    label: "ยกเลิก",
    width: 195,
    height: 81,
  },
};

export const BRAND_BUTTON_META: Record<
  BrandButtonAsset,
  {
    src: string;
    label: string;
    width: number;
    height: number;
    needsDarkPlate?: boolean;
  }
> = {
  "approve-neon": {
    src: "/brand/locked/btn-approve-neon.png",
    label: "อนุมัติออเดอร์",
    width: 329,
    height: 91,
  },
  "reject-bill": {
    src: "/brand/locked/btn-reject-bill.png",
    label: "ยกเลิกบิล",
    width: 263,
    height: 90,
  },
  "stamp-plus": {
    src: "/brand/locked/btn-stamp-plus.png",
    label: "ปั๊มแต้ม +1",
    width: 297,
    height: 91,
  },
  "bottle-return": {
    src: "/brand/locked/btn-bottle-return.png",
    label: "คืนขวด 10 ขวด",
    width: 340,
    height: 89,
  },
  "enable-write": {
    src: "/brand/locked/btn-enable-write.png",
    label: "เปิดโหมดแก้ไขเจ้าของร้าน (ENABLE WRITE)",
    width: 347,
    height: 83,
    needsDarkPlate: true,
  },
  "close-shift": {
    src: "/brand/locked/btn-close-shift.png",
    label: "ปิดกะ / สรุปยอด",
    width: 347,
    height: 85,
    needsDarkPlate: true,
  },
  "ocr-slip": {
    src: "/brand/locked/btn-ocr-slip.png",
    label: "ตรวจสลิป OCR",
    width: 339,
    height: 90,
  },
  "telegram-send": {
    src: "/brand/locked/btn-telegram-send.png",
    label: "ส่งแจ้งเตือน Telegram",
    width: 438,
    height: 89,
  },
  "export-csv": {
    src: "/brand/locked/btn-export-csv.png",
    label: "ส่งออก CSV",
    width: 301,
    height: 89,
  },
  "add-stock": {
    src: "/brand/locked/btn-add-stock.png",
    label: "เติมสต็อก",
    width: 265,
    height: 90,
  },
  "log-expense": {
    src: "/brand/locked/btn-log-expense.png",
    label: "บันทึกค่าใช้จ่าย",
    width: 327,
    height: 89,
  },
  logout: {
    src: "/brand/locked/btn-logout.png",
    label: "ออกจากระบบ",
    width: 312,
    height: 90,
  },
};

export const BRAND_CARD_SKINS: Record<
  BrandCardSkin,
  { src: string; fallbackBg: string; borderCls: string }
> = {
  "jaguar-green": {
    src: "/brand/master-2026/03_backgrounds/bg-03-vip-pass-hero-card-16x9.webp",
    fallbackBg: "#0A1910",
    borderCls: "border-[#00A651]/45",
  },
  "crown-gold": {
    src: "/brand/master-2026/03_backgrounds/bg-spk-03-erawan-chedi-vip-card-16x9.webp",
    fallbackBg: "#171308",
    borderCls: "border-[#FFC400]/45",
  },
  "alert-crimson": {
    src: "/brand/locked/bg-card-alert-crimson.png",
    fallbackBg: "#1F090E",
    borderCls: "border-rose-500/50",
  },
};

export function brandCardStyle(skin: BrandCardSkin): CSSProperties {
  const meta = BRAND_CARD_SKINS[skin];
  return {
    backgroundColor: meta.fallbackBg,
    backgroundImage: `linear-gradient(135deg, rgba(9, 13, 11, 0.34), rgba(9, 13, 11, 0.56)), url("${meta.src}")`,
    backgroundSize: "cover",
    backgroundPosition: "center",
  };
}

export const BRAND_CONSOLE_BACKDROPS: {
  id: BrandBackdropId;
  label: string;
  desc: string;
  src: string;
  accentHex: string;
}[] = [
  {
    id: "console-dark",
    label: "Console Dark",
    desc: "ตารางกริดเมทริกซ์เข้ม #090D0B อ่านตัวเลขคมชัดตลอดกะดึก",
    src: "/brand/fx/02_backoffice_backgrounds/bg-backoffice-mobile-console-9x16.webp",
    accentHex: "#00A651",
  },
  {
    id: "jaguar-neon",
    label: "Jaguar Neon",
    desc: "แสงนีออนเขียวมะนาว #A6FF00 พลังงานสูงสำหรับหน้าขาย & ออเดอร์สด",
    src: "/brand/fx/01_storefront_backgrounds/bg-storefront-mobile-rosette-9x16.webp",
    accentHex: "#A6FF00",
  },
  {
    id: "crown-gold",
    label: "Crown Gold",
    desc: "ประกายทองมงกุฎ #FFC400 หรูหราระดับผู้บริหารและตู้เซฟเจ้าของร้าน",
    src: "/brand/master-2026/03_backgrounds/bg-spk-02-neothai-kranok-jaguar-9x16.webp",
    accentHex: "#FFC400",
  },
];

const BRAND_BG_STORAGE_KEY = "jg-brand-locked-bg";
const BRAND_BG_EVENT = "jg-brand-bg-change";

export function readBrandBackdrop(): BrandBackdropId {
  try {
    const raw = localStorage.getItem(BRAND_BG_STORAGE_KEY);
    if (raw === "console-dark" || raw === "jaguar-neon" || raw === "crown-gold") {
      return raw;
    }
  } catch {
    /* ignore storage errors */
  }
  return "console-dark";
}

export function writeBrandBackdrop(next: BrandBackdropId): void {
  try {
    localStorage.setItem(BRAND_BG_STORAGE_KEY, next);
  } catch {
    /* ignore storage errors */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(BRAND_BG_EVENT));
  }
}

export function useBrandBackdrop(): [BrandBackdropId, (next: BrandBackdropId) => void] {
  const [bg, setBg] = useState<BrandBackdropId>(() => readBrandBackdrop());

  useEffect(() => {
    const sync = () => setBg(readBrandBackdrop());
    window.addEventListener(BRAND_BG_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(BRAND_BG_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const update = (next: BrandBackdropId) => {
    setBg(next);
    writeBrandBackdrop(next);
  };

  return [bg, update];
}

export function BrandStatusBadge({
  kind,
  size = "sm",
  alt,
  className = "",
}: {
  kind: BrandStatusKind;
  size?: "xs" | "sm" | "md";
  alt?: string;
  className?: string;
}) {
  const meta = BRAND_STATUS_META[kind];
  const sizeCls =
    size === "xs"
      ? "h-[20px] sm:h-[22px]"
      : size === "md"
        ? "h-[25px] sm:h-[28px]"
        : "h-[22px] sm:h-[25px]";

  return (
    <img
      src={meta.src}
      alt={alt ?? meta.label}
      width={meta.width}
      height={meta.height}
      decoding="async"
      className={`${sizeCls} w-auto max-w-full shrink-0 select-none object-contain ${className}`.trim()}
    />
  );
}

export function BrandPngButton({
  asset,
  id,
  type = "button",
  size = "md",
  disabled = false,
  loading = false,
  darkPlate,
  ariaLabel,
  title,
  onClick,
  className = "",
  imgClassName = "",
}: {
  asset: BrandButtonAsset;
  id?: string;
  type?: "button" | "submit";
  size?: "xs" | "sm" | "md" | "lg";
  disabled?: boolean;
  loading?: boolean;
  darkPlate?: boolean;
  ariaLabel?: string;
  title?: string;
  onClick?: () => void;
  className?: string;
  imgClassName?: string;
}) {
  const meta = BRAND_BUTTON_META[asset];
  const usePlate = darkPlate ?? Boolean(meta.needsDarkPlate);
  const sizeCls =
    size === "xs"
      ? "h-[28px] sm:h-[30px]"
      : size === "sm"
        ? "h-[33px] sm:h-[36px]"
        : size === "lg"
          ? "h-[40px] sm:h-[44px]"
          : "h-[36px] sm:h-[40px]";

  return (
    <button
      id={id}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-label={ariaLabel ?? meta.label}
      title={title ?? ariaLabel ?? meta.label}
      onClick={onClick}
      className={`group relative inline-flex max-w-full shrink-0 cursor-pointer items-center justify-center rounded-full transition duration-150 hover:brightness-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6FF00] disabled:cursor-not-allowed disabled:opacity-45 ${
        usePlate ? "bg-[#090D0B] p-0.5 shadow-sm ring-1 ring-white/12" : ""
      } ${className}`.trim()}
    >
      <img
        src={meta.src}
        alt={ariaLabel ?? meta.label}
        width={meta.width}
        height={meta.height}
        decoding="async"
        className={`${sizeCls} w-auto max-w-full select-none object-contain drop-shadow-xs ${
          loading ? "opacity-45" : ""
        } ${imgClassName}`.trim()}
      />
      {loading && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <Loader2 size={16} className="animate-spin text-[#A6FF00] drop-shadow" />
        </span>
      )}
    </button>
  );
}
