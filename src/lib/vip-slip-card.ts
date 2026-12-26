/**
 * Pure client-side HTML5 Canvas 2D renderer & pure data mapping helpers for
 * JAGUAR SPK POS VIP Customer Slip Card (PNG).
 *
 * Node-test & client-bundle isolation guarantees:
 * - ZERO `@/` path aliases (Node `--experimental-strip-types` compatible).
 * - Runtime imports ONLY from pure zero-server-dep modules (`./catalog.ts`, `./member-helpers.ts`, `./ops-validators.ts`).
 * - Type-only import for `./ops-api.ts` (`import type` is erased at runtime).
 * - Dynamic `await import("qrcode")` ONLY inside `renderVipSlipCardPng`.
 * - Pure client-side HTML5 Canvas 2D rendering with zero server-only card renderer dependencies.
 */
import { LINE_ID, LINE_URL } from "./catalog.ts";
import { cleanDigitsPhone, computePosEarnedStamps, qrPayload, STAMP_GOAL, type PosMemberSnapshot } from "./member-helpers.ts";
import { isSixDigitPin } from "./ops-validators.ts";
import type { OrderLine, OrderView } from "./ops-api.ts";

function stripControlChars(value: string): string {
  let out = "";
  let inControl = false;
  for (const char of value) {
    const code = char.charCodeAt(0);
    const control = code < 32 || code === 127;
    if (control) {
      if (!inControl) out += " ";
      inControl = true;
    } else {
      out += char;
      inControl = false;
    }
  }
  return out;
}

export type SlipPaymentMethod = "cash" | "qr" | "delivery";

export interface VipSlipCardData {
  orderCode: string;
  createdAt: string;
  items: OrderLine[];
  listTotal: number;
  total: number;
  discount: number;
  surcharge: number;
  paymentMethod: SlipPaymentMethod;
  cashReceived?: number;
  changeDue?: number;
  staffLabel?: string | null;
  note?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  /** Raw lookup key (phone / nickname / userId) used for optional live balance lookup in the modal. */
  memberQuery?: string | null;
  memberQrKey?: string | null;
  kratomPoints?: number | null;
  cannabisPoints?: number | null;
  earnedStamps: number;
}

export interface OrderToVipSlipExtras {
  paymentMethod?: SlipPaymentMethod;
  cashReceived?: number;
  changeDue?: number;
  listTotal?: number;
  discount?: number;
  memberCode?: string | null;
  memberSnapshot?: PosMemberSnapshot | null;
}

export interface RenderedVipSlip {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  filename: string;
}

export const SLIP_CANVAS_WIDTH = 1080;
export const SLIP_MIN_HEIGHT = 1200;
export const SLIP_MAX_HEIGHT = 2150;
export const SLIP_MAX_VISIBLE_ITEMS = 12;


function sanitizeNonNegInt(raw: unknown): number {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return 0;
    const n = Number(trimmed);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  }
  return 0;
}

function clampStampPoints(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.min(STAMP_GOAL, Math.max(0, Math.floor(n)));
}

/** Formats a Thai 10-digit mobile number (`0812345678` -> `081-234-5678`), preserving non-phone strings trimmed. */
export function formatSlipPhone(raw: string | null | undefined): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const normalized = cleanDigitsPhone(trimmed);
  if (normalized) {
    return `${normalized.slice(0, 3)}-${normalized.slice(3, 6)}-${normalized.slice(6)}`;
  }
  return trimmed;
}

/** Detects slip payment method from explicit override or order `area` string. */
export function detectSlipPaymentMethod(
  area: string | null | undefined,
  explicit?: SlipPaymentMethod | null,
): SlipPaymentMethod {
  if (explicit === "cash" || explicit === "qr" || explicit === "delivery") {
    return explicit;
  }
  const s = String(area ?? "");
  if (/เงินสด|cash/i.test(s)) return "cash";
  if (/qr|โอน|promptpay|พร้อมเพย์/i.test(s)) return "qr";
  return "delivery";
}

/** Extracts member reference from POS `orders.note` (e.g. `"ราคาป้าย ฿200 → รับจริง ฿180 · สมาชิก 0812345678"`). */
export function extractMemberFromNote(
  note: string | null | undefined,
): { raw: string; name: string | null; phone: string | null } | null {
  if (typeof note !== "string" || !note.trim()) return null;
  const match = note.match(/สมาชิก[ \t]+(JAGUARSPK\|M\|[^·|\n\r]+|[^·|\n\r]+)/iu);
  if (!match) return null;
  const raw = match[1].trim();
  if (!raw || isSixDigitPin(raw)) return null;
  const phone = cleanDigitsPhone(raw);
  if (phone) {
    return { raw, name: null, phone };
  }
  return { raw, name: raw, phone: null };
}

/** Builds a safe PNG filename for a given order code (bounded well under 255 bytes). */
export function buildSlipFilename(orderCode: string): string {
  const cleaned = String(orderCode ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/g, "");
  return `JAGUAR-VIP-SLIP-${cleaned || "ORDER"}.png`;
}

/**
 * Computes bounded Canvas 2D portrait height in `[1200, 2150]` px so slips fit mobile screens,
 * stay well below iOS Safari's canvas pixel ceiling, and never clip content.
 */
