import { MENU } from "./catalog.ts";
import type { FeedItem } from "./ledger-api.ts";
import { normalizeJaguarProductName } from "./asset-map.ts";
import { JAGUAR_MINI_ICON_SHORT_NAMES, resolveJaguarMiniIcon } from "./jaguar-mini-icons.ts";

/**
 * JAGUAR SPK — Space-Action Hierarchical Bill Formatter
 *
 * 1. Reduces verbose template & product names into short, memorable labels.
 * 2. Extracts structured hierarchy from any FeedItem (structured or legacy `sub` text):
 *    - Sequential Bill Number (`รายการที่ #N`)
 *    - Operator (`ผู้ทำรายการ`) & Member (`สมาชิก`)
 *    - Payment Group (`เงินสด` vs `เงินโอน` vs `รายจ่าย`)
 *    - Airy Product Lines with 1-to-1 mini-icons
 *    - Clean remarks & price override badges
 */

export interface StructuredBillLine {
  id?: string;
  shortName: string;
  rawName: string;
  qty: number;
  price?: number;
  iconSrc: string;
}

export type BillPaymentGroup = "cash" | "transfer" | "expense";

export interface StructuredBillView {
  billCode: string | null;
  shortHeaderTitle: string;
  paymentGroup: BillPaymentGroup;
  paymentLabel: string;
  paymentSubLabel: string | null;
  actorName: string;
  memberName: string | null;
  vipTag: string | null;
  priceOverrideNote: string | null;
  cleanRemark: string | null;
  lines: StructuredBillLine[];
}

const SHORT_NAME_BY_ID = JAGUAR_MINI_ICON_SHORT_NAMES;

