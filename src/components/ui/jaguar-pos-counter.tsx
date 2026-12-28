import { useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  History,
  Landmark,
  Loader2,
  Minus,
  Plus,
  Printer,
  QrCode,
  ReceiptText,
  RotateCcw,
  Search,
  ShoppingCart,
  Stamp,
  Ticket,
  Trash2,
  UserCheck,
  X,
} from "@/components/staff/StaffLucide3DBridge";
import { MoneyBagMiniIcon } from "@/components/ui/transaction-history";
import { shortenBillItemName } from "@/lib/bill-format";
import { COMBO, COMBO_DUO, COMBO_TRIO, LINE_ID } from "@/lib/catalog";
import { useShop } from "@/lib/loyalty";
import { staffSearchMembers, type StaffMemberRow } from "@/lib/loyalty-api";
import {
  staffCreatePosSale,
  staffRecentOrders,
  type OrderLine,
  type OrderView,
  type PosPaymentMethod,
  type PosSaleResult,
} from "@/lib/ops-api";
import { isSixDigitPin } from "@/lib/ops-validators";
import { playSfx } from "@/lib/sfx";
import { announceVoice } from "@/lib/voice";
import { playStaffSound } from "@/lib/staffSound";
import {
  detectSlipPaymentMethod,
  formatSlipPhone,
  orderViewToVipSlipData,
  type VipSlipCardData,
} from "@/lib/vip-slip-card";
import { FintechAmountKeypad } from "@/components/ui/fintech-keypad";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import { THAI_DENOMS, ThaiCashBreakdownStrip, ThaiMoneyIcon } from "@/components/ui/thai-cash";
import { VipSlipModal } from "@/components/ui/vip-slip-modal";
import { fetchStaffStock, getCachedStaffStock, invalidateStaffGroups } from "@/lib/staff-query";
import { BrandStatusBadge } from "@/components/ui/brand-locked-assets";
import { BadgeIcon, GreenYellowChips, badgeIconSrc, productBadgeIconName } from "@/components/ui/badge-icon";
import { BRAND_ASSETS, getPosMiniIcon } from "@/lib/brand-assets";
import { cleanDigitsPhone, cleanMemberNickname, computePosEarnedStamps } from "@/lib/member-helpers";
import { staffRecordPosQuotaCart } from "@/lib/perks-api";
import type { StockRow } from "@/lib/stock.server";
import { DOMAIN_STYLES, PRODUCT_CAT_COLORS } from "@/lib/domain-colors";
import { createPortal } from "react-dom";
import { normalizeJaguarProductName } from "@/lib/asset-map";
import { JaguarIcon3D } from "@/components/ui/jaguar-icon-3d";

type PosCat = "all" | "bottle" | "promo_gy" | "flower" | "smoke" | "addon" | "combo";

type PosProduct = {
  id: string;
  shortCode: string;
  name: string;
  sub: string;
  price: number;
  cat: Exclude<PosCat, "all">;
  image: string;
  inStock: boolean;
  stockQty?: number;
  stockLow?: number;
  /** Underlying items to record in the order line */
  expand?: { id: string; name: string; qty: number; price: number }[];
};

function formatShortCode(index: number): string {
  return `JSPK-${index + 1}`;
}

/** Short visual cue matching each SKU's bespoke mini-icon for instant 0.1s cashier recognition */
const POS_SKU_CUE: Record<string, string> = {
  red: "ฝาแดง · ขวด 1 ลิตร",
  silver: "ฝาเงิน · ขวด 1 ลิตร",
  kai: "ฝาเขียวตราไก่ · เข้มสุด",
  "cap-gy": "แคปซูล 1 แผง",
  "fatech-syrup": "ขวดยาน้ำ · 1 ขวด",
  "set-150-cap2fa1": "แคป 2 แผง + ฟาเทค 1",
  "set-200-cap3fa1": "แคป 3 แผง + ฟาเทค 1",
  king: "ดอกท็อปเชลฟ์ · 1G",
  superboof: "โหลม่วงโปรร้อย · 3G",
  superboof1: "ดอกม่วงคัด · 1G",
  mochi: "ดอกขาวมิ้นต์ · 1G",
  miami: "ดอกเขียวซิตรัส · 1G",
  trim: "ถาดเศษใบทริม · 1G",
  "vess-red": "ซองขาว-แดง",
  "vess-green": "ซองขาว-เขียวมินต์",
  kruengthip: "ซองแดงตราดอกบัวทอง",
  "texas-blue": "ซองขาว-แถบฟ้า",
  "palm-fresh": "ขวดแช่เย็น · มิกเซอร์",
  "combo-150": "น้ำ 1L + โหลดอก",
  "pos-trio-mix": "น้ำ 1L × 3 ขวดคละฝา",
  "combo-120": "น้ำ 1L + ซองดอก 1G",
};

const CAT_TABS: {
  id: PosCat;
  label: string;
  cue: string;
  icon: string;
  gy?: boolean;
}[] = [
  {
    id: "all",
    label: "ทั้งหมด",
    cue: "รวมทุกหมวด",
    icon: BRAND_ASSETS.extra_ops.overview,
  },
  {
    id: "bottle",
    label: "น้ำสมุนไพร",
    cue: "เขียวสดชื่น · ดับกระหาย",
    icon: BRAND_ASSETS.pos_mini.cat_bottle,
  },
  {
    id: "promo_gy",
    label: "โปรเขียว-เหลือง",
    cue: "แคปซูล 50 · ฟาเทค 70 · เซต 150/200",
    icon: BRAND_ASSETS.pos_mini.cat_promo_gy,
    gy: true,
  },
  {
    id: "flower",
    label: "ดอกกัญชา",
    cue: "คัดเกรด 20+ · พรีเมียม",
    icon: BRAND_ASSETS.pos_mini.flower_king_1g,
  },
  {
    id: "smoke",
    label: "บุหรี่",
    cue: "ซองพร้อมหยิบ · แยกชัด",
    icon: BRAND_ASSETS.pos_mini.cat_smoke,
  },
  {
    id: "addon",
    label: "มิกเซอร์",
    cue: "น้ำตาลสดแท้แช่เย็น",
    icon: BRAND_ASSETS.real_icons.ice_palm,
  },
  {
    id: "combo",
    label: "ชุดโปร/คอมโบ",
    cue: "ชุดคุ้ม · ตัดสินใจไว",
    icon: BRAND_ASSETS.real_icons.combo_150,
  },
];

const SECTION_META: Record<
  Exclude<PosCat, "all">,
  {
    title: string;
    icon: string;
    badge: string;
    gy?: boolean;
  }
> = {
  bottle: {
    title: "หมวดน้ำสมุนไพร 1 ลิตร",
    icon: BRAND_ASSETS.pos_mini.cat_bottle,
    badge: "สมุนไพร 1 ลิตร · แยกสีฝาชัดเจน",
  },
  promo_gy: {
    title: "หมวดโปรเขียว-เหลือง (แคปซูล · ฟาเทค · เซตคุ้ม)",
    icon: BRAND_ASSETS.pos_mini.cat_promo_gy,
    badge: "แคปซูล ฿50 · ยาน้ำฟาเทค ฿70 · เซต 150/200",
    gy: true,
  },
  flower: {
    title: "หมวดดอกกัญชาคัดเกรด",
    icon: BRAND_ASSETS.pos_mini.flower_king_1g,
    badge: "ดอกคัดเกรด 20+ · แยกสายพันธุ์ & 3G/1G/ทริม",
  },
  smoke: {
    title: "หมวดบุหรี่ซอง",
    icon: BRAND_ASSETS.pos_mini.cat_smoke,
    badge: "บุหรี่ 20+ · แยกสีซองตรงยี่ห้อจริง",
  },
  addon: {
    title: "หมวดมิกเซอร์",
    icon: BRAND_ASSETS.real_icons.ice_palm,
    badge: "น้ำตาลสดแท้แช่เย็น",
  },
  combo: {
    title: "หมวดชุดคอมโบ & โปรเคาน์เตอร์",
    icon: BRAND_ASSETS.real_icons.combo_150,
    badge: "โปรชุดคุ้ม · ตัดสินใจไว",
  },
};

function posProductImageFor(id: string, cat: Exclude<PosCat, "all">, fallback: string): string {
  if (fallback && fallback.startsWith("/assets/icons/pos_mini/")) return fallback;
  if (!POS_SKU_CUE[id] && fallback) return fallback;
  return getPosMiniIcon(id, cat);
}

function formatShortBangkokTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
      day: "numeric",
      month: "short",
      timeZone: "Asia/Bangkok",
    }).format(dt);
  } catch {
    return "";
  }
}

type ReceiptState = (PosSaleResult & { memberCode?: string }) | null;

type RecentBillEntry =
  | { kind: "session"; receipt: PosSaleResult & { memberCode?: string } }
  | { kind: "order"; order: OrderView };

export interface JaguarPosCounterProps {
  token: string;
  staffName: string;
  search: string;
  onSaleRecorded: () => void;
  onError: (e: unknown) => void;
  setToast: (t: { msg: string; error?: boolean } | null) => void;
  onGoStamp: (memberCode: string) => void;
  recentOrders?: OrderView[];
  workingCapitalBalance?: number;
  /** @deprecated ปิดกะด่วน moved to the ปิดกะ/เงิน tab; kept for call-site compatibility. */
  onOpenShift?: () => void;
  onOpenQuickWorkingCapital?: () => void;
  onOpenLedger?: () => void;
  onManageMenu?: () => void;
}