export function computeSlipCanvasHeight(itemCount: number, hasMemberStamps: boolean): number {
  const safeCount = sanitizeNonNegInt(itemCount);
  const shown = Math.max(1, Math.min(safeCount, SLIP_MAX_VISIBLE_ITEMS));
  const hasOverflow = safeCount > SLIP_MAX_VISIBLE_ITEMS;
  const baseChrome = 920;
  const rowsHeight = shown * 58 + (hasOverflow ? 46 : 0);
  const stampsHeight = hasMemberStamps ? 204 : 0;
  const raw = baseChrome + rowsHeight + stampsHeight;
  return Math.min(SLIP_MAX_HEIGHT, Math.max(SLIP_MIN_HEIGHT, raw));
}

/** Pure converter from an `OrderView` (or `PosSaleResult`) + optional extras into `VipSlipCardData`. */
export function orderViewToVipSlipData(order: OrderView, extras?: OrderToVipSlipExtras): VipSlipCardData {
  const rawItems = Array.isArray(order?.items) ? order.items : [];
  const items: OrderLine[] = rawItems
    .filter((line): line is OrderLine => Boolean(line && typeof line === "object"))
    .map((line, idx) => ({
      id: String(line.id ?? `item-${idx + 1}`),
      name: String(line.name ?? "สินค้า").trim() || "สินค้า",
      qty: Math.max(1, sanitizeNonNegInt(line.qty)),
      price: sanitizeNonNegInt(line.price),
    }));

  const total = sanitizeNonNegInt(order?.total);
  const computedListTotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const hasExplicitList =
    typeof extras?.listTotal === "number" && Number.isFinite(extras.listTotal) && extras.listTotal >= 0;
  const listTotal = hasExplicitList
    ? Math.floor(extras.listTotal as number)
    : items.length > 0
      ? computedListTotal
      : total;

  const hasExplicitDiscount =
    typeof extras?.discount === "number" && Number.isFinite(extras.discount) && extras.discount >= 0;
  const discount = hasExplicitDiscount
    ? Math.floor(extras.discount as number)
    : Math.max(0, listTotal - total);
  const surcharge = discount > 0 ? 0 : Math.max(0, total - listTotal);

  const paymentMethod = detectSlipPaymentMethod(order?.area, extras?.paymentMethod);

  let cashReceived: number | undefined;
  let changeDue: number | undefined;
  if (
    paymentMethod === "cash" &&
    typeof extras?.cashReceived === "number" &&
    Number.isFinite(extras.cashReceived) &&
    extras.cashReceived >= 0
  ) {
    cashReceived = Math.floor(extras.cashReceived);
    const hasExplicitChange =
      typeof extras?.changeDue === "number" && Number.isFinite(extras.changeDue) && extras.changeDue >= 0;
    changeDue = hasExplicitChange ? Math.floor(extras.changeDue as number) : Math.max(0, cashReceived - total);
  }

  const fromNote = extractMemberFromNote(order?.note);
  const snap = extras?.memberSnapshot ?? null;
  const rawExtraCode = typeof extras?.memberCode === "string" ? extras.memberCode.trim() : "";
  const extraCode = isSixDigitPin(rawExtraCode) ? "" : rawExtraCode;

  let customerName: string | null = null;
  let customerPhone: string | null = null;
  let memberQuery: string | null = null;
  let memberQrKey: string | null = null;
  let kratomPoints: number | null = null;
  let cannabisPoints: number | null = null;

  if (snap) {
    customerPhone = cleanDigitsPhone(snap.phone) ?? null;
    const safeName = [snap.nickname, snap.displayName]
      .map((v) => (typeof v === "string" ? v.trim() : ""))
      .find((v) => v.length > 0 && !isSixDigitPin(v));
    customerName = safeName ?? null;
    const rawQr = (snap.qrKey ?? "").trim();
    memberQrKey = rawQr && !isSixDigitPin(rawQr) ? rawQr : null;
    kratomPoints = clampStampPoints(snap.kratomPoints);
    cannabisPoints = clampStampPoints(snap.cannabisPoints);
    const safeNick = snap.nickname?.trim();
    const safeUserId = snap.userId?.trim();
    memberQuery =
      customerPhone ??
      (safeNick && !isSixDigitPin(safeNick) ? safeNick : null) ??
      (safeUserId && !isSixDigitPin(safeUserId) ? safeUserId : null);
  } else if (extraCode || fromNote) {
    const candidate = extraCode || fromNote?.raw || "";
    const normalizedPhone = cleanDigitsPhone(candidate) ?? fromNote?.phone ?? null;
    customerPhone = normalizedPhone;
    customerName = normalizedPhone ? (fromNote?.name ?? null) : (candidate || null);
    memberQuery = normalizedPhone ?? (candidate || null);
  }

  return {
    orderCode:
      stripControlChars(String(order?.orderCode ?? ""))
        .replace(/\s+/g, " ")
        .trim() || "SPK-VIP",
    createdAt: String(order?.createdAt ?? "").trim() || new Date().toISOString(),
    items,
    listTotal,
    total,
    discount,
    surcharge,
    paymentMethod,
    cashReceived,
    changeDue,
    staffLabel: order?.staffLabel?.trim() || null,
    note: order?.note?.trim() || null,
    customerName,
    customerPhone,
    memberQuery,
    memberQrKey,
    kratomPoints,
    cannabisPoints,
    earnedStamps: (() => {
      const e = computePosEarnedStamps(items, total);
      return e.kratomStamps + e.cannabisStamps;
    })(),
  };
}

// ── Browser Canvas 2D Helpers ────────────────────────────────────────────