const SHORT_NAME_REPLACERS: readonly [RegExp, string][] = [
  [/น้ำกระท่อม\s*(?:1\s*ลิตร|1L)?\s*สูตรแดง|น้ำกระท่อมฝาแดง\s*1L?/gi, "ฝาแดง 1L"],
  [/น้ำกระท่อม\s*(?:1\s*ลิตร|1L)?\s*สูตรเงิน|น้ำกระท่อมฝาเงิน\s*1L?/gi, "ฝาเงิน 1L"],
  [/น้ำกระท่อม\s*(?:1\s*ลิตร|1L)?\s*สูตรไก่|น้ำกระท่อมฝา(?:ทอง|ไก่)\s*1L?/gi, "ฝาไก่ 1L"],
  [/น้ำตาลสดแท้(?:แช่เย็น)?/gi, "น้ำตาลสด"],
  [/แคปซูลเขียว-?เหลือง/gi, "แคปซูล ข-ย"],
  [/ไซรัปฟาเทค|ฟาเทค\s*ไซรัป/gi, "ฟาเทค"],
  [/บุหรี่\s*กรองทิพย์(?:\s*90)?/gi, "กรองทิพย์"],
  [/บุหรี่\s*Vess\s*แดง/gi, "Vess แดง"],
  [/บุหรี่\s*Vess\s*เขียว/gi, "Vess เขียว"],
  [/บุหรี่\s*Texas\s*ฟ้า/gi, "Texas ฟ้า"],
  [/\s*\([A-Za-z0-9\s.'-]{2,24}\)/g, ""], // strip English parentheticals e.g. "(Moshi)", "(Superboof)"
];

export function shortenBillItemName(rawName: string, id?: string): string {
  if (id && SHORT_NAME_BY_ID[id]) {
    return SHORT_NAME_BY_ID[id];
  }
  let s = normalizeJaguarProductName(String(rawName || "").trim());
  if (!s) return "สินค้า";

  const exactCatalog = MENU.find((m) => m.name === s || (id && m.id === id));
  if (exactCatalog && SHORT_NAME_BY_ID[exactCatalog.id]) {
    return SHORT_NAME_BY_ID[exactCatalog.id];
  }

  for (const [rx, rep] of SHORT_NAME_REPLACERS) {
    s = s.replace(rx, rep);
  }
  s = s.replace(/\s{2,}/g, " ").trim();
  return s.length > 26 ? `${s.slice(0, 25).trim()}…` : s;
}

export function resolveMiniIconForName(rawName: string, id?: string): string {
  return resolveJaguarMiniIcon(rawName, undefined, { context: "bill", id });
}

function parseLineToken(tok: string): StructuredBillLine | null {
  const clean = tok.trim();
  if (!clean) return null;
  const qtyMatch = clean.match(/^(.*?)\s*[×xX]\s*(\d+)\s*$/);
  const rawName = (qtyMatch ? qtyMatch[1] : clean).trim();
  const qty = qtyMatch ? Math.max(1, Number(qtyMatch[2]) || 1) : 1;
  if (!rawName) return null;
  return {
    rawName,
    shortName: shortenBillItemName(rawName),
    qty,
    iconSrc: resolveMiniIconForName(rawName),
  };
}

export function parseStructuredBill(item: FeedItem): StructuredBillView {
  const combined = `${item.label ?? ""} ${item.area ?? ""} ${item.method ?? ""} ${item.sub ?? ""}`.toLowerCase();

  // 1. Payment Group ("เงินสด" vs "เงินโอน" vs "รายจ่าย")
  let paymentGroup: BillPaymentGroup = "cash";
  let paymentLabel = "เงินสด";
  let paymentSubLabel: string | null = null;

  if (item.kind === "expense") {
    paymentGroup = "expense";
    paymentLabel = item.method === "transfer" || combined.includes("พักทุน") || combined.includes("โอน")
      ? "จ่ายโอน"
      : "จ่ายเงินสด";
    paymentSubLabel = item.category ? shortenBillItemName(item.category) : "รายจ่ายร้าน";
  } else if (
    item.src === "slip" ||
    item.method === "qr" ||
    item.method === "transfer" ||
    combined.includes("qr") ||
    combined.includes("โอน") ||
    combined.includes("สลิป")
  ) {
    paymentGroup = "transfer";
    paymentLabel = "เงินโอน";
    paymentSubLabel = item.src === "slip" ? "สลิปธนาคาร" : "QR / ธนาคาร";
  } else {
    paymentGroup = "cash";
    paymentLabel = "เงินสด";
    paymentSubLabel = "รับสดหน้าเคาน์เตอร์";
  }

  // 2. Bill Code & Short Title
  const codeMatch =
    item.orderCode ||
    item.label.match(/SPK-[A-Z0-9]+/i)?.[0]?.toUpperCase() ||
    null;

  const shortHeaderTitle = codeMatch
    ? codeMatch
    : shortenBillItemName(item.label.replace(/^บิล\s+/i, ""));

  // 3. Parse sub segments (`·` separated) for operator, member, price override, remarks & fallback product lines
  const segments = (item.sub ?? "")
    .split("·")
    .map((s) => s.trim())
    .filter(Boolean);

  let actorName = item.staffLabel?.trim() || "";
  let memberName: string | null = null;
  let priceOverrideNote: string | null = null;
  const remarkParts: string[] = [];
  const parsedFallbackLines: StructuredBillLine[] = [];

  for (const seg of segments) {
    if (/^(เคาน์เตอร์|หน้าร้าน|เงินสด|โอน\/?qr|โอน|qr|เดลิเวอรี่)$/i.test(seg)) {
      continue;
    }
    const staffMatch = seg.match(/^โดย\s+(.+)$/);
    if (staffMatch) {
      if (!actorName) actorName = staffMatch[1].trim();
      continue;
    }
    const memberMatch = seg.match(/^สมาชิก\s+(.+)$/);
    if (memberMatch) {
      memberName = memberMatch[1].trim();
      continue;
    }
    if (/ราคาป้าย.*→.*รับจริง/.test(seg)) {
      priceOverrideNote = seg
        .replace("ราคาป้าย", "ป้าย")
        .replace("รับจริง", "รับ")
        .trim();
      continue;
    }

    // Detect product-item segments in `sub` (populate fallback lines if `item.items` absent, always exclude from remarks)
    if (item.kind === "income") {
      const strippedPlus = seg.replace(/\s*\+\d+\s*$/, "");
      const subTokens = strippedPlus.split(",").map((t) => t.trim()).filter(Boolean);
      const looksLikeItems =
        subTokens.length > 0 &&
        subTokens.every(
          (t) =>
            /[×xX]\s*\d+$/.test(t) ||
            MENU.some((m) => t.includes(m.name)) ||
            (item.items?.some((it) => t.includes(it.name)) ?? false) ||
            /1L|1G|3G|ฝาแดง|ฝาเงิน|ฝาไก่|กรองทิพย์|vess|texas|โมชิ|คิง|ไมอามี่|ซุปเปอร์บูฟ|ทริม|แคปซูล|ฟาเทค|น้ำตาลสด|คอมโบ/i.test(
              t,
            ),
        );
      if (looksLikeItems) {
        if (!item.items?.length && parsedFallbackLines.length === 0) {
          for (const tok of subTokens) {
            const pl = parseLineToken(tok);
            if (pl) parsedFallbackLines.push(pl);
          }
        }
        continue;
      }
    }

    remarkParts.push(seg);
  }

  // Also check explicit `item.note` if it has member / price override / human remark
  if (item.note) {
    const noteSegs = item.note.split("·").map((s) => s.trim()).filter(Boolean);
    for (const ns of noteSegs) {
      const mm = ns.match(/^สมาชิก\s+(.+)$/);
      if (mm) {
        if (!memberName) memberName = mm[1].trim();
        continue;
      }
      if (/ราคาป้าย.*→.*รับจริง/.test(ns)) {
        if (!priceOverrideNote) {
          priceOverrideNote = ns.replace("ราคาป้าย", "ป้าย").replace("รับจริง", "รับ").trim();
        }
        continue;
      }
      if (!remarkParts.includes(ns)) {
        remarkParts.push(ns);
      }
    }
  }

  if (!actorName) {
    actorName =
      item.advancedBy?.trim() ||
      (item.src === "telegram" ? "บอท Telegram" : item.src === "slip" ? "สแกนสลิป" : "พนักงานหน้าร้าน");
  }

  // 4. Structured Product Lines
  const lines: StructuredBillLine[] =
    item.items && item.items.length > 0
      ? item.items.map((it) => ({
          id: it.id,
          rawName: it.name,
          shortName: shortenBillItemName(it.name, it.id),
          qty: Math.max(1, Number(it.qty) || 1),
          price: typeof it.price === "number" ? it.price : undefined,
          iconSrc: resolveMiniIconForName(it.name, it.id),
        }))
      : parsedFallbackLines;

  // Deduplicate remarkParts
  const uniqueRemarks = Array.from(new Set(remarkParts)).filter(
    (r) => r && !r.startsWith("โดย ") && !r.startsWith("สมาชิก "),
  );

  return {
    billCode: codeMatch,
    shortHeaderTitle,
    paymentGroup,
    paymentLabel,
    paymentSubLabel,
    actorName,
    memberName,
    vipTag: item.vipTag?.trim() || null,
    priceOverrideNote,
    cleanRemark: uniqueRemarks.length > 0 ? uniqueRemarks.join(" · ") : null,
    lines,
  };
}