export function JaguarPosCounter({
  token,
  staffName,
  search,
  onSaleRecorded,
  onError,
  setToast,
  onGoStamp,
  recentOrders,
  workingCapitalBalance,
  onOpenQuickWorkingCapital,
  onOpenLedger,
  onManageMenu,
}: JaguarPosCounterProps) {
  const shop = useShop();
  const [cat, setCat] = useState<PosCat>("all");
  const [ticket, setTicket] = useState<Map<string, { item: PosProduct; qty: number }>>(() => new Map());
  const [payMethod, setPayMethod] = useState<PosPaymentMethod>("cash");
  const [cashInput, setCashInput] = useState("");
  const [cashInputMode, setCashInputMode] = useState<"keypad" | "notes">("keypad");
  const [actualInput, setActualInput] = useState("");
  const [memberCode, setMemberCode] = useState("");
  const [selectedMember, setSelectedMember] = useState<StaffMemberRow | null>(null);
  const [memberOpen, setMemberOpen] = useState(false);
  const [memberResults, setMemberResults] = useState<StaffMemberRow[]>([]);
  const [memberSearching, setMemberSearching] = useState(false);
  const [activeMemberIdx, setActiveMemberIdx] = useState(-1);
  const [busy, setBusy] = useState(false);
  const checkoutLockRef = useRef(false);
  const [receipt, setReceipt] = useState<ReceiptState>(null);
  const [sessionReceipts, setSessionReceipts] = useState<(PosSaleResult & { memberCode?: string })[]>([]);
  const [fallbackRecentOrders, setFallbackRecentOrders] = useState<OrderView[]>([]);
  const [recentOpen, setRecentOpen] = useState(true);
  const [quickTopOpen, setQuickTopOpen] = useState(true);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => new Set());
  const [vipSlipData, setVipSlipData] = useState<VipSlipCardData | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);

  // Staff Quota ("ใช้โควต้าพนักงาน · เลือกได้ว่าจะจ่ายเท่าไหร่") state
  const [quotaMode, setQuotaMode] = useState(false);
  const [quotaEmp, setQuotaEmp] = useState(() =>
    staffName && staffName !== "เจ้าของร้าน" && staffName !== "พนักงานกะ" ? staffName : "นอต",
  );
  const [quotaPayInput, setQuotaPayInput] = useState("0");
  const [quotaPayMethod, setQuotaPayMethod] = useState<"cash" | "qr" | "deduct">("cash");
  const [quotaNote, setQuotaNote] = useState("");
  const [quotaReceipt, setQuotaReceipt] = useState<{
    employeeName: string;
    itemCount: number;
    totalCost: number;
    paidAmount: number;
    payMethod: "cash" | "qr" | "deduct" | null;
    createdAt: string;
  } | null>(null);
  const [stockRows, setStockRows] = useState<StockRow[]>(() => getCachedStaffStock()?.items ?? []);

  const memberBoxRef = useRef<HTMLDivElement | null>(null);
  const memberSeqRef = useRef(0);

  // Hydrate stock costs for accurate 1-tap "ราคาทุน" chip in Staff Quota box.
  useEffect(() => {
    if (!token || stockRows.length > 0) return;
    let cancelled = false;
    void fetchStaffStock(token)
      .then((res) => {
        if (!cancelled && res?.items?.length) setStockRows(res.items);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token, stockRows.length]);

  // Fetch recent orders on mount ONLY when caller didn't pass `recentOrders` (pre-M2 compatibility).
  useEffect(() => {
    if (recentOrders !== undefined || !token) return;
    let cancelled = false;
    void staffRecentOrders({ data: { token, limit: 10 } })
      .then((rows) => {
        if (!cancelled) setFallbackRecentOrders(rows);
      })
      .catch(() => {
        // Non-fatal: recent slips panel still works from local sessionReceipts.
      });
    return () => {
      cancelled = true;
    };
  }, [recentOrders, token]);

  // Close member quick-picker on outside pointer tap or Escape key.
  useEffect(() => {
    if (!memberOpen) {
      setActiveMemberIdx(-1);
      return;
    }
    const onPointerDown = (e: PointerEvent) => {
      if (memberBoxRef.current && !memberBoxRef.current.contains(e.target as Node)) {
        setMemberOpen(false);
        setActiveMemberIdx(-1);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMemberOpen(false);
        setActiveMemberIdx(-1);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [memberOpen]);

  // Debounced Member Quick-Picker & Auto-Card live search (runs when open OR whenever customer name/phone is typed).
  useEffect(() => {
    const q = memberCode.trim();
    if ((!memberOpen && !q) || !token) {
      memberSeqRef.current += 1;
      setMemberSearching(false);
      if (!q) setMemberResults([]);
      return;
    }
    const seq = ++memberSeqRef.current;
    const timer = window.setTimeout(() => {
      setMemberSearching(true);
      void staffSearchMembers({
        data: { token, q, page: 1, pageSize: 6, sort: q ? "points_desc" : "recent" },
      })
        .then((res) => {
          if (memberSeqRef.current !== seq) return;
          setMemberResults(res.items);
          setActiveMemberIdx(-1);
        })
        .catch(() => {
          if (memberSeqRef.current !== seq) return;
          setMemberResults([]);
          setActiveMemberIdx(-1);
        })
        .finally(() => {
          if (memberSeqRef.current === seq) setMemberSearching(false);
        });
    }, 200);

    return () => {
      memberSeqRef.current += 1;
      window.clearTimeout(timer);
    };
  }, [memberOpen, memberCode, token]);

  const catalog = useMemo<PosProduct[]>(() => {
    const liveItems: Omit<PosProduct, "shortCode">[] = shop.menu.map((m) => ({
      id: m.id,
      name: m.name,
      sub: m.tag,
      price: m.price,
      cat: m.cat,
      image: posProductImageFor(m.id, m.cat, m.image),
      inStock: m.inStock,
      stockQty: m.stockQty,
      stockLow: m.stockLow,
    }));

    const red = shop.menu.find((m) => m.id === "red");
    const silver = shop.menu.find((m) => m.id === "silver");
    const kai = shop.menu.find((m) => m.id === "kai");

    const combos: Omit<PosProduct, "shortCode">[] = [
      {
        id: COMBO.id,
        name: COMBO.name,
        sub: "น้ำสมุนไพร 1L + โหลดอกคัดเกรด",
        price: COMBO.price,
        cat: "combo",
        image: BRAND_ASSETS.pos_mini.combo_150,
        inStock: true,
      },
      {
        id: COMBO_TRIO.id,
        name: COMBO_TRIO.name,
        sub: "น้ำสมุนไพร 3 × 1L (คละสูตรได้)",
        price: COMBO_TRIO.price,
        cat: "combo",
        image: BRAND_ASSETS.pos_mini.combo_trio_3x1l,
        inStock: Boolean((red?.inStock ?? true) || (silver?.inStock ?? true) || (kai?.inStock ?? true)),
        ...(red && silver && kai
          ? {
              expand: [
                { id: red.id, name: red.name, qty: 1, price: red.price },
                { id: silver.id, name: silver.name, qty: 1, price: silver.price },
                { id: kai.id, name: kai.name, qty: 1, price: kai.price },
              ],
            }
          : {}),
      },
      {
        id: COMBO_DUO.id,
        name: COMBO_DUO.name,
        sub: "น้ำ 1L + ซองดอก 1G คู่คุ้ม",
        price: COMBO_DUO.price,
        cat: "combo",
        image: BRAND_ASSETS.pos_mini.combo_duo_120,
        inStock: true,
      },
    ];

    return [...liveItems, ...combos].map((item, idx) => ({
      ...item,
      shortCode: formatShortCode(idx),
    }));
  }, [shop.menu]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((p) => {
      if (cat !== "all" && p.cat !== cat) return false;
      if (!q) return true;
      return (
        p.shortCode.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
      );
    });
  }, [catalog, cat, search]);

  const grouped = useMemo(() => {
    const order: Exclude<PosCat, "all">[] =
      cat === "all" ? ["bottle", "promo_gy", "flower", "smoke", "addon", "combo"] : [cat];
    return order
      .map((section) => ({
        key: section,
        meta: SECTION_META[section],
        items: filtered.filter((i) => i.cat === section),
      }))
      .filter((g) => g.items.length > 0);
  }, [filtered, cat]);

  const addItem = (item: PosProduct) => {
    if (!item.inStock) return;
    playSfx("icePop");
    if (ticket.size === 0) playStaffSound("bill_open");
    setReceipt(null);
    setQuotaReceipt(null);
    setFlashId(item.id);
    window.setTimeout(() => setFlashId((cur) => (cur === item.id ? null : cur)), 220);
    setTicket((prev) => {
      const next = new Map(prev);
      const cur = next.get(item.id);
      next.set(item.id, { item, qty: Math.min(50, (cur?.qty ?? 0) + 1) });
      return next;
    });
  };

  const decItem = (id: string) => {
    playSfx("remove");
    setTicket((prev) => {
      const next = new Map(prev);
      const cur = next.get(id);
      if (!cur) return prev;
      if (cur.qty <= 1) next.delete(id);
      else next.set(id, { ...cur, qty: cur.qty - 1 });
      return next;
    });
  };

  const ticketEntries = Array.from(ticket.values());
  const expandedTicketItems = useMemo<OrderLine[]>(() => {
    const merged = new Map<string, OrderLine>();
    for (const { item, qty } of ticketEntries) {
      const parts = item.expand
        ? item.expand.map((ex) => ({ ...ex, qty: ex.qty * qty }))
        : [{ id: item.id, name: normalizeJaguarProductName(item.name), qty, price: item.price }];
      for (const line of parts) {
        const prev = merged.get(line.id);
        if (prev) prev.qty += line.qty;
        else merged.set(line.id, { ...line });
      }
    }
    return Array.from(merged.values());
  }, [ticketEntries]);

  const listTotal = ticketEntries.reduce((s, e) => s + e.item.price * e.qty, 0);
  const total = actualInput.trim() === "" ? listTotal : Math.max(0, Math.floor(Number(actualInput) || 0));
  const totalDiff = total - listTotal;
  const totalCount = ticketEntries.reduce((s, e) => s + e.qty, 0);

  // True COGS estimate for 1-tap "ราคาทุน" preset when staff uses quota
  const quotaBaseCost = useMemo(() => {
    const costById = new Map(stockRows.map((s) => [s.id, s.packCost]));
    let sum = 0;
    for (const line of expandedTicketItems) {
      if (costById.has(line.id)) {
        sum += (costById.get(line.id) ?? 0) * line.qty;
      } else if (line.id === "combo-150") {
        sum += ((costById.get("red") ?? 13) + (costById.get("superboof") ?? 54)) * line.qty;
      } else if (line.id === "combo-120") {
        sum += ((costById.get("silver") ?? 13) + (costById.get("king") ?? 25)) * line.qty;
      } else {
        sum += Math.round(line.price * 0.45) * line.qty;
      }
    }
    return Math.max(0, Math.round(sum));
  }, [expandedTicketItems, stockRows]);

  const quotaPaidNum =
    quotaPayInput.trim() === ""
      ? 0
      : Math.max(0, Math.round((Number(quotaPayInput) || 0) * 100) / 100);
  const effectivePayable = quotaMode ? quotaPaidNum : total;
  const activeCashMode = quotaMode ? quotaPaidNum > 0 && quotaPayMethod === "cash" : payMethod === "cash";
  const cashNum =
    cashInput === "" ? effectivePayable : Math.max(0, Math.floor(Number(cashInput) || 0));
  const changeDue = activeCashMode ? Math.max(0, cashNum - effectivePayable) : 0;

  const posEarned = useMemo(
    () => computePosEarnedStamps(expandedTicketItems, total),
    [expandedTicketItems, total],
  );
  const earnedStamps = quotaMode ? 0 : posEarned.kratomStamps + posEarned.cannabisStamps;

  // Resolve returning customer automatically by exact normalized name or 10-digit phone even without dropdown tap
  const normalizedMemberQuery = useMemo(
    () => memberCode.trim().replace(/\s+/g, " "),
    [memberCode],
  );
  const resolvedMember = useMemo<StaffMemberRow | null>(() => {
    if (selectedMember) return selectedMember;
    if (!normalizedMemberQuery) return null;
    const qLower = normalizedMemberQuery.toLowerCase();
    const qPhone = cleanDigitsPhone(normalizedMemberQuery);
    return (
      memberResults.find((m) => {
        if (qPhone && m.phone === qPhone) return true;
        if (m.nickname && m.nickname.trim().replace(/\s+/g, " ").toLowerCase() === qLower) return true;
        if (m.displayName && m.displayName.trim().replace(/\s+/g, " ").toLowerCase() === qLower) return true;
        return false;
      }) ?? null
    );
  }, [selectedMember, normalizedMemberQuery, memberResults]);

  const autoCreateCandidate = useMemo<string | null>(() => {
    if (resolvedMember || memberSearching || !normalizedMemberQuery) return null;
    const asPhone = cleanDigitsPhone(normalizedMemberQuery);
    if (asPhone) return asPhone;
    return cleanMemberNickname(normalizedMemberQuery);
  }, [resolvedMember, memberSearching, normalizedMemberQuery]);

  const openReceiptVipSlip = (r: NonNullable<ReceiptState>) => {
    playSfx("tap");
    setVipSlipData(
      orderViewToVipSlipData(r, {
        paymentMethod: r.paymentMethod,
        cashReceived: r.cashReceived,
        changeDue: r.changeDue,
        listTotal: r.listTotal,
        discount: r.discount,
        memberCode: r.memberCode,
        memberSnapshot: r.memberSnapshot,
      }),
    );
  };

  const openOrderVipSlip = (order: OrderView) => {
    playSfx("tap");
    setVipSlipData(orderViewToVipSlipData(order));
  };

  const selectMemberOption = (m: StaffMemberRow) => {
    playSfx("tap");
    setSelectedMember(m);
    setMemberCode(m.phone ?? m.nickname ?? m.displayName);
    setMemberOpen(false);
    setActiveMemberIdx(-1);
  };

  const checkout = async (opts?: { method: "cash" | "qr" }) => {
    if (ticketEntries.length === 0 || checkoutLockRef.current) return;

    // ── Path 1: Staff Quota Checkout ("ใช้โควต้าพนักงาน · เลือกได้ว่าจะจ่ายเท่าไหร่") ──
    if (quotaMode) {
      const empClean = quotaEmp.trim() || staffName || "พนักงาน";
      if (quotaPaidNum > 0 && quotaPayMethod === "cash" && cashNum < quotaPaidNum) {
        playSfx("error");
        setToast({ msg: `รับเงินสดโควต้าไม่พอ (ขาดอีก ฿${quotaPaidNum - cashNum})`, error: true });
        return;
      }
      checkoutLockRef.current = true;
      setBusy(true);
      try {
        const res = await staffRecordPosQuotaCart({
          data: {
            token,
            items: expandedTicketItems,
            employeeName: empClean,
            paidAmount: quotaPaidNum,
            payMethod: quotaPaidNum > 0 ? quotaPayMethod : null,
            note: quotaNote.trim() || null,
            staffLabel: staffName,
          },
        });
        playSfx(quotaPaidNum > 0 ? "cashier" : "stockOut");
        announceVoice("pos_quota");
        setReceipt(null);
        setQuotaReceipt({
          employeeName: empClean,
          itemCount: res.itemCount,
          totalCost: res.totalCost,
          paidAmount: res.paidAmount,
          payMethod: res.payMethod,
          createdAt: new Date().toISOString(),
        });
        setTicket(new Map());
        setCashInput("");
        setActualInput("");
        setQuotaPayInput("0");
        setQuotaNote("");
        setToast({
          msg:
            res.paidAmount > 0
              ? `บันทึกโควต้าพนักงาน (${empClean}) · ${res.itemCount} ชิ้น · จ่าย ฿${Math.round(res.paidAmount).toLocaleString("th-TH")} แล้ว`
              : `บันทึกใช้โควต้าฟรี (${empClean}) · ${res.itemCount} ชิ้น · ตัดสต็อกแล้ว`,
        });
        void invalidateStaffGroups(["perks", "stock", "salesAnalysis", "ledger", "pockets", "shift", "dashboard"]);
        onSaleRecorded();
      } catch (e) {
        onError(e);
      } finally {
        checkoutLockRef.current = false;
        setBusy(false);
      }
      return;
    }

    // ── Path 2: Normal Customer POS Checkout (+ Auto-Card by Customer Name) ──
    const pm: "cash" | "qr" = opts?.method ?? payMethod;
    // One-tap quick pay from the sticky bar = exact cash received.
    const cashN = opts?.method === "cash" ? total : cashNum;
    if (pm === "cash" && cashN < total) {
      playSfx("error");
      setToast({ msg: `รับเงินมาไม่พอ (ขาดอีก ฿${total - cashN})`, error: true });
      return;
    }
    checkoutLockRef.current = true;
    setBusy(true);
    try {
      const submittedMember = (resolvedMember?.lookupKey || normalizedMemberQuery).trim() || undefined;
      const sale = await staffCreatePosSale({
        data: {
          token,
          items: expandedTicketItems,
          paymentMethod: pm,
          actualTotal: actualInput.trim() === "" ? undefined : total,
          cashReceived: pm === "cash" ? cashN : total,
          memberCode: submittedMember,
          staffLabel: staffName,
        },
      });
      const safeMemberCode =
        sale.memberSnapshot?.phone ??
        sale.memberSnapshot?.nickname ??
        (submittedMember && isSixDigitPin(submittedMember) ? undefined : submittedMember);
      const completedReceipt = { ...sale, memberCode: safeMemberCode };
      playSfx("cashier");
      const didStampOrCard =
        (sale.kratomEarned ?? 0) > 0 ||
        (sale.cannabisEarned ?? 0) > 0 ||
        Boolean(sale.memberSnapshot) ||
        Boolean(submittedMember);
      announceVoice(didStampOrCard ? "pos_stamp_sale" : "pos_sale");
      playStaffSound("payment_success");
      setQuotaReceipt(null);
      setReceipt(completedReceipt);
      setSessionReceipts((prev) => [completedReceipt, ...prev.filter((x) => x.orderCode !== sale.orderCode)].slice(0, 12));
      setTicket(new Map());
      setCashInput("");
      setActualInput("");
      setMemberCode("");
      setSelectedMember(null);
      setMemberOpen(false);
      setActiveMemberIdx(-1);
      const createdCardToast = sale.memberSnapshot?.autoCreated
        ? ` · สร้างบัตรใหม่ให้ “${sale.memberSnapshot.nickname || sale.memberSnapshot.displayName}” อัตโนมัติแล้ว`
        : "";
      setToast({ msg: `บันทึกขาย ${sale.orderCode} · รับจริง ฿${sale.total}${createdCardToast}` });
      void invalidateStaffGroups(["orders", "dashboard", "salesAnalysis", "stock", "ledger", "pockets", "shift", "customers"]);
      onSaleRecorded();
    } catch (e) {
      onError(e);
    } finally {
      checkoutLockRef.current = false;
      setBusy(false);
    }
  };

  const printThermalReceipt = (r: NonNullable<ReceiptState>) => {
    const win = window.open("", "_blank", "width=340,height=600");
    if (!win) {
      playSfx("error");
      setToast({ msg: "เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป", error: true });
      return;
    }
    playSfx("save");
    const when = new Intl.DateTimeFormat("th-TH", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "Asia/Bangkok",
    }).format(new Date(r.createdAt));
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const rows = r.items
      .map(
        (i) =>
          `<tr><td>${esc(i.name)} ×${i.qty}</td><td style="text-align:right">฿${i.price * i.qty}</td></tr>`,
      )
      .join("");
    const customerLabel =
      [r.memberSnapshot?.nickname, r.memberSnapshot?.displayName, r.memberCode]
        .map((v) => (typeof v === "string" ? v.trim() : ""))
        .find((v) => v.length > 0 && !isSixDigitPin(v)) ?? null;
    win.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>ใบเสร็จ ${esc(r.orderCode)}</title>
      <style>
        @page { size: 80mm auto; margin: 4mm; }
        body { font-family: ui-monospace, Menlo, monospace; width: 72mm; margin: 0 auto; color: #000; font-size: 12px; line-height: 1.45; }
        h1 { text-align: center; font-size: 18px; margin: 0; letter-spacing: 1px; }
        .sub { text-align: center; font-size: 11px; margin: 2px 0 8px; }
        hr { border: 0; border-top: 1px dashed #000; margin: 8px 0; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 2px 0; vertical-align: top; }
        .tot { font-size: 16px; font-weight: 800; }
        .foot { text-align: center; font-size: 10px; margin-top: 10px; }
      </style></head><body>
      <h1>JAGUAR SPK</h1>
      <p class="sub">ส่งดึก 24 ชม. · ซอยบุญศิริ 6<br>ใบเสร็จเคาน์เตอร์ #${esc(r.orderCode)}<br>${esc(when)}</p>
      <hr><table>${rows}</table><hr>
      <table>
        <tr class="tot"><td>รวมสุทธิ</td><td style="text-align:right">฿${r.total}</td></tr>
        <tr><td>ชำระโดย</td><td style="text-align:right">${r.paymentMethod === "cash" ? "เงินสด" : "โอน / QR"}</td></tr>
        ${r.paymentMethod === "cash" ? `<tr><td>รับเงิน</td><td style="text-align:right">฿${r.cashReceived}</td></tr><tr><td>เงินทอน</td><td style="text-align:right">฿${r.changeDue}</td></tr>` : ""}
        ${r.staffLabel ? `<tr><td>พนักงาน</td><td style="text-align:right">${esc(r.staffLabel)}</td></tr>` : ""}
        ${customerLabel ? `<tr><td>สมาชิก</td><td style="text-align:right">${esc(customerLabel)}</td></tr>` : ""}
      </table>
      <hr><p class="foot">สะสมครบ 10 แต้ม แถมฟรี 1 ชิ้น<br>LINE ${esc(LINE_ID)} · ขอบคุณครับ</p>
      <script>window.onload=()=>{window.print();}</script></body></html>`);
    win.document.close();
  };

  const quickTop3 = useMemo(() => {
    const preferredIds = ["red", "superboof", "kruengthip"];
    const picked = preferredIds
      .map((id) => catalog.find((p) => p.id === id && p.inStock))
      .filter((p): p is PosProduct => Boolean(p));
    if (picked.length >= 3) return picked.slice(0, 3);
    const rest = catalog.filter((p) => p.inStock && !picked.some((x) => x.id === p.id));
    return [...picked, ...rest].slice(0, 3);
  }, [catalog]);

  // Merge sessionReceipts (with cash/change/memberSnapshot) + recentOrders/fallbackRecentOrders, deduplicated by orderCode.
  const mergedRecentBills = useMemo<RecentBillEntry[]>(() => {
    const seen = new Set<string>();
    const out: RecentBillEntry[] = [];
    for (const r of sessionReceipts) {
      if (r.status === "cancelled" || seen.has(r.orderCode)) continue;
      seen.add(r.orderCode);
      out.push({ kind: "session", receipt: r });
    }
    const sourceOrders = recentOrders ?? fallbackRecentOrders;
    for (const o of sourceOrders) {
      if (o.status === "cancelled" || seen.has(o.orderCode)) continue;
      seen.add(o.orderCode);
      out.push({ kind: "order", order: o });
    }
    return out.slice(0, 8);
  }, [sessionReceipts, recentOrders, fallbackRecentOrders]);

  const stampTargetForReceipt =
    receipt?.memberSnapshot?.phone ?? receipt?.memberSnapshot?.userId ?? receipt?.memberCode ?? null;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4" id="staff-pos-panel">
      <div className="hidden md:block">
      <MedallionSectionHeader
        domain="sales"
        icon={BRAND_ASSETS.ops_modern.pos_tablet}
        title="แคชเชียร์หน้าร้าน POS (เงินสด & เงินโอน)"
        subtitle="ขายหน้าร้านล้วน คิดเงินทอนอัตโนมัติ ปั๊มแต้มแยกหมวดน้ำ/ดอก และจัดการเงินเก๊ะ·เซฟได้ทันที"
        badge={
          totalCount > 0
            ? `${totalCount} ชิ้น · ฿${total.toLocaleString("th-TH")}`
            : `${catalog.length} รายการ`
        }
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {onOpenQuickWorkingCapital && (
              <button
                type="button"
                id="pos-shortcut-wc"
                onClick={() => {
                  playSfx("drawerOpen");
                  onOpenQuickWorkingCapital();
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 text-xs font-extrabold tabular-nums transition active:scale-95 ${DOMAIN_STYLES.finance.idleChipCls}`}
              >
                <BadgeIcon name="fin-reserve" size="2xs" />
                <span>
                  สำรองทุน
                  {typeof workingCapitalBalance === "number"
                    ? ` ฿${Math.round(workingCapitalBalance).toLocaleString("th-TH")}`
                    : ""}
                </span>
              </button>
            )}
            {onOpenLedger && (
              <button
                type="button"
                id="pos-shortcut-ledger"
                onClick={() => {
                  playSfx("tap");
                  onOpenLedger();
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 text-xs font-extrabold transition active:scale-95 ${DOMAIN_STYLES.production.idleChipCls}`}
              >
                <BadgeIcon name="ui-ledger" size="2xs" />
                <span>ลงรายจ่าย</span>
              </button>
            )}
            {onManageMenu && (
              <button
                type="button"
                id="pos-shortcut-menu"
                onClick={() => {
                  playSfx("tap");
                  onManageMenu();
                }}
                className="jg-action-spring inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#00D4FF]/55 bg-[#00D4FF]/15 px-3 text-xs font-extrabold text-[#00D4FF] hover:border-[#00D4FF]"
              >
                <BadgeIcon name="ui-edit" size="2xs" />
                <span>แก้ไข/ลบเมนู</span>
              </button>
            )}
          </div>

        }
      />
      </div>

      {/* ── Sticky checkout bar (mobile): floats above the center FAB once the ticket has items ── */}
      {typeof document !== "undefined" &&
        ticketEntries.length > 0 &&
        !quotaMode &&
        createPortal(
          <div
            id="pos-sticky-checkout"
            className="pointer-events-none fixed inset-x-0 bottom-[calc(6.75rem+env(safe-area-inset-bottom,0px))] z-[35] mx-auto max-w-[430px] px-3 md:hidden"
          >
            <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-white/[0.16] bg-[#071118]/92 p-2 shadow-[0_10px_30px_rgba(0,0,0,0.6)] backdrop-blur-2xl">
              <button
                type="button"
                onClick={() => document.getElementById("pos-register")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="min-w-0 flex-1 pl-1.5 text-left"
                aria-label="ดูตะกร้า"
              >
                <span className="block text-[10.5px] font-bold text-white/65">{totalCount} ชิ้น · แตะดูบิล</span>
                <span className="block font-sans text-lg font-black leading-tight tabular-nums text-[#FFC400]">
                  ฿{total.toLocaleString("th-TH")}
                </span>
              </button>
              <button
                type="button"
                id="pos-sticky-cash"
                disabled={busy}
                onClick={() => void checkout({ method: "cash" })}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#00B14F] px-3.5 text-sm font-black text-white shadow-[0_0_16px_rgba(0,177,79,0.45)] active:scale-95 disabled:opacity-50"
              >
                รับเงินสด
              </button>
              <button
                type="button"
                id="pos-sticky-qr"
                disabled={busy}
                onClick={() => void checkout({ method: "qr" })}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0088FF] px-3.5 text-sm font-black text-white shadow-[0_0_16px_rgba(0,136,255,0.45)] active:scale-95 disabled:opacity-50"
              >
                โอน QR
              </button>
            </div>
          </div>,
          document.body,
        )}


      {/* ── 3-Step Guided Live Progress Strip + Master Category Collapse & Mobile Checkout Jump ── */}
      <div
        className="hidden flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 py-2 text-[11px] md:flex"
        id="pos-step-guide"
        aria-label="ลำดับขั้นตอนการขายหน้าร้าน"
      >
        <div className="flex flex-wrap items-center gap-1.5 font-extrabold">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 transition ${
              ticketEntries.length === 0
                ? "jg-step-pill-active border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                : "border-emerald-500/45 bg-emerald-500/14 text-emerald-400"
            }`}
          >
            <span>1. แตะเลือกสินค้า</span>
            {totalCount > 0 && <span className="font-mono">({totalCount})</span>}
          </span>
          <span className="jg-step-arrow-bob text-[#00D4FF]">➜</span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 transition ${
              ticketEntries.length > 0 && activeCashMode && cashInput === ""
                ? "jg-step-pill-active border-[#00D4FF] bg-[#00D4FF] text-[#050816]"
                : ticketEntries.length > 0
                  ? "border-sky-400/45 bg-sky-500/14 text-sky-300"
                  : "border-[var(--fy-border)] text-[var(--fy-fg-m)]"
            }`}
          >
            <span>2. ช่องทางชำระ / สมาชิก</span>
          </span>
          <span className="jg-step-arrow-bob text-[#00E676]">➜</span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 transition ${
              ticketEntries.length > 0 && (!activeCashMode || cashNum >= effectivePayable)
                ? "jg-step-pill-active border-[#00E676] bg-[#00E676] text-[#050816]"
                : "border-[var(--fy-border)] text-[var(--fy-fg-m)]"
            }`}
          >
            <span>3. กดบันทึกขาย</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {grouped.length > 1 && (
            <button
              type="button"
              id="pos-collapse-all-cats"
              onClick={() => {
                playSfx("tap");
                const allCollapsed = grouped.every((g) => collapsedGroups.has(g.key));
                if (allCollapsed) {
                  setCollapsedGroups(new Set());
                  setQuickTopOpen(true);
                } else {
                  setCollapsedGroups(new Set(grouped.map((g) => g.key)));
                  setQuickTopOpen(false);
                }
              }}
              className="inline-flex min-h-7 items-center gap-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--fy-fg-m)] hover:border-white/25 hover:text-[var(--fy-fg)]"
            >
              {grouped.every((g) => collapsedGroups.has(g.key)) ? (
                <>
                  <ChevronDown size={12} />
                  <span>กางทุกหมวด</span>
                </>
              ) : (
                <>
                  <ChevronUp size={12} />
                  <span>ย่อทุกหมวด</span>
                </>
              )}
            </button>
          )}

          {totalCount > 0 && (
            <button
              type="button"
              id="pos-jump-to-checkout"
              onClick={() => {
                playSfx("tap");
                document.getElementById("pos-register")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="jg-step-cta-beacon inline-flex min-h-7 items-center gap-1 rounded-full bg-[#A6FF00] px-2.5 py-0.5 text-[11px] font-black text-[#050816] xl:hidden"
            >
              <span>ไปคิดเงิน ฿{effectivePayable.toLocaleString("th-TH")} ↓</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1fr)_344px]">
        {/* ── Left: Clean Matte Product Counter ── */}
        <div
          className={`grid min-w-0 grid-cols-1 gap-3 rounded-2xl transition ${
            ticketEntries.length === 0 ? "jg-step-active-glow p-2 sm:p-2.5" : ""
          }`}
          data-smart-section="เลือกสินค้า POS"
        >
          {/* 1-Tap Quick-Sell Top 3 Strip (Collapsible) */}
          {quickTop3.length > 0 && (
            <div className="grid gap-1.5" data-smart-section="ขายด่วน 3 อันดับ">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[11px] font-extrabold text-[var(--jg-gold)]">
                  ★ ขายด่วน 3 อันดับแรก (แตะ 1 ครั้งเข้าบิล)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playSfx("tap");
                    setQuickTopOpen((o) => !o);
                  }}
                  aria-expanded={quickTopOpen}
                  className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                >
                  {quickTopOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                  <span>{quickTopOpen ? "ย่อ" : "กาง"}</span>
                </button>
              </div>

              {quickTopOpen && (
                <div
                  className="grid grid-cols-3 gap-1.5 sm:gap-2"
                  id="pos-quick-top3"
                  aria-label="ปุ่มลัดสินค้าขายดี 3 อันดับ"
                >
                  {quickTop3.map((item) => {
                    const qty = ticket.get(item.id)?.qty ?? 0;
                    const isFlash = flashId === item.id;
                    const catColor = PRODUCT_CAT_COLORS[item.cat] ?? PRODUCT_CAT_COLORS.bottle;
                    return (
                      <button
                        key={`quick-${item.id}`}
                        type="button"
                        onClick={() => addItem(item)}
                        className={`fy-card relative flex min-h-[62px] flex-col items-center justify-center gap-1 overflow-hidden p-1.5 text-center transition duration-150 sm:min-h-[56px] sm:flex-row sm:justify-start sm:gap-2 sm:px-2.5 sm:text-left ${
                          isFlash
                            ? "scale-[0.97] !border-[#A6FF00]"
                            : qty > 0
                              ? "!border-[#00E676]"
                              : "hover:border-[#00A651]/55 active:scale-95"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-y-1.5 left-0 w-[3px] rounded-r-full ${catColor.sectionBarCls}`}
                        />
                        <span className="jg-mini-icon-pod grid size-12 shrink-0 place-items-center rounded-2xl border border-white/15 p-1.5 sm:size-14">
                          <img
                            src={item.image}
                            alt={normalizeJaguarProductName(item.name)}
                            width={40}
                            height={40}
                            loading="eager"
                            decoding="async"
                            className="jg-mini-icon-img size-9.5 shrink-0 object-contain sm:size-11.5"
                          />
                        </span>
                        <div className="w-full min-w-0 flex-1">
                          <p className="truncate text-[11px] font-extrabold leading-tight text-[var(--fy-fg)]">
                            {normalizeJaguarProductName(item.name)}
                          </p>
                          <span className="mt-0.5 inline-block font-sans text-xs font-black tabular-nums text-[var(--jg-gold)]">
                            ฿{item.price}
                          </span>
                        </div>
                        {qty > 0 && (
                          <span className="absolute right-1 top-1 grid min-w-5 place-items-center rounded-full bg-[#A6FF00] px-1 font-mono text-[10px] font-extrabold tabular-nums text-[#050816] shadow-xs">
                            ×{qty}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Color-Coded Product Category Pill Bar */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card-muted)] p-1 sm:w-fit [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label="หมวดสินค้าเคาน์เตอร์"
          >
            {CAT_TABS.filter(
              (t) => t.id === "all" || cat === t.id || catalog.some((p) => p.cat === t.id),
            ).map((t) => {
              const on = cat === t.id;
              const pc = PRODUCT_CAT_COLORS[t.id] ?? PRODUCT_CAT_COLORS.all;
              const count =
                t.id === "all" ? catalog.length : catalog.filter((p) => p.cat === t.id).length;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => {
                    playSfx("tap");
                    setCat(t.id);
                  }}
                  id={`pos-cat-${t.id}`}
                  className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold whitespace-nowrap transition active:scale-95 ${
                    on
                      ? `${pc.activeCls} shadow-[0_0_14px_rgba(166,255,0,0.28)]`
                      : "!border-white/[0.12] !bg-white/[0.06] !text-white/90 backdrop-blur-md"
                  }`}
                >
                  <span className="jg-mini-icon-pod grid size-8 shrink-0 place-items-center rounded-lg border border-white/15 p-1">
                    <img src={t.icon} alt="" width={18} height={18} loading="lazy" decoding="async" className="jg-mini-icon-img size-5.5 shrink-0 object-contain" />
                  </span>
                  <span>{t.label}</span>
                  {t.gy && <GreenYellowChips size="xs" />}
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                      on ? "bg-[#050816]/20 font-extrabold text-[#050816]" : "bg-black/25 opacity-85"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Grouped Product Mini-Icon Grids (Each Category Collapsible!) */}
          {grouped.length === 0 ? (
            <div className="fy-card flex flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[var(--fy-fg-m)]">
              <img
                src="/brand/mascot/3064.webp"
                alt="ไม่พบสินค้า"
                loading="lazy"
                decoding="async"
                className="h-16 w-16 object-contain"
              />
              <p className="font-semibold text-[var(--fy-fg)]">ไม่พบสินค้าที่ตรงกับคำค้นหา</p>
            </div>
          ) : (
            grouped.map((group) => {
              const gc = PRODUCT_CAT_COLORS[group.key] ?? PRODUCT_CAT_COLORS.bottle;
              const isGroupCollapsed = collapsedGroups.has(group.key);
              return (
                <section
                  key={group.key}
                  className="grid min-w-0 grid-cols-1 gap-1.5"
                  aria-label={group.meta.title}
                  data-smart-section={group.meta.title}
                >
                  <button
                    type="button"
                    aria-expanded={!isGroupCollapsed}
                    onClick={() => {
                      playSfx("tap");
                      setCollapsedGroups((prev) => {
                        const next = new Set(prev);
                        if (next.has(group.key)) next.delete(group.key);
                        else next.add(group.key);
                        return next;
                      });
                    }}
                    className="flex items-center justify-between gap-2 rounded-xl border border-transparent px-1 py-1 text-left transition hover:border-[var(--fy-border)] hover:bg-[var(--fy-surface-2)]/60"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`h-4 w-1 shrink-0 rounded-full ${gc.sectionBarCls}`}
                      />
                      <span className="jg-mini-icon-pod grid size-9 shrink-0 place-items-center rounded-xl border border-white/15 p-1">
                        <img src={group.meta.icon} alt="" width={22} height={22} loading="lazy" decoding="async" className="jg-mini-icon-img size-6.5 shrink-0 object-contain" />
                      </span>
                      <h2 className={`flex items-center gap-1.5 truncate text-xs font-extrabold ${gc.sectionTextCls}`}>
                        <span>{group.meta.title}</span>
                        {group.meta.gy && <GreenYellowChips size="xs" />}
                      </h2>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className={`rounded-full border px-2 py-0.5 font-sans text-[10px] font-bold tabular-nums ${gc.badgeCls}`}>
                        {group.items.length} รายการ
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--fy-fg-m)]">
                        {isGroupCollapsed ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
                        <span>{isGroupCollapsed ? "กาง" : "ย่อ"}</span>
                      </span>
                    </div>
                  </button>

                  {!isGroupCollapsed && (
                    <div className="grid grid-cols-2 gap-1.5 sm:gap-2 lg:grid-cols-3">
                      {group.items.map((item) => {
                        const qty = ticket.get(item.id)?.qty ?? 0;
                        const isFlash = flashId === item.id;
                        const isLowStock =
                          item.inStock &&
                          item.stockQty !== undefined &&
                          item.stockQty <= (item.stockLow ?? 5);
                        const cueText = POS_SKU_CUE[item.id] ?? item.sub;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={!item.inStock}
                            onClick={() => addItem(item)}
                            id={`pos-item-${item.id}`}
                            className={`fy-card group relative flex min-h-[64px] items-center gap-2 overflow-hidden p-1.5 pl-2.5 text-left transition duration-150 sm:p-2 ${
                              !item.inStock
                                ? "cursor-not-allowed opacity-45"
                                : isFlash
                                  ? "scale-[0.97] !border-[#A6FF00]"
                                  : qty > 0
                                    ? "!border-[#00E676] ring-1 ring-[#00E676]/40"
                                    : "hover:border-[#00A651]/55 active:scale-[0.98]"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute inset-y-1.5 left-0 w-[3px] rounded-r-full ${gc.sectionBarCls}`}
                            />

                            {qty > 0 && (
                              <span className="absolute right-1.5 top-1.5 z-10 grid min-w-5 place-items-center rounded-full bg-[#A6FF00] px-1.5 py-0.5 font-mono text-[10px] font-extrabold tabular-nums text-[#050816] shadow-xs">
                                ×{qty}
                              </span>
                            )}
                            {!item.inStock && (
                              <span className="absolute right-1.5 top-1.5 z-10 rounded-full bg-rose-500/90 px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                                หมด
                              </span>
                            )}

                            <span className="jg-mini-icon-pod grid size-13 shrink-0 place-items-center rounded-2xl border border-white/15 p-1.5 sm:size-15">
                              <img
                                src={item.image}
                                alt={normalizeJaguarProductName(item.name)}
                                width={44}
                                height={44}
                                className="jg-mini-icon-img size-11 shrink-0 object-contain transition-transform duration-150 group-hover:scale-108 sm:size-13"
                                loading="lazy"
                                decoding="async"
                              />
                            </span>

                            <div className="min-w-0 flex-1">
                              <p
                                className={`line-clamp-1 text-[11.5px] font-extrabold leading-tight text-[var(--fy-fg)] sm:text-xs ${
                                  qty > 0 || !item.inStock ? "pr-6" : ""
                                }`}
                              >
                                {normalizeJaguarProductName(item.name)}
                              </p>
                              <p className="mt-0.5 truncate text-[10px] font-semibold text-[var(--fy-fg-m)]">
                                {cueText}
                              </p>
                              <div className="mt-0.5 flex items-center justify-between gap-1">
                                <span className="font-sans text-xs font-black tabular-nums text-[var(--jg-gold)] sm:text-sm">
                                  ฿{item.price}
                                </span>
                                {isLowStock ? (
                                  <span className="rounded-full border border-amber-400/45 bg-amber-500/15 px-1.5 py-0.5 font-sans tabular-nums text-[9px] font-extrabold text-amber-400">
                                    เหลือ {item.stockQty}
                                  </span>
                                ) : (
                                  <span className="inline-flex size-5 items-center justify-center rounded-full bg-[#00A651]/18 text-[#00E676] transition group-hover:bg-[#00A651] group-hover:text-white">
                                    <Plus size={11} strokeWidth={2.75} />
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>

        {/* ── Right: Checkout Terminal & Cash Keypad Register ── */}
        <aside
          className={`fy-card flex min-w-0 flex-col gap-3 p-3.5 transition xl:sticky xl:top-16 xl:self-start ${
            ticketEntries.length > 0 ? "jg-step-active-cyan" : ""
          }`}
          id="pos-register"
          data-smart-section="ช่องคิดเงิน POS"
        >
          <div className="flex items-center justify-between border-b border-[var(--fy-border)] pb-2.5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold text-[var(--fy-fg)]">บิลปัจจุบัน</p>
                {totalCount > 0 && <BrandStatusBadge kind="preparing" size="xs" />}
              </div>
              <p className="text-[11px] tabular-nums text-[#94A3B8]">{totalCount} ชิ้นในรายการ</p>
            </div>
            {ticketEntries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  playSfx("remove");
                  setTicket(new Map());
                  setCashInput("");
                  setActualInput("");
                }}
                className="jg-clean-btn-danger !min-h-[34px] !px-2.5 !text-xs"
                aria-label="ล้างบิล"
                id="pos-clear"
              >
                <BadgeIcon name="ui-trash-red" size="xs" /> ล้าง
              </button>
            )}
          </div>

          {/* Receipt confirmation banner after checkout */}
          {receipt && (
            <div
              className="staff-new-bill grid min-w-0 grid-cols-1 gap-2 rounded-2xl border border-[#00A651]/45 bg-[#0D1F10] p-3 text-xs"
              id="pos-receipt"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-semibold text-[#A6FF00]">
                  <BrandStatusBadge kind="paid" size="xs" />
                </span>
                <span className="font-mono font-bold tabular-nums text-white">{receipt.orderCode}</span>
              </div>
              <p className="tabular-nums text-[#94A3B8]">
                ยอด <b className="text-[#FFC400]">฿{receipt.total.toLocaleString("th-TH")}</b> ·{" "}
                {receipt.paymentMethod === "cash"
                  ? `เงินสด (ทอน ฿${receipt.changeDue})`
                  : "โอน/QR"}
                {receipt.memberSnapshot && (
                  <span className="ml-1 font-semibold text-white">
                    · คุณ{receipt.memberSnapshot.nickname || receipt.memberSnapshot.displayName}
                  </span>
                )}
              </p>

              {receipt.memberSnapshot && (
                <div className="rounded-xl border border-[#A6FF00]/35 bg-[#060B08] px-2.5 py-1.5 text-[11px] font-semibold text-[#A6FF00]">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span>
                      {receipt.memberSnapshot.autoCreated
                        ? `✨ สร้างบัตรใหม่อัตโนมัติให้ “${receipt.memberSnapshot.nickname || receipt.memberSnapshot.displayName}”`
                        : `จำแต้มต่อเนื่อง · คุณ${receipt.memberSnapshot.nickname || receipt.memberSnapshot.displayName}`}
                    </span>
                    <span className="font-sans tabular-nums text-[#FFC400]">
                      น้ำ {receipt.memberSnapshot.kratomPoints}/10 · ดอก {receipt.memberSnapshot.cannabisPoints}/10
                    </span>
                  </div>
                  {((receipt.kratomEarned ?? 0) > 0 || (receipt.cannabisEarned ?? 0) > 0) && (
                    <p className="mt-0.5 text-[10.5px] text-emerald-300">
                      บิลนี้ปั๊มเพิ่ม:{" "}
                      {[
                        (receipt.kratomEarned ?? 0) > 0 ? `+${receipt.kratomEarned} น้ำ` : null,
                        (receipt.cannabisEarned ?? 0) > 0 ? `+${receipt.cannabisEarned} ดอก` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      {receipt.staffLabel ? ` (โดย ${receipt.staffLabel})` : ""}
                    </p>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => openReceiptVipSlip(receipt)}
                id="pos-vip-slip-btn"
                className="fy-pill-btn !min-h-[38px] w-full"
              >
                <Ticket size={14} /> การ์ดสลิป VIP (PNG)
              </button>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => printThermalReceipt(receipt)}
                  className="jg-clean-btn flex-1 !min-h-[36px] !px-2.5 !text-xs"
                  id="pos-print-receipt"
                >
                  <Printer size={13} /> พิมพ์ใบเสร็จ
                </button>
                {stampTargetForReceipt && (
                  <button
                    type="button"
                    onClick={() => {
                      playSfx("tap");
                      onGoStamp(stampTargetForReceipt);
                    }}
                    className="jg-clean-btn flex-1 !min-h-[36px] !px-2.5 !text-xs"
                  >
                    <BadgeIcon name="ui-stamp" size="xs" /> บัตรแต้ม
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Staff Quota confirmation banner */}
          {quotaReceipt && (
            <div
              className="grid min-w-0 grid-cols-1 gap-1.5 rounded-2xl border border-[#B266FF]/45 bg-[#160F24] p-3 text-xs"
              id="pos-quota-receipt"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-[#E9D5FF]">
                  ✓ บันทึกโควต้าพนักงาน ({quotaReceipt.employeeName})
                </span>
                <span className="font-sans tabular-nums text-[11px] font-bold text-[#FFC400]">
                  {quotaReceipt.itemCount} ชิ้น
                </span>
              </div>
              <p className="tabular-nums text-slate-300">
                พนักงานจ่าย{" "}
                <b className="text-[#A6FF00]">
                  ฿{Math.round(quotaReceipt.paidAmount).toLocaleString("th-TH")}
                </b>{" "}
                {quotaReceipt.paidAmount > 0
                  ? `(${quotaReceipt.payMethod === "qr" ? "โอน/QR" : quotaReceipt.payMethod === "deduct" ? "หักกะ/เบิก" : "เงินสดเข้าเก๊ะ"})`
                  : "(ใช้สิทธิ์โควต้าฟรี)"}{" "}
                · ทุนสินค้า ฿{Math.round(quotaReceipt.totalCost).toLocaleString("th-TH")}
              </p>
            </div>
          )}

          {/* Itemized list with Framed Mini-Icons */}
          {ticketEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[var(--fy-border)] py-5 text-center text-xs text-[var(--fy-fg-m)]">
              <img
                src="/brand/mascot/3064.webp"
                alt="ยังไม่มีรายการในบิล"
                className="h-14 w-14 object-contain opacity-90"
              />
              <span>แตะเลือกรายการสินค้าด้านซ้ายเพื่อเปิดบิล</span>
            </div>
          ) : (
            <ul
              className="grid max-h-56 min-w-0 grid-cols-1 gap-1.5 overflow-y-auto pr-1"
              id="pos-ticket-lines"
            >
              {ticketEntries.map(({ item, qty }) => (
                <li
                  key={item.id}
                  className="jg-notched-bill flex items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card-muted)] p-1.5"
                >
                  <span className="jg-mini-icon-pod grid size-12 shrink-0 place-items-center rounded-xl border border-white/15 p-1">
                    <img
                      src={item.image}
                      alt=""
                      width={36}
                      height={36}
                      decoding="async"
                      className="jg-mini-icon-img size-10 shrink-0 object-contain"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[var(--fy-fg)]">
                      {normalizeJaguarProductName(item.name)}
                    </p>
                    <p className="font-sans text-xs font-bold tabular-nums text-[var(--jg-gold)]">
                      ฿{item.price * qty}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => decItem(item.id)}
                      aria-label={`ลด ${normalizeJaguarProductName(item.name)}`}
                      className="grid size-11 place-items-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg)] transition active:scale-95"
                    >
                      <Minus size={16} />
                    </button>
                    <span className="w-5 text-center font-mono text-xs font-extrabold tabular-nums text-[var(--fy-fg)]">{qty}</span>
                    <button
                      type="button"
                      onClick={() => addItem(item)}
                      aria-label={`เพิ่ม ${normalizeJaguarProductName(item.name)}`}
                      className="grid size-11 place-items-center rounded-xl bg-[#A6FF00] text-[#050816] transition active:scale-95"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* ── Staff Quota Custom-Pay Box ("ใช้โควต้าพนักงาน · เลือกได้จะจ่ายเท่าไหร่") ── */}
          {quotaMode ? (
            <div
              className="grid min-w-0 grid-cols-1 gap-2 rounded-2xl border border-[#B266FF]/45 bg-[#120D1D] p-2.5"
              id="pos-quota-box"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[#E9D5FF]">
                    ใช้โควต้าพนักงาน (เลือกยอดจ่ายเองได้)
                  </p>
                  <p className="text-[10.5px] text-slate-400">
                    ตัดสต็อกจริง · เลือกจ่าย ฿0 หรือระบุยอดที่จะจ่ายตามต้องการ
                  </p>
                </div>
                {ticketEntries.length > 0 && (
                  <span className="shrink-0 rounded-lg border border-[#FFC400]/35 bg-[#060B08] px-2 py-0.5 font-sans tabular-nums text-[10.5px] font-bold text-[#FFC400]">
                    ทุน ฿{quotaBaseCost}
                  </span>
                )}
              </div>

              {/* Staff selector */}
              <div className="grid grid-cols-1 gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-300">พนักงาน:</span>
                  {Array.from(
                    new Set(
                      [
                        "นอต",
                        "หนอน",
                        ...(staffName && staffName !== "เจ้าของร้าน" && staffName !== "พนักงานกะ"
                          ? [staffName]
                          : []),
                      ].filter(Boolean),
                    ),
                  ).map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        playSfx("tap");
                        setQuotaEmp(name);
                      }}
                      className={`min-h-[30px] rounded-full border px-2.5 text-[11px] font-extrabold transition active:scale-95 ${
                        quotaEmp === name
                          ? "border-[#B266FF] bg-[#B266FF] text-white"
                          : "border-white/15 bg-[#060B08] text-slate-200 hover:border-white/35"
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                  <input
                    type="text"
                    value={quotaEmp}
                    onChange={(e) => setQuotaEmp(e.target.value)}
                    placeholder="ชื่อพนักงาน"
                    aria-label="ชื่อพนักงานที่ใช้โควต้า"
                    id="pos-quota-emp"
                    className="min-h-[30px] min-w-[96px] flex-1 rounded-xl border border-white/15 bg-[#060B08] px-2.5 text-xs font-bold text-white placeholder:text-slate-500 focus:border-[#B266FF] focus:outline-none"
                  />
                </div>
              </div>

              {/* Custom amount staff chooses to pay */}
              <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-white/12 bg-[#060B08] p-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pos-quota-pay-input"
                    className="text-xs font-extrabold text-white"
                  >
                    พนักงานเลือกจ่าย (฿)
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-slate-400">฿</span>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={quotaPayInput}
                      onChange={(e) => setQuotaPayInput(e.target.value)}
                      placeholder="0"
                      id="pos-quota-pay-input"
                      className="min-h-9 w-24 rounded-lg border border-[#B266FF]/50 bg-[#120D1D] px-2 py-1 text-right font-mono text-base font-extrabold tabular-nums text-[#A6FF00] [appearance:textfield] focus:border-[#A6FF00] focus:outline-none sm:text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1">
                  {[
                    { label: "ฟรี ฿0", val: 0 },
                    { label: `ทุน ฿${quotaBaseCost}`, val: quotaBaseCost },
                    { label: `50% ฿${Math.round(listTotal / 2)}`, val: Math.round(listTotal / 2) },
                    { label: `เต็ม ฿${listTotal}`, val: listTotal },
                  ].map((preset) => {
                    const active = quotaPaidNum === preset.val;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          playSfx("tap");
                          setQuotaPayInput(String(preset.val));
                        }}
                        className={`min-h-[30px] rounded-lg border px-1 text-[10.5px] font-extrabold tabular-nums transition active:scale-95 ${
                          active
                            ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                            : "border-white/12 bg-[#120D1D] text-slate-200 hover:border-white/30"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Payment method when staff chooses to pay > 0 */}
              {quotaPaidNum > 0 && (
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/12 bg-[#060B08] p-1">
                  {(
                    [
                      { id: "cash", label: "เงินสด", activeCls: "bg-[#00A651] text-white" },
                      { id: "qr", label: "โอน / QR", activeCls: "bg-[#38BDF8] text-[#050816]" },
                      { id: "deduct", label: "หักกะ/เบิก", activeCls: "bg-[#FFC400] text-[#050816]" },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      id={`pos-quota-method-${m.id}`}
                      onClick={() => {
                        playSfx("tap");
                        setQuotaPayMethod(m.id);
                      }}
                      className={`min-h-[34px] rounded-lg text-[11px] font-extrabold transition ${
                        quotaPayMethod === m.id ? m.activeCls : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}

              <input
                type="text"
                value={quotaNote}
                onChange={(e) => setQuotaNote(e.target.value)}
                placeholder="หมายเหตุโควต้า (ถ้ามี)"
                id="pos-quota-note"
                className="min-h-9 w-full rounded-xl border border-white/12 bg-[#060B08] px-3 text-xs text-white placeholder:text-slate-500 focus:border-[#B266FF] focus:outline-none"
              />
            </div>
          ) : (
            /* Segmented Payment Method Selector (Normal Customer Checkout) */
            <div className="grid grid-cols-2 gap-1 rounded-2xl border border-[var(--fy-border)] bg-[#060B08] p-1">
              <button
                type="button"
                onClick={() => {
                  playSfx("tap");
                  setPayMethod("cash");
                }}
                id="pos-pay-cash"
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                  payMethod === "cash"
                    ? "bg-[#00A651] text-white"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                <MoneyBagMiniIcon size={14} />
                เงินสด
              </button>
              <button
                type="button"
                onClick={() => {
                  playSfx("tap");
                  setPayMethod("qr");
                }}
                id="pos-pay-qr"
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                  payMethod === "qr"
                    ? "bg-[#38BDF8] text-[#050816]"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                <Landmark size={14} />
                โอน / QR
              </button>
            </div>
          )}

          {/* Cash Received & Change Calculator (Numeric Keypad + Thai Banknotes Switcher) */}
          {activeCashMode && effectivePayable > 0 && (
            <div
              className="grid min-w-0 grid-cols-1 gap-2.5 rounded-2xl border border-[var(--fy-border)] bg-[#060B08] p-3"
              id="pos-cash-box"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="inline-flex rounded-xl border border-[var(--fy-border)] bg-[#0C1510] p-0.5">
                  <button
                    type="button"
                    id="pos-cash-mode-keypad"
                    onClick={() => {
                      playSfx("tap");
                      setCashInputMode("keypad");
                    }}
                    className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition ${
                      cashInputMode === "keypad"
                        ? "bg-[#A6FF00] text-[#050816]"
                        : "text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    <Calculator size={12} /> แป้นตัวเลข
                  </button>
                  <button
                    type="button"
                    id="pos-cash-mode-notes"
                    onClick={() => {
                      playSfx("tap");
                      setCashInputMode("notes");
                    }}
                    className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition ${
                      cashInputMode === "notes"
                        ? "bg-[#FFC400] text-[#050816]"
                        : "text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    <Banknote size={12} /> ธนบัตรไทย
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {cashInput !== "" && (
                    <button
                      type="button"
                      onClick={() => {
                        playSfx("remove");
                        setCashInput("");
                      }}
                      className="grid size-9 place-items-center rounded-xl border border-[var(--fy-border)] bg-[#111D16] text-[#94A3B8] hover:text-white"
                      title="ล้างยอดรับเงินสด"
                      aria-label="ล้างยอดรับเงินสด"
                      id="pos-cash-reset"
                    >
                      <RotateCcw size={13} />
                    </button>
                  )}
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={cashInput}
                    placeholder={String(effectivePayable)}
                    onChange={(e) => setCashInput(e.target.value)}
                    className="min-h-10 w-24 rounded-xl border border-[var(--fy-border)] bg-[#0C1510] px-2.5 py-1 text-right font-mono text-base font-bold tabular-nums text-white focus:border-[#A6FF00] focus:outline-none sm:text-sm"
                    id="pos-cash-input"
                  />
                </div>
              </div>

              {cashInputMode === "keypad" ? (
                <div className="grid gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playSfx("tap");
                      setCashInput(String(effectivePayable));
                    }}
                    className="flex min-h-10 items-center justify-center rounded-xl border border-[#00A651]/50 bg-[#00A651]/20 px-2.5 text-xs font-bold tabular-nums text-[#A6FF00] transition hover:bg-[#00A651]/30 active:scale-95"
                    id="pos-cash-exact"
                  >
                    รับพอดี ฿{effectivePayable.toLocaleString("th-TH")}
                  </button>
                  <FintechAmountKeypad
                    id="pos-cash-keypad"
                    label={quotaMode ? "ยอดรับเงินสดจากพนักงาน" : "ยอดรับเงินสดจากลูกค้า"}
                    value={cashInput}
                    onChange={setCashInput}
                  />
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playSfx("tap");
                        setCashInput(String(effectivePayable));
                      }}
                      className="flex min-h-10 items-center justify-center rounded-xl border border-[#00A651]/50 bg-[#00A651]/20 px-2 text-xs font-bold tabular-nums text-[#A6FF00] active:scale-95"
                      id="pos-cash-exact"
                    >
                      พอดี ฿{effectivePayable}
                    </button>
                    {THAI_DENOMS.filter((d) => d.kind === "note").map((n) => (
                      <button
                        key={n.value}
                        type="button"
                        onClick={() => {
                          playSfx("tap");
                          const base =
                            cashInput === "" ? 0 : Math.max(0, Math.floor(Number(cashInput) || 0));
                          setCashInput(String(base + n.value));
                        }}
                        id={`pos-tap-note-${n.value}`}
                        className="flex min-h-10 items-center justify-between gap-1 rounded-xl border border-[var(--fy-border)] bg-[#111D16] px-2 py-1 text-[11px] font-bold text-white transition hover:border-[#00A651]/60 active:scale-95"
                      >
                        <ThaiMoneyIcon denom={n.value} size="xs" />
                        <span className="font-mono tabular-nums">+{n.value}</span>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {THAI_DENOMS.filter((d) => d.kind === "coin").map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => {
                          playSfx("tap");
                          const base =
                            cashInput === "" ? 0 : Math.max(0, Math.floor(Number(cashInput) || 0));
                          setCashInput(String(base + c.value));
                        }}
                        id={`pos-tap-coin-${c.value}`}
                        className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--fy-border)] bg-[#111D16] px-2 py-1 text-[11px] font-bold text-white transition hover:border-[#00A651]/60 active:scale-95"
                      >
                        <ThaiMoneyIcon denom={c.value} size="xs" />
                        <span className="font-mono tabular-nums">+{c.value}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="grid min-w-0 grid-cols-1 gap-1.5 border-t border-[var(--fy-border)] pt-2 text-xs">
                <div className="flex items-baseline justify-between">
                  <span className="font-semibold text-[#94A3B8]">
                    {quotaMode ? "เงินทอนพนักงาน" : "เงินทอนลูกค้า"}
                  </span>
                  <span
                    className={`font-sans text-base font-extrabold tabular-nums ${
                      cashNum < effectivePayable
                        ? "text-[#EF4444]"
                        : "text-[#00A651]"
                    }`}
                    id="pos-change"
                  >
                    {cashNum < effectivePayable
                      ? `ขาดอีก ฿${(effectivePayable - cashNum).toLocaleString("th-TH")}`
                      : `฿${changeDue.toLocaleString("th-TH")}`}
                  </span>
                </div>
                {changeDue > 0 && (
                  <ThaiCashBreakdownStrip amount={changeDue} maxChips={6} size="xs" />
                )}
              </div>
            </div>
          )}

          {/* Member Quick-Picker Autocomplete, Stamp Memory & Auto-Card Creation (Customer Mode) */}
          {!quotaMode && (
            <div
              className="relative grid min-w-0 grid-cols-1 gap-1.5"
              ref={memberBoxRef}
              onBlur={(e) => {
                if (!memberBoxRef.current?.contains(e.relatedTarget as Node)) {
                  setMemberOpen(false);
                  setActiveMemberIdx(-1);
                }
              }}
            >
              <div className="relative flex items-center">
                <span className="pointer-events-none absolute left-3">
                  <BadgeIcon name="ui-qr-scan" size="xs" />
                </span>
                <input
                  type="text"
                  role="combobox"
                  aria-expanded={memberOpen}
                  aria-controls="pos-member-picker"
                  aria-autocomplete="list"
                  aria-activedescendant={
                    memberOpen && activeMemberIdx >= 0 && memberResults[activeMemberIdx]
                      ? `pos-member-opt-${activeMemberIdx}`
                      : undefined
                  }
                  value={memberCode}
                  onFocus={() => setMemberOpen(true)}
                  onClick={() => setMemberOpen(true)}
                  onChange={(e) => {
                    setMemberCode(e.target.value);
                    setSelectedMember(null);
                    setMemberOpen(true);
                    setActiveMemberIdx(-1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      if (!memberOpen) setMemberOpen(true);
                      if (memberResults.length > 0) {
                        setActiveMemberIdx((prev) => (prev + 1) % memberResults.length);
                      }
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      if (!memberOpen) setMemberOpen(true);
                      if (memberResults.length > 0) {
                        setActiveMemberIdx((prev) =>
                          prev <= 0 ? memberResults.length - 1 : prev - 1,
                        );
                      }
                    } else if (e.key === "Enter" && memberOpen) {
                      if (activeMemberIdx >= 0 && memberResults[activeMemberIdx]) {
                        e.preventDefault();
                        selectMemberOption(memberResults[activeMemberIdx]!);
                      } else if (resolvedMember) {
                        e.preventDefault();
                        selectMemberOption(resolvedMember);
                      } else if (autoCreateCandidate) {
                        e.preventDefault();
                        setMemberOpen(false);
                      }
                    } else if (e.key === "Escape" && memberOpen) {
                      e.preventDefault();
                      setMemberOpen(false);
                      setActiveMemberIdx(-1);
                    }
                  }}
                  placeholder="ชื่อลูกค้า / เบอร์โทร (ใส่ชื่อใหม่สร้างบัตรแต้มอัตโนมัติ)"
                  aria-label="ใส่ชื่อลูกค้าหรือเบอร์โทรเพื่อสะสมแต้มหรือสร้างบัตรอัตโนมัติ"
                  className="min-h-11 w-full rounded-xl border border-[var(--fy-border)] bg-[#060B08] pl-9 pr-10 text-base text-white placeholder:text-[#94A3B8] focus:border-[#A6FF00] focus:outline-none sm:text-sm"
                  id="pos-member-code"
                  autoComplete="off"
                />
                {memberCode && (
                  <button
                    type="button"
                    onClick={() => {
                      playSfx("remove");
                      setMemberCode("");
                      setSelectedMember(null);
                      setActiveMemberIdx(-1);
                    }}
                    aria-label="ล้างข้อมูลสมาชิก"
                    className="absolute right-1 grid size-9 place-items-center rounded-full text-[#94A3B8] hover:text-white"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Existing Member Matched (Remembers exact accumulated stamps automatically) */}
              {resolvedMember && (
                <div
                  className="grid min-w-0 grid-cols-1 gap-1.5 rounded-xl border border-[#FFC400]/45 bg-[#0D1F10] px-3 py-2 text-[11px]"
                  id="pos-member-matched"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <BadgeIcon name="ui-crown" size="xs" />
                      <span className="truncate font-bold text-white">
                        {resolvedMember.displayName}
                      </span>
                      <span className="rounded-full bg-[#00A651]/25 px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#A6FF00]">
                        จำแต้มเดิม
                      </span>
                    </div>
                    <span className="shrink-0 font-sans font-bold tabular-nums text-[#FFC400]">
                      น้ำ {resolvedMember.kratomPoints}/10 · ดอก {resolvedMember.cannabisPoints}/10
                    </span>
                  </div>
                  {(resolvedMember.kratomPoints >= 10 || resolvedMember.cannabisPoints >= 10) && (
                    <button
                      type="button"
                      onClick={() => {
                        playSfx("tap");
                        onGoStamp(resolvedMember.lookupKey);
                      }}
                      className="flex min-h-[32px] items-center justify-center gap-1 rounded-lg bg-[#FFC400] px-2.5 text-[11px] font-black text-[#050816] transition hover:brightness-105 active:scale-95"
                    >
                      <Stamp size={12} />
                      <span>แต้มครบ 10! กดเปิดบัตรแลกฟรี</span>
                    </button>
                  )}
                </div>
              )}

              {/* New Walk-in Customer Name -> Auto-create stamp card notice */}
              {!resolvedMember && autoCreateCandidate && (
                <div
                  className="rounded-xl border border-[#A6FF00]/45 bg-[#0C1F12] px-3 py-2 text-[11px]"
                  id="pos-member-autocreate-badge"
                >
                  <p className="font-extrabold text-[#A6FF00]">
                    ✨ สร้างบัตรสะสมแต้มให้อัตโนมัติ: “{autoCreateCandidate}”
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-300">
                    ลูกค้าไม่ต้องสมัครเอง · ครั้งหน้าพิมพ์ชื่อ “{autoCreateCandidate}” ระบบจำแต้มสะสมต่อเนื่องทันที
                  </p>
                </div>
              )}

              {memberOpen && (memberSearching || memberResults.length > 0 || autoCreateCandidate) && (
                <div
                  className="z-30 grid max-h-60 min-w-0 grid-cols-1 gap-1 overflow-y-auto rounded-2xl border border-[#00A651]/35 bg-[#0C1510] p-1.5 shadow-xl"
                  id="pos-member-picker"
                  role="listbox"
                  aria-label="เลือกสมาชิกสะสมแต้ม"
                >
                  {memberSearching && memberResults.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 py-3 text-xs text-[#94A3B8]">
                      <Loader2 size={14} className="animate-spin text-[#A6FF00]" /> กำลังค้นหาสมาชิก...
                    </div>
                  ) : (
                    <>
                      {autoCreateCandidate && (
                        <button
                          type="button"
                          id="pos-member-opt-autocreate"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            playSfx("tap");
                            setMemberCode(autoCreateCandidate);
                            setMemberOpen(false);
                          }}
                          className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border border-[#A6FF00]/35 bg-[#122619] px-2.5 py-1.5 text-left transition hover:bg-[#173221]"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-[#A6FF00]">
                              ✨ สร้างบัตรใหม่อัตโนมัติ “{autoCreateCandidate}”
                            </p>
                            <p className="text-[10px] text-slate-300">
                              ไม่ต้องใช้เบอร์โทร · สะสมแต้มทันทีที่กดบันทึกขาย
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-[#A6FF00] px-2 py-0.5 text-[10px] font-black text-[#050816]">
                            บัตรใหม่
                          </span>
                        </button>
                      )}
                      {memberResults.map((m, idx) => (
                        <button
                          key={m.userId}
                          id={`pos-member-opt-${idx}`}
                          type="button"
                          tabIndex={-1}
                          role="option"
                          aria-selected={resolvedMember?.userId === m.userId || activeMemberIdx === idx}
                          onMouseDown={(e) => e.preventDefault()}
                          onMouseEnter={() => setActiveMemberIdx(idx)}
                          onClick={() => selectMemberOption(m)}
                          className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left transition hover:bg-[#111D16] ${
                            activeMemberIdx === idx ? "bg-[#111D16]" : ""
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white">
                              {m.displayName}
                            </p>
                            {m.phone ? (
                              <p className="font-mono text-[10px] tabular-nums text-[#94A3B8]">
                                {formatSlipPhone(m.phone)}
                              </p>
                            ) : (
                              <p className="text-[10px] text-emerald-300/80">บัตรสะสมด้วยชื่อ</p>
                            )}
                          </div>
                          <span className="shrink-0 rounded-full border border-white/10 bg-[#060B08] px-2 py-0.5 font-sans text-[10px] tabular-nums text-[#FFC400]">
                            น้ำ {m.kratomPoints}/10 · ดอก {m.cannabisPoints}/10
                          </span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}

              {earnedStamps > 0 && (
                <p className="px-1 text-[11px] font-semibold tabular-nums text-[#A6FF00]">
                  {resolvedMember
                    ? `ปั๊มแต้มต่อเนื่องให้ “${resolvedMember.displayName}”: ${[
                        posEarned.kratomStamps > 0 ? `+${posEarned.kratomStamps} น้ำ` : null,
                        posEarned.cannabisStamps > 0 ? `+${posEarned.cannabisStamps} ดอก` : null,
                      ]
                        .filter(Boolean)
                        .join(" / ")}`
                    : autoCreateCandidate
                      ? `สร้างบัตรใหม่ + ปั๊มแต้มทันที: ${[
                          posEarned.kratomStamps > 0 ? `+${posEarned.kratomStamps} น้ำ` : null,
                          posEarned.cannabisStamps > 0 ? `+${posEarned.cannabisStamps} ดอก` : null,
                        ]
                          .filter(Boolean)
                          .join(" / ")}`
                      : `บิลนี้ได้รับ +${earnedStamps} แต้ม (${[
                          posEarned.kratomStamps > 0 ? `น้ำ +${posEarned.kratomStamps}` : null,
                          posEarned.cannabisStamps > 0 ? `ดอก +${posEarned.cannabisStamps}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}) เมื่อใส่ชื่อลูกค้า`}
                </p>
              )}
            </div>
          )}

          {/* Editable Actual Received Amount + Checkout */}
          <div className="grid min-w-0 grid-cols-1 gap-2.5 border-t border-[var(--fy-border)] pt-3">
            {!quotaMode && ticketEntries.length > 0 && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[#060B08] px-3 py-2">
                <div className="min-w-0">
                  <label
                    htmlFor="pos-actual-total"
                    className="block text-xs font-semibold text-white"
                  >
                    ยอดรับจริง (ปรับลดได้)
                  </label>
                  {totalDiff !== 0 ? (
                    <span className="text-[11px] tabular-nums text-[#94A3B8]">
                      ราคาป้าย ฿{listTotal} (
                      {totalDiff < 0 ? `ลด ฿${Math.abs(totalDiff)}` : `+฿${totalDiff}`})
                    </span>
                  ) : (
                    <span className="text-[11px] tabular-nums text-[#94A3B8]">
                      ราคาป้าย ฿{listTotal}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-xs font-semibold text-[#94A3B8]">฿</span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={actualInput}
                    placeholder={String(listTotal)}
                    onChange={(e) => setActualInput(e.target.value)}
                    className="min-h-10 w-24 rounded-lg border border-[var(--fy-border)] bg-[#0C1510] px-2 py-1 text-right font-mono text-base font-bold tabular-nums text-[#FFC400] focus:border-[#A6FF00] focus:outline-none sm:text-sm"
                    id="pos-actual-total"
                  />
                </div>
              </div>
            )}

            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-[#94A3B8]">
                {quotaMode ? "ยอดที่พนักงานเลือกจ่าย" : "ยอดสุทธิ"}
              </span>
              <span
                className="font-sans text-xl font-extrabold tabular-nums text-[#FFC400] sm:text-2xl"
                id="pos-total"
              >
                ฿{effectivePayable.toLocaleString("th-TH")}
              </span>
            </div>
            <button
              type="button"
              disabled={ticketEntries.length === 0 || busy}
              onClick={() => void checkout()}
              className={`jg-staff-btn-primary-cyber min-h-11 w-full px-4 text-sm tabular-nums disabled:opacity-40 ${
                ticketEntries.length > 0 && !busy ? "jg-step-cta-beacon" : ""
              }`}
              id="pos-checkout"
            >
              {busy ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <img
                  src={BRAND_ASSETS.ops_modern.pos_tablet}
                  alt=""
                  aria-hidden="true"
                  width={18}
                  height={18}
                  loading="lazy"
                  decoding="async"
                  className="size-4.5 shrink-0 object-contain"
                />
              )}
              <span>
                {quotaMode
                  ? `บันทึกใช้โควต้า (${quotaEmp.trim() || "พนง"}) · จ่าย ฿${effectivePayable.toLocaleString("th-TH")}`
                  : `บันทึกขาย · ฿${total.toLocaleString("th-TH")}`}
              </span>
            </button>
          </div>

          {/* Recent POS Bills & Quick VIP Slip Re-open Strip */}
          {mergedRecentBills.length > 0 && (
            <section
              className="grid min-w-0 grid-cols-1 gap-2 border-t border-[var(--fy-border)] pt-2.5"
              id="pos-recent-bills"
              data-smart-section="บิลขายล่าสุด"
              aria-label="บิลขายล่าสุด"
            >
              <button
                type="button"
                onClick={() => {
                  playSfx("tap");
                  setRecentOpen((v) => !v);
                }}
                className="flex items-center justify-between text-left text-xs font-bold text-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <History size={13} className="text-[#FFC400]" />
                  <span>บิลขายล่าสุด ({mergedRecentBills.length})</span>
                </span>
                {recentOpen ? (
                  <ChevronUp size={14} className="text-[#94A3B8]" />
                ) : (
                  <ChevronDown size={14} className="text-[#94A3B8]" />
                )}
              </button>

              {recentOpen && (
                <ul className="grid max-h-64 min-w-0 grid-cols-1 gap-2 overflow-y-auto pr-0.5">
                  {mergedRecentBills.map((entry, idx) => {
                    const ord = entry.kind === "session" ? entry.receipt : entry.order;
                    const code = ord.orderCode;
                    const amt = ord.total;
                    const createdAt = ord.createdAt;
                    const actor = ord.staffLabel?.trim() || staffName || "พนักงานกะ";
                    const seqNo = mergedRecentBills.length - idx;
                    const payMode =
                      entry.kind === "session"
                        ? entry.receipt.paymentMethod
                        : detectSlipPaymentMethod(entry.order.area);
                    const isTransfer = payMode === "qr";
                    const shortSummary = ord.items
                      .slice(0, 2)
                      .map((it) => `${shortenBillItemName(it.name, it.id)} ×${it.qty}`)
                      .join(" · ");
                    const extraCount = ord.items.length > 2 ? ` +${ord.items.length - 2}` : "";

                    return (
                      <li key={code} data-recent-pos-slip={code}>
                        <button
                          type="button"
                          onClick={() =>
                            entry.kind === "session"
                              ? openReceiptVipSlip(entry.receipt)
                              : openOrderVipSlip(entry.order)
                          }
                          className={`relative flex w-full flex-col gap-1.5 overflow-hidden rounded-xl border bg-[#060B08] p-2.5 pl-3.5 text-left text-xs transition active:scale-[0.99] ${
                            isTransfer
                              ? "border-sky-500/35 hover:border-sky-400/65"
                              : "border-emerald-500/35 hover:border-emerald-400/65"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-y-0 left-0 w-1 ${
                              isTransfer
                                ? "bg-gradient-to-b from-cyan-300 via-sky-400 to-blue-600"
                                : "bg-gradient-to-b from-[#A6FF00] via-emerald-400 to-emerald-600"
                            }`}
                          />

                          {/* Top Row: รายการที่ # + Code + Time + Operator */}
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span
                                className={`inline-flex shrink-0 items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[10px] font-black ${
                                  isTransfer
                                    ? "border-sky-400/40 bg-sky-500/15 text-sky-200"
                                    : "border-emerald-400/40 bg-emerald-500/15 text-[#A6FF00]"
                                }`}
                              >
                                <span>รายการที่</span>
                                <span className="font-mono tabular-nums">#{seqNo}</span>
                              </span>
                              <span className="truncate font-mono text-[11px] font-bold text-white">{code}</span>
                              <span className="text-[10px] tabular-nums text-[#94A3B8]">
                                · {formatShortBangkokTime(createdAt)}
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                              <UserCheck size={10} className="text-[#FFC400]" />
                              <span>{actor}</span>
                            </span>
                          </div>

                          {/* Bottom Row: Payment Pill + Short Items + High-Contrast Amount */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span
                                className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold ${
                                  isTransfer
                                    ? "border-sky-400/40 bg-sky-500/16 text-sky-300"
                                    : "border-emerald-400/40 bg-emerald-500/16 text-[#A6FF00]"
                                }`}
                              >
                                {isTransfer ? <Landmark size={11} /> : <MoneyBagMiniIcon size={11} />}
                                <span>{isTransfer ? "เงินโอน" : "เงินสด"}</span>
                              </span>
                              {shortSummary && (
                                <span className="inline-flex min-w-0 items-center gap-1 truncate text-[11px] font-medium text-slate-300">
                                  <ShoppingCart size={10} className="shrink-0 text-emerald-400" />
                                  <span className="truncate">
                                    {shortSummary}
                                    {extraCount}
                                  </span>
                                </span>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <span
                                className={`rounded-lg border px-2 py-0.5 font-sans text-xs font-black tabular-nums ${
                                  isTransfer
                                    ? "border-sky-400/40 bg-[#050C12] text-sky-300"
                                    : "border-emerald-400/40 bg-[#05100B] text-[#A6FF00]"
                                }`}
                              >
                                ฿{amt.toLocaleString("th-TH")}
                              </span>
                              <span className="rounded-lg border border-[#00A651]/45 bg-[#111D16] px-1.5 py-0.5 text-[10px] font-bold text-[#FFC400]">
                                สลิป
                              </span>
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </aside>
      </div>

      {/* VIP Customer Slip Card PNG Preview / Share / Download / Copy Modal */}
      <VipSlipModal
        data={vipSlipData}
        token={token}
        onClose={() => setVipSlipData(null)}
        setToast={setToast}
      />
    </div>
  );
}