const DISPLAY_FONT = '"Kanit", "Prompt", "IBM Plex Sans Thai", sans-serif';
const BODY_FONT = '"Prompt", "IBM Plex Sans Thai", "Kanit", sans-serif';
const MONO_FONT = '"JetBrains Mono", "Kanit", monospace';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, radius);
    return;
  }
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImage(src: string, timeoutMs = 4500): Promise<HTMLImageElement | null> {
  if (typeof Image === "undefined" || !src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    if (!src.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => finish(img.naturalWidth > 0 ? img : null);
    img.onerror = () => finish(null);
    img.src = src;
  });
}

async function ensureCanvasFontsLoaded(timeoutMs = 2500): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const work = Promise.allSettled([
    document.fonts.ready,
    document.fonts.load('900 italic 42px "Kanit"'),
    document.fonts.load('700 28px "Kanit"'),
    document.fonts.load('600 26px "Prompt"'),
    document.fonts.load('800 32px "JetBrains Mono"'),
  ]);
  let timer: number | undefined;
  const guard = new Promise<void>((resolve) => {
    timer = window.setTimeout(resolve, timeoutMs);
  });
  try {
    await Promise.race([work, guard]);
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

function truncateTextToWidth(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = "…";
  const ellipsisW = ctx.measureText(ellipsis).width;
  if (maxWidth <= ellipsisW) return ellipsis;
  const chars = Array.from(text);
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = chars.slice(0, mid).join("");
    if (ctx.measureText(candidate).width + ellipsisW <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return chars.slice(0, Math.max(1, lo)).join("") + ellipsis;
}

function formatBangkokTimestamp(iso: string): string {
  const dt = new Date(iso);
  const safe = Number.isNaN(dt.getTime()) ? new Date() : dt;
  try {
    return new Intl.DateTimeFormat("th-TH", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Bangkok",
    }).format(safe);
  } catch {
    return safe.toLocaleString("th-TH");
  }
}

function paymentBadgeSpec(method: SlipPaymentMethod): {
  label: string;
  bg: string;
  border: string;
  text: string;
} {
  if (method === "cash") {
    return {
      label: "ชำระเงินสด",
      bg: "rgba(16, 185, 129, 0.2)",
      border: "rgba(52, 211, 153, 0.65)",
      text: "#6ee7b7",
    };
  }
  if (method === "qr") {
    return {
      label: "โอน / QR",
      bg: "rgba(14, 165, 233, 0.2)",
      border: "rgba(56, 189, 248, 0.65)",
      text: "#7dd3fc",
    };
  }
  return {
    label: "ส่งดึก 24 ชม.",
    bg: "rgba(245, 158, 11, 0.2)",
    border: "rgba(251, 191, 36, 0.65)",
    text: "#fde68a",
  };
}

/**
 * Renders a crisp 1080px Street-Luxury Emerald-Obsidian & Brushed-Gold VIP Customer Slip Card PNG
 * using pure client-side HTML5 Canvas 2D + `qrcode`.
 */
export async function renderVipSlipCardPng(data: VipSlipCardData): Promise<RenderedVipSlip> {
  if (typeof document === "undefined") {
    throw new Error("ฟังก์ชันสร้างการ์ดสลิป PNG ใช้งานได้เฉพาะบนเบราว์เซอร์");
  }

  await ensureCanvasFontsLoaded(2500);

  const hasMemberStamps = data.kratomPoints != null || data.cannabisPoints != null;
  const kratomPts = clampStampPoints(data.kratomPoints) ?? 0;
  const cannabisPts = clampStampPoints(data.cannabisPoints) ?? 0;
  const primaryKind: "kratom" | "cannabis" = kratomPts >= cannabisPts ? "kratom" : "cannabis";
  const primaryPts = primaryKind === "kratom" ? kratomPts : cannabisPts;
  const secondaryPts = primaryKind === "kratom" ? cannabisPts : kratomPts;

  const W = SLIP_CANVAS_WIDTH;
  const H = computeSlipCanvasHeight(data.items.length, hasMemberStamps);

  // Build QR code data URL via dynamic import so pure helpers stay zero-DOM/Node-testable.
  const qrTarget = data.memberQrKey ? qrPayload(data.memberQrKey) : LINE_URL;
  let qrDataUrl: string | null = null;
  try {
    const mod = await import("qrcode");
    qrDataUrl = await mod.default.toDataURL(qrTarget, {
      margin: 1,
      width: 260,
      errorCorrectionLevel: "M",
      color: { dark: "#07140d", light: "#ffffff" },
    });
  } catch {
    qrDataUrl = null;
  }

  // Load brand & stamp images resiliently (null on error/timeout — never aborts slip export).
  const stampUrls: string[] = [];
  if (hasMemberStamps) {
    stampUrls.push(
      "/ui/street-emerald-2026/stamps/stamp-stamped-emerald.png",
      "/ui/street-emerald-2026/stamps/stamp-free-10-street.png",
    );
    for (let slot = 1; slot <= 9; slot++) {
      if (slot > primaryPts) {
        stampUrls.push(`/ui/street-emerald-2026/stamps/stamp-${String(slot).padStart(2, "0")}-street.png`);
      }
    }
  }

  const [logoImg, emblemImg, crownImg, rewardImg, qrImg, ...stampImgs] = await Promise.all([
    loadImage("/brand/logo-hd-2026/jaguar_spk_logo_navbar_512.png"),
    loadImage("/brand/jaguar-spk-brand-id-2026-emblem.png"),
    loadImage("/brand/v4/png/128/crown-vip.png"),
    loadImage("/brand/v4/png/128/reward-gift.png"),
    qrDataUrl ? loadImage(qrDataUrl) : Promise.resolve(null),
    ...stampUrls.map((u) => loadImage(u)),
  ]);

  const stampImgMap = new Map<string, HTMLImageElement | null>();
  stampUrls.forEach((u, idx) => stampImgMap.set(u, stampImgs[idx] ?? null));

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("เบราว์เซอร์ไม่รองรับการวาดการ์ดสลิป Canvas 2D");
  }

  // ── 1. Street-Luxury Emerald-Obsidian Backdrop ──
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#04130b");
  bgGrad.addColorStop(0.35, "#092115");
  bgGrad.addColorStop(0.72, "#070e0b");
  bgGrad.addColorStop(1, "#181206");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle emerald spotlight (top-left) + warm brushed-gold radial glow (bottom-right)
  const emGlow = ctx.createRadialGradient(180, 160, 20, 180, 160, 560);
  emGlow.addColorStop(0, "rgba(16, 185, 129, 0.22)");
  emGlow.addColorStop(1, "rgba(16, 185, 129, 0)");
  ctx.fillStyle = emGlow;
  ctx.fillRect(0, 0, W, H);

  const goldGlow = ctx.createRadialGradient(W - 140, H - 220, 20, W - 140, H - 220, 560);
  goldGlow.addColorStop(0, "rgba(245, 158, 11, 0.16)");
  goldGlow.addColorStop(1, "rgba(245, 158, 11, 0)");
  ctx.fillStyle = goldGlow;
  ctx.fillRect(0, 0, W, H);

  // Subtle diagonal luxury pinstripes
  ctx.save();
  ctx.strokeStyle = "rgba(216, 183, 94, 0.032)";
  ctx.lineWidth = 1;
  for (let offset = -H; offset < W + H; offset += 42) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + H * 0.55, H);
    ctx.stroke();
  }
  ctx.restore();

  // Watermark Emblem centered behind receipt
  if (emblemImg) {
    ctx.save();
    ctx.globalAlpha = 0.065;
    const wmSize = 540;
    ctx.drawImage(emblemImg, (W - wmSize) / 2, Math.round(H * 0.28), wmSize, wmSize);
    ctx.restore();
  }

  // ── 2. Double Brushed-Gold Frame & Corner L-Brackets ──
  const goldStroke = ctx.createLinearGradient(28, 28, W - 28, H - 28);
  goldStroke.addColorStop(0, "#fef08a");
  goldStroke.addColorStop(0.3, "#d8b75e");
  goldStroke.addColorStop(0.65, "#926e1d");
  goldStroke.addColorStop(1, "#fbbf24");

  ctx.save();
  roundRectPath(ctx, 26, 26, W - 52, H - 52, 30);
  ctx.strokeStyle = goldStroke;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  roundRectPath(ctx, 40, 40, W - 80, H - 80, 22);
  ctx.strokeStyle = "rgba(251, 191, 36, 0.28)";
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // 4 Brushed-Gold Corner L-Brackets
  const drawBracket = (bx: number, by: number, dx: number, dy: number) => {
    ctx.beginPath();
    ctx.moveTo(bx + dx * 42, by);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx, by + dy * 42);
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.stroke();
  };
  drawBracket(54, 54, 1, 1);
  drawBracket(W - 54, 54, -1, 1);
  drawBracket(54, H - 54, 1, -1);
  drawBracket(W - 54, H - 54, -1, -1);
  ctx.restore();

  const padX = 68;
  const contentW = W - padX * 2; // 944px
  let y = 66;

  // ── 3. Header Block ──
  if (logoImg) {
    const logoScale = Math.min(
      240 / Math.max(1, logoImg.naturalWidth),
      92 / Math.max(1, logoImg.naturalHeight),
      1,
    );
    const logoW = Math.round(logoImg.naturalWidth * logoScale);
    const logoH = Math.round(logoImg.naturalHeight * logoScale);
    ctx.drawImage(logoImg, padX, y, logoW, logoH);
  } else {
    ctx.fillStyle = "#fde68a";
    ctx.font = `900 italic 42px ${DISPLAY_FONT}`;
    ctx.textBaseline = "top";
    ctx.fillText("JAGUAR SPK", padX, y + 14);
  }

  // Right gold pill "สลิปลูกค้า VIP"
  ctx.save();
  const pillText = "สลิปลูกค้า VIP";
  ctx.font = `800 22px ${DISPLAY_FONT}`;
  const pillW = Math.max(198, Math.ceil(ctx.measureText(pillText).width + 44));
  const pillX = padX + contentW - pillW;
  const pillGrad = ctx.createLinearGradient(pillX, y, pillX + pillW, y + 40);
  pillGrad.addColorStop(0, "#fde68a");
  pillGrad.addColorStop(0.5, "#f59e0b");
  pillGrad.addColorStop(1, "#d97706");
  roundRectPath(ctx, pillX, y + 2, pillW, 40, 20);
  ctx.fillStyle = pillGrad;
  ctx.fill();
  ctx.fillStyle = "#08140d";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pillText, pillX + pillW / 2, y + 23);

  // Order code + Bangkok timestamp right-aligned below gold pill
  const safeOrderCode =
    stripControlChars(String(data.orderCode ?? ""))
      .replace(/\s+/g, " ")
      .trim() || "SPK-VIP";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#fef3c7";
  ctx.font = `800 32px ${MONO_FONT}`;
  ctx.fillText(truncateTextToWidth(ctx, `#${safeOrderCode}`, contentW - 260), padX + contentW, y + 50);

  ctx.fillStyle = "#9caea4";
  ctx.font = `500 20px ${BODY_FONT}`;
  ctx.fillText(formatBangkokTimestamp(data.createdAt), padX + contentW, y + 90);
  ctx.restore();

  // Shop subtitle beneath logo
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#6ee7b7";
  ctx.font = `700 21px ${BODY_FONT}`;
  ctx.fillText("JAGUAR SPK · ซอยบุญศิริ 6 · เปิด 24 ชม.", padX, y + 96);
  ctx.restore();

  y += 134;

  // Gold hairline divider
  const divGrad = ctx.createLinearGradient(padX, y, padX + contentW, y);
  divGrad.addColorStop(0, "rgba(251, 191, 36, 0.1)");
  divGrad.addColorStop(0.5, "rgba(251, 191, 36, 0.55)");
  divGrad.addColorStop(1, "rgba(251, 191, 36, 0.1)");
  ctx.strokeStyle = divGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(padX + contentW, y);
  ctx.stroke();

  y += 18;

  // ── 4. Customer VIP Banner ──
  const bannerH = 92;
  ctx.save();
  roundRectPath(ctx, padX, y, contentW, bannerH, 20);
  const bannerBg = ctx.createLinearGradient(padX, y, padX + contentW, y + bannerH);
  bannerBg.addColorStop(0, "rgba(14, 42, 27, 0.88)");
  bannerBg.addColorStop(1, "rgba(28, 23, 10, 0.88)");
  ctx.fillStyle = bannerBg;
  ctx.fill();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Crown medallion
  const medX = padX + 18;
  const medY = y + 16;
  const medS = 60;
  ctx.beginPath();
  ctx.arc(medX + medS / 2, medY + medS / 2, medS / 2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.fill();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.85)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  if (crownImg) {
    ctx.drawImage(crownImg, medX + 8, medY + 8, medS - 16, medS - 16);
  } else {
    ctx.save();
    ctx.fillStyle = "#fde68a";
    ctx.font = `900 20px ${DISPLAY_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("VIP", medX + medS / 2, medY + medS / 2 + 1);
    ctx.restore();
  }

  // Payment badge pill on right
  const payBadge = paymentBadgeSpec(data.paymentMethod);
  ctx.font = `700 21px ${BODY_FONT}`;
  const payBadgeW = Math.max(150, Math.ceil(ctx.measureText(payBadge.label).width + 36));
  const payBadgeX = padX + contentW - payBadgeW - 18;
  const payBadgeY = y + (bannerH - 42) / 2;
  roundRectPath(ctx, payBadgeX, payBadgeY, payBadgeW, 42, 21);
  ctx.fillStyle = payBadge.bg;
  ctx.fill();
  ctx.strokeStyle = payBadge.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = payBadge.text;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(payBadge.label, payBadgeX + payBadgeW / 2, payBadgeY + 22);

  // Customer name & phone
  const formattedPhone = formatSlipPhone(data.customerPhone);
  const displayCustomer = data.customerName
    ? data.customerName
    : formattedPhone
      ? `สมาชิก ${formattedPhone}`
      : "ลูกค้า VIP หน้าร้าน";
  const subCustomer =
    data.customerName && formattedPhone
      ? `โทร ${formattedPhone} · สมาชิก JAGUAR SPK`
      : data.memberQrKey
        ? "สมาชิกสะสมแต้ม JAGUAR SPK"
        : "สะสมครบ 10 แต้ม แถมฟรี 1 ชิ้น";

  const textStartX = medX + medS + 16;
  const maxCustW = payBadgeX - textStartX - 16;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#fef3c7";
  ctx.font = `800 28px ${DISPLAY_FONT}`;
  ctx.fillText(truncateTextToWidth(ctx, displayCustomer, maxCustW), textStartX, y + 17);

  ctx.fillStyle = "#a7f3d0";
  ctx.font = `500 19px ${BODY_FONT}`;
  ctx.fillText(truncateTextToWidth(ctx, subCustomer, maxCustW), textStartX, y + 57);
  ctx.restore();

  y += bannerH + 18;

  // ── 5. Itemized Receipt Table ──
  const visibleItems = data.items.slice(0, SLIP_MAX_VISIBLE_ITEMS);
  const overflowCount = Math.max(0, data.items.length - SLIP_MAX_VISIBLE_ITEMS);
  const rowCount = Math.max(1, visibleItems.length);
  const rowH = 56;
  const overflowH = overflowCount > 0 ? 44 : 0;
  const tableHeaderH = 48;
  const tablePadB = 14;
  const tableH = tableHeaderH + rowCount * rowH + overflowH + tablePadB;

  ctx.save();
  roundRectPath(ctx, padX, y, contentW, tableH, 20);
  ctx.fillStyle = "rgba(4, 12, 8, 0.58)";
  ctx.fill();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.24)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Table header strip
  roundRectPath(ctx, padX, y, contentW, tableHeaderH, 20);
  ctx.fillStyle = "rgba(251, 191, 36, 0.09)";
  ctx.fill();

  const colNameX = padX + 24;
  const colQtyX = padX + contentW - 210;
  const colPriceX = padX + contentW - 24;

  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fde68a";
  ctx.font = `700 20px ${BODY_FONT}`;
  ctx.textAlign = "left";
  ctx.fillText("รายการสินค้า", colNameX, y + tableHeaderH / 2);
  ctx.textAlign = "center";
  ctx.fillText("จำนวน", colQtyX, y + tableHeaderH / 2);
  ctx.textAlign = "right";
  ctx.fillText("ยอดรวม", colPriceX, y + tableHeaderH / 2);

  let rowY = y + tableHeaderH;
  if (visibleItems.length === 0) {
    ctx.fillStyle = "#94a3b8";
    ctx.font = `500 22px ${BODY_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("รายการขายหน้าร้าน", padX + contentW / 2, rowY + rowH / 2);
    rowY += rowH;
  } else {
    visibleItems.forEach((item, idx) => {
      if (idx > 0) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padX + 20, rowY);
        ctx.lineTo(padX + contentW - 20, rowY);
        ctx.stroke();
      }
      const cy = rowY + rowH / 2;
      const maxNameW = colQtyX - colNameX - 48;

      ctx.textAlign = "left";
      ctx.fillStyle = "#f4f8f6";
      ctx.font = `600 24px ${BODY_FONT}`;
      ctx.fillText(truncateTextToWidth(ctx, item.name, maxNameW), colNameX, cy);

      ctx.textAlign = "center";
      ctx.fillStyle = "#a7f3d0";
      ctx.font = `700 23px ${MONO_FONT}`;
      ctx.fillText(`×${item.qty}`, colQtyX, cy);

      ctx.textAlign = "right";
      ctx.fillStyle = "#fef3c7";
      ctx.font = `700 24px ${MONO_FONT}`;
      ctx.fillText(`฿${(item.price * item.qty).toLocaleString("th-TH")}`, colPriceX, cy);

      rowY += rowH;
    });
  }

  if (overflowCount > 0) {
    ctx.strokeStyle = "rgba(251, 191, 36, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX + 20, rowY);
    ctx.lineTo(padX + contentW - 20, rowY);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#fbbf24";
    ctx.font = `700 20px ${BODY_FONT}`;
    ctx.fillText(`+ อีก ${overflowCount} รายการในบิลนี้`, padX + contentW / 2, rowY + overflowH / 2);
  }
  ctx.restore();

  y += tableH + 18;

  // ── 6. Totals, Discount, Cash & Earned Stamps Box ──
  const showPriceAdjust = data.discount > 0 || data.surcharge > 0;
  const showCash = data.paymentMethod === "cash" && data.cashReceived !== undefined;
  const showEarned = data.earnedStamps > 0;

  let totalsBoxH = 104;
  if (showPriceAdjust) totalsBoxH += 64;
  if (showCash) totalsBoxH += 40;
  if (showEarned) totalsBoxH += 52;

  ctx.save();
  roundRectPath(ctx, padX, y, contentW, totalsBoxH, 22);
  const totGrad = ctx.createLinearGradient(padX, y, padX + contentW, y + totalsBoxH);
  totGrad.addColorStop(0, "rgba(10, 35, 22, 0.92)");
  totGrad.addColorStop(0.6, "rgba(11, 24, 18, 0.92)");
  totGrad.addColorStop(1, "rgba(33, 25, 8, 0.92)");
  ctx.fillStyle = totGrad;
  ctx.fill();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();

  let ty = y + 22;
  ctx.textBaseline = "middle";

  if (showPriceAdjust) {
    ctx.font = `500 21px ${BODY_FONT}`;
    ctx.textAlign = "left";
    ctx.fillStyle = "#9caea4";
    ctx.fillText("ราคาป้ายรวม", padX + 24, ty + 10);
    ctx.textAlign = "right";
    ctx.font = `700 22px ${MONO_FONT}`;
    ctx.fillText(`฿${data.listTotal.toLocaleString("th-TH")}`, padX + contentW - 24, ty + 10);
    ty += 30;

    if (data.discount > 0) {
      ctx.font = `700 21px ${BODY_FONT}`;
      ctx.textAlign = "left";
      ctx.fillStyle = "#34d399";
      ctx.fillText("ส่วนลดพิเศษ VIP", padX + 24, ty + 10);
      ctx.textAlign = "right";
      ctx.font = `800 22px ${MONO_FONT}`;
      ctx.fillText(`-฿${data.discount.toLocaleString("th-TH")}`, padX + contentW - 24, ty + 10);
    } else if (data.surcharge > 0) {
      ctx.font = `700 21px ${BODY_FONT}`;
      ctx.textAlign = "left";
      ctx.fillStyle = "#fbbf24";
      ctx.fillText("ปรับยอดเพิ่มเติม", padX + 24, ty + 10);
      ctx.textAlign = "right";
      ctx.font = `800 22px ${MONO_FONT}`;
      ctx.fillText(`+฿${data.surcharge.toLocaleString("th-TH")}`, padX + contentW - 24, ty + 10);
    }
    ty += 34;
  }

  // Hero Net Total Row
  ctx.textAlign = "left";
  ctx.fillStyle = "#fef3c7";
  ctx.font = `800 30px ${DISPLAY_FONT}`;
  ctx.fillText("ยอดสุทธิ", padX + 24, ty + 28);

  const heroNumGrad = ctx.createLinearGradient(padX + contentW - 320, ty, padX + contentW, ty + 58);
  heroNumGrad.addColorStop(0, "#fef08a");
  heroNumGrad.addColorStop(0.5, "#fbbf24");
  heroNumGrad.addColorStop(1, "#f59e0b");
  ctx.textAlign = "right";
  ctx.fillStyle = heroNumGrad;
  ctx.font = `800 56px ${MONO_FONT}`;
  ctx.fillText(`฿${data.total.toLocaleString("th-TH")}`, padX + contentW - 24, ty + 28);
  ty += 66;

  if (showCash) {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX + 24, ty - 4);
    ctx.lineTo(padX + contentW - 24, ty - 4);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#cbd5e1";
    ctx.font = `600 21px ${BODY_FONT}`;
    ctx.fillText(`รับเงินสด ฿${(data.cashReceived ?? 0).toLocaleString("th-TH")}`, padX + 24, ty + 18);

    ctx.textAlign = "right";
    ctx.fillStyle = "#6ee7b7";
    ctx.font = `800 22px ${MONO_FONT}`;
    ctx.fillText(`เงินทอน ฿${(data.changeDue ?? 0).toLocaleString("th-TH")}`, padX + contentW - 24, ty + 18);
    ty += 40;
  }

  if (showEarned) {
    const earnedText = `บิลนี้สะสมได้ +${data.earnedStamps.toLocaleString("th-TH")} แต้ม (น้ำ 1 ขวด / กัญชา 1 ถุง = 1 แต้ม)`;
    roundRectPath(ctx, padX + 24, ty + 2, contentW - 48, 38, 12);
    ctx.fillStyle = "rgba(16, 185, 129, 0.16)";
    ctx.fill();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.45)";
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#a7f3d0";
    ctx.font = `700 20px ${BODY_FONT}`;
    ctx.fillText(earnedText, padX + contentW / 2, ty + 21);
  }
  ctx.restore();

  y += totalsBoxH + 18;

  // ── 7. 10-Coin VIP Stamp Card Progress Strip (when member balances exist) ──
  if (hasMemberStamps) {
    const stripH = 186;
    ctx.save();
    roundRectPath(ctx, padX, y, contentW, stripH, 22);
    const stripBg = ctx.createLinearGradient(padX, y, padX + contentW, y + stripH);
    stripBg.addColorStop(0, "rgba(7, 31, 19, 0.92)");
    stripBg.addColorStop(1, "rgba(20, 18, 8, 0.92)");
    ctx.fillStyle = stripBg;
    ctx.fill();
    ctx.strokeStyle = "rgba(251, 191, 36, 0.42)";
    ctx.lineWidth = 1.75;
    ctx.stroke();

    const kindTitle = primaryKind === "kratom" ? "บัตรสะสมแต้มน้ำกระท่อม" : "บัตรสะสมแต้มดอกกัญชา";
    const otherTitle = primaryKind === "kratom" ? "ดอกกัญชา" : "น้ำกระท่อม";
    const isReady = primaryPts >= STAMP_GOAL;

    // Header row of stamp strip
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = "#fef3c7";
    ctx.font = `800 24px ${DISPLAY_FONT}`;
    ctx.fillText(`${kindTitle}  ${primaryPts}/${STAMP_GOAL}`, padX + 24, y + 32);

    const statusLabel = isReady
      ? "ครบ 10 แต้ม! พร้อมแลกฟรี 1 ชิ้น"
      : `ขาดอีก ${STAMP_GOAL - primaryPts} แต้ม รับฟรี 1 ชิ้น`;
    ctx.font = `700 19px ${BODY_FONT}`;
    const stPillW = Math.ceil(ctx.measureText(statusLabel).width + 32);
    const stPillX = padX + contentW - stPillW - 20;
    roundRectPath(ctx, stPillX, y + 14, stPillW, 34, 17);
    ctx.fillStyle = isReady ? "rgba(245, 158, 11, 0.28)" : "rgba(16, 185, 129, 0.22)";
    ctx.fill();
    ctx.strokeStyle = isReady ? "rgba(251, 191, 36, 0.85)" : "rgba(52, 211, 153, 0.65)";
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = isReady ? "#fde68a" : "#6ee7b7";
    ctx.fillText(statusLabel, stPillX + stPillW / 2, y + 31);

    // 10 Coin Slots
    const slotSize = 78;
    const slotGap = 12;
    const totalRowW = 10 * slotSize + 9 * slotGap; // 888px inside 944px
    const startX = padX + Math.round((contentW - totalRowW) / 2);
    const coinY = y + 62;

    const filledImg = stampImgMap.get("/ui/street-emerald-2026/stamps/stamp-stamped-emerald.png") ?? null;
    const freeImg = stampImgMap.get("/ui/street-emerald-2026/stamps/stamp-free-10-street.png") ?? null;

    for (let slot = 1; slot <= STAMP_GOAL; slot++) {
      const cx = startX + (slot - 1) * (slotSize + slotGap);
      const isFilled = slot <= primaryPts;
      const isTenth = slot === STAMP_GOAL;

      const slotImg = isTenth
        ? freeImg
        : isFilled
          ? filledImg
          : (stampImgMap.get(`/ui/street-emerald-2026/stamps/stamp-${String(slot).padStart(2, "0")}-street.png`) ??
            null);

      if (slotImg) {
        ctx.save();
        if (!isFilled && !isTenth) {
          ctx.globalAlpha = 0.5;
        }
        ctx.drawImage(slotImg, cx, coinY, slotSize, slotSize);
        ctx.restore();
        if (isTenth && isFilled) {
          ctx.beginPath();
          ctx.arc(cx + slotSize / 2, coinY + slotSize / 2, slotSize / 2 + 2, 0, Math.PI * 2);
          ctx.strokeStyle = "#fde68a";
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      } else {
        // Resilient crisp vector coin fallback if PNG didn't load
        const r = slotSize / 2 - 2;
        const midX = cx + slotSize / 2;
        const midY = coinY + slotSize / 2;
        ctx.beginPath();
        ctx.arc(midX, midY, r, 0, Math.PI * 2);
        ctx.fillStyle = isTenth
          ? isFilled
            ? "#f59e0b"
            : "rgba(245, 158, 11, 0.2)"
          : isFilled
            ? "#059669"
            : "rgba(255, 255, 255, 0.08)";
        ctx.fill();
        ctx.strokeStyle = isTenth ? "#fde68a" : isFilled ? "#34d399" : "rgba(255, 255, 255, 0.22)";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isFilled ? "#ffffff" : "#9caea4";
        ctx.font = `800 ${isTenth ? 18 : 22}px ${MONO_FONT}`;
        ctx.fillText(isTenth ? "ฟรี" : String(slot), midX, midY + 1);
      }
    }

    // Secondary card caption
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#9caea4";
    ctx.font = `600 18px ${BODY_FONT}`;
    const secondaryNote =
      secondaryPts > 0
        ? `อีกบัตรคงเหลือ: ${otherTitle} ${secondaryPts}/${STAMP_GOAL} แต้ม`
        : "น้ำ 1 ขวด / กัญชา 1 ถุง = 1 แต้ม · ครบ 10 ฟรี 1";
    ctx.fillText(secondaryNote, padX + 24, y + stripH - 22);

    if (rewardImg && isReady) {
      ctx.drawImage(rewardImg, padX + contentW - 44, y + stripH - 36, 26, 26);
    }
    ctx.restore();

    y += stripH + 18;
  }

  // ── 8. Footer + Scannable QR Code (Anchored cleanly to bottom inside frame) ──
  const footerH = 182;
  const footerY = Math.max(y, H - 56 - footerH);

  ctx.save();
  roundRectPath(ctx, padX, footerY, contentW, footerH, 22);
  ctx.fillStyle = "rgba(4, 14, 9, 0.72)";
  ctx.fill();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.28)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Right QR card
  const qrBoxSize = 142;
  const qrBoxX = padX + contentW - qrBoxSize - 20;
  const qrBoxY = footerY + 12;
  roundRectPath(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 16);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#d8b75e";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (qrImg) {
    ctx.drawImage(qrImg, qrBoxX + 7, qrBoxY + 7, qrBoxSize - 14, qrBoxSize - 14);
  } else {
    ctx.fillStyle = "#0b1310";
    ctx.font = `700 16px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(LINE_ID, qrBoxX + qrBoxSize / 2, qrBoxY + qrBoxSize / 2);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#fde68a";
  ctx.font = `700 16px ${BODY_FONT}`;
  ctx.fillText(data.memberQrKey ? "สแกนบัตรสมาชิก VIP" : "สแกนแอดไลน์สั่งดึก", qrBoxX + qrBoxSize / 2, qrBoxY + qrBoxSize + 6);

  // Left footer copy
  const leftMaxW = qrBoxX - (padX + 24) - 20;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#fde68a";
  ctx.font = `800 26px ${DISPLAY_FONT}`;
  ctx.fillText(truncateTextToWidth(ctx, "ขอบคุณที่อุดหนุน JAGUAR SPK", leftMaxW), padX + 24, footerY + 22);

  ctx.fillStyle = "#a7f3d0";
  ctx.font = `600 20px ${BODY_FONT}`;
  ctx.fillText(
    truncateTextToWidth(ctx, "ส่งฟรีเมื่อครบ ฿150 · บริการ 24 ชม. ซอยบุญศิริ 6", leftMaxW),
    padX + 24,
    footerY + 62,
  );

  ctx.fillStyle = "#f4f8f6";
  ctx.font = `700 21px ${MONO_FONT}`;
  ctx.fillText(`LINE Official: ${LINE_ID}`, padX + 24, footerY + 98);

  if (data.staffLabel) {
    ctx.fillStyle = "#9caea4";
    ctx.font = `500 18px ${BODY_FONT}`;
    ctx.fillText(truncateTextToWidth(ctx, `พนักงานดูแล: ${data.staffLabel}`, leftMaxW), padX + 24, footerY + 134);
  }
  ctx.restore();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error("ไม่สามารถแปลงการ์ดสลิปเป็นไฟล์ PNG ได้"));
      },
      "image/png",
    );
  });

  const dataUrl = canvas.toDataURL("image/png");
  return {
    blob,
    dataUrl,
    width: W,
    height: H,
    filename: buildSlipFilename(data.orderCode),
  };
}

/** Downloads a PNG blob cleanly on iOS Safari, Android Chrome, and Desktop browsers. */
export function downloadPngBlob(blob: Blob, filename: string): void {
  if (typeof document === "undefined" || typeof URL === "undefined") return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Shares a PNG blob via Web Share API when supported, treating `AbortError` silently as `"cancelled"`,
 * and falling back to direct PNG download otherwise.
 */
export async function shareOrDownloadPng(
  blob: Blob,
  filename: string,
  title: string,
  text?: string,
): Promise<{ outcome: "shared" | "downloaded" | "cancelled" }> {
  if (typeof navigator !== "undefined" && typeof File !== "undefined") {
    try {
      const file = new File([blob], filename, { type: "image/png" });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title, text });
        return { outcome: "shared" };
      }
    } catch (err) {
      if ((err as { name?: string } | null)?.name === "AbortError") {
        return { outcome: "cancelled" };
      }
      // Fall through to reliable direct download on non-abort share failures.
    }
  }
  downloadPngBlob(blob, filename);
  return { outcome: "downloaded" };
}

/** Checks whether copying a PNG `ClipboardItem` directly to the OS clipboard is supported. */
export function canCopyPngToClipboard(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.clipboard?.write === "function" &&
    typeof ClipboardItem !== "undefined"
  );
}

/** Copies a PNG blob to the system clipboard for 1-step paste into LINE / Telegram Desktop. */
export async function copyPngToClipboard(blob: Blob): Promise<void> {
  if (!canCopyPngToClipboard()) {
    throw new Error("เบราว์เซอร์นี้ไม่รองรับการคัดลอกรูปภาพโดยตรง");
  }
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}
