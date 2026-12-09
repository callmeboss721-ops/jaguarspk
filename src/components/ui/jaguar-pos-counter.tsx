import { useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  History,
  Loader2,
  Minus,
  Plus,
  Printer,
  QrCode,
  ReceiptText,
  RotateCcw,
  Search,
  Stamp,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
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
import { BrandStatusBadge } from "@/components/ui/brand-locked-assets";
import { BadgeIcon, badgeIconSrc, productBadgeIconName } from "@/components/ui/badge-icon";
import { computePosEarnedStamps } from "@/lib/member-helpers";

type PosCat = "all" | "bottle" | "flower" | "smoke" | "addon" | "combo";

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

const CAT_TABS: {
  id: PosCat;
  label: string;
  cue: string;
  icon: string;
}[] = [
  {
    id: "all",
    label: "ทั้งหมด",
    cue: "รวมทุกหมวด",
    icon: "/icons/3d/ui-crown.webp",
  },
  {
    id: "bottle",
    label: "น้ำสมุนไพร",
    cue: "เขียวสดชื่น · ดับกระหาย",
    icon: "/icons/3d/krt-red.webp",
  },
  {
    id: "flower",
    label: "ดอกกัญชา",
    cue: "คัดเกรด 20+ · พรีเมียม",
    icon: "/icons/3d/cnb-cat.webp",
  },
  {
    id: "smoke",
    label: "บุหรี่",
    cue: "ซองพร้อมหยิบ · แยกชัด",
    icon: "/icons/3d/smk-vess-red.webp",
  },
  {
    id: "addon",
    label: "มิกเซอร์/เสริม",
    cue: "น้ำแข็ง · น้ำตาลสด · โรล",
    icon: "/icons/3d/raw-ice.webp",
  },
  {
    id: "combo",
    label: "ชุดโปร/คอมโบ",
    cue: "ชุดคุ้ม · ตัดสินใจไว",
    icon: "/icons/3d/set-combo150.webp",
  },
];

const SECTION_META: Record<
  Exclude<PosCat, "all">,
  {
    title: string;
    icon: string;
    badge: string;
  }
> = {
  bottle: {
    title: "หมวดน้ำสมุนไพร 1 ลิตร",
    icon: "/icons/3d/krt-red.webp",
    badge: "สมุนไพร 1 ลิตร · สดชื่นธรรมชาติ",
  },
  flower: {
    title: "หมวดดอกกัญชาคัดเกรด",
    icon: "/icons/3d/cnb-cat.webp",
    badge: "ดอกคัดเกรด 20+ · ตัดคลังรวมเป็นกรัม (G)",
  },
  smoke: {
    title: "หมวดบุหรี่ซอง",
    icon: "/icons/3d/smk-vess-red.webp",
    badge: "บุหรี่ 20+ · คูลชัดจำง่าย",
  },
  addon: {
    title: "หมวดมิกเซอร์ & อุปกรณ์เสริม",
    icon: "/icons/3d/raw-ice.webp",
    badge: "น้ำแข็ง · น้ำตาลสด · กระดาษโรล",
  },
  combo: {
    title: "หมวดชุดคอมโบ & โปรเคาน์เตอร์",
    icon: "/icons/3d/set-combo150.webp",
    badge: "โปรชุดคุ้ม · ตัดสินใจไว",
  },
};

function posProductImageFor(id: string, cat: Exclude<PosCat, "all">, fallback: string): string {
  const iconName = productBadgeIconName(id, cat);
  return iconName ? badgeIconSrc(iconName) : fallback;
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
  const [vipSlipData, setVipSlipData] = useState<VipSlipCardData | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);

  const memberBoxRef = useRef<HTMLDivElement | null>(null);
  const memberSeqRef = useRef(0);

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

  // Debounced Member Quick-Picker live search via `staffSearchMembers`.
  useEffect(() => {
    if (!memberOpen || !token) {
      memberSeqRef.current += 1;
      setMemberSearching(false);
      return;
    }
    const q = memberCode.trim();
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
    }, 220);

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
        sub: "น้ำสมุนไพร 1L + ดอกคัดเกรด",
        price: COMBO.price,
        cat: "combo",
        image: badgeIconSrc("set-combo150"),
        inStock: true,
      },
      {
        id: COMBO_TRIO.id,
        name: COMBO_TRIO.name,
        sub: "น้ำสมุนไพร 3 × 1L (คละสูตรได้)",
        price: COMBO_TRIO.price,
        cat: "combo",
        image: badgeIconSrc("raw-bottles"),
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
        sub: "น้ำ 1L + โมชิ/ไมอามี่ + มิกเซอร์",
        price: COMBO_DUO.price,
        cat: "combo",
        image: badgeIconSrc("set-combo150"),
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
      cat === "all" ? ["bottle", "flower", "smoke", "addon", "combo"] : [cat];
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
    setReceipt(null);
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
        : [{ id: item.id, name: item.name, qty, price: item.price }];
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
  const cashNum = cashInput === "" ? total : Math.max(0, Math.floor(Number(cashInput) || 0));
  const changeDue = payMethod === "cash" ? Math.max(0, cashNum - total) : 0;
  const posEarned = useMemo(
    () => computePosEarnedStamps(expandedTicketItems, total),
    [expandedTicketItems, total],
  );
  const earnedStamps = posEarned.kratomStamps + posEarned.cannabisStamps;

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

  const checkout = async () => {
    if (ticketEntries.length === 0 || checkoutLockRef.current) return;
    if (payMethod === "cash" && cashNum < total) {
      playSfx("error");
      setToast({ msg: `รับเงินมาไม่พอ (ขาดอีก ฿${total - cashNum})`, error: true });
      return;
    }
    checkoutLockRef.current = true;
    setBusy(true);
    try {
      const merged = new Map<string, OrderLine>();
      for (const { item, qty } of ticketEntries) {
        const parts = item.expand
          ? item.expand.map((ex) => ({ ...ex, qty: ex.qty * qty }))
          : [{ id: item.id, name: item.name, qty, price: item.price }];
        for (const line of parts) {
          const prev = merged.get(line.id);
          if (prev) prev.qty += line.qty;
          else merged.set(line.id, { ...line });
        }
      }
      const submittedMember = (selectedMember?.lookupKey || memberCode).trim() || undefined;
      const sale = await staffCreatePosSale({
        data: {
          token,
          items: Array.from(merged.values()),
          paymentMethod: payMethod,
          actualTotal: actualInput.trim() === "" ? undefined : total,
          cashReceived: payMethod === "cash" ? cashNum : total,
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
      setReceipt(completedReceipt);
      setSessionReceipts((prev) => [completedReceipt, ...prev.filter((x) => x.orderCode !== sale.orderCode)].slice(0, 12));
      setTicket(new Map());
      setCashInput("");
      setActualInput("");
      setMemberCode("");
      setSelectedMember(null);
      setMemberOpen(false);
      setActiveMemberIdx(-1);
      setToast({ msg: `บันทึกขาย ${sale.orderCode} · รับจริง ฿${sale.total} แล้ว` });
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
      <MedallionSectionHeader
        icon="/icons/3d/ui-table.webp"
        title="แคชเชียร์หน้าร้าน POS"
        subtitle="แตะเลือกสินค้า คิดเงินทอนอัตโนมัติ ปั๊มแต้มแยกหมวดน้ำ/ดอก และออกสลิป VIP"
        badge={
          totalCount > 0
            ? `${totalCount} ชิ้น · ฿${total.toLocaleString("th-TH")}`
            : `${catalog.length} รายการ`
        }
      />

      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_350px]">
        {/* ── Left: Clean Matte Product Counter ── */}
        <div className="grid min-w-0 grid-cols-1 gap-4">
          {/* 1-Tap Quick-Sell Top 3 Strip */}
          {quickTop3.length > 0 && (
            <div
              className="grid grid-cols-3 gap-2.5"
              id="pos-quick-top3"
              aria-label="ปุ่มลัดสินค้าขายดี 3 อันดับ"
            >
              {quickTop3.map((item) => {
                const qty = ticket.get(item.id)?.qty ?? 0;
                const isFlash = flashId === item.id;
                return (
                  <button
                    key={`quick-${item.id}`}
                    type="button"
                    onClick={() => addItem(item)}
                    className={`fy-card relative flex min-h-[84px] flex-col items-center justify-center gap-1.5 p-2.5 text-center transition duration-150 sm:min-h-[64px] sm:flex-row sm:justify-start sm:gap-2.5 sm:text-left ${
                      isFlash
                        ? "scale-[0.97] !border-[#A6FF00]"
                        : qty > 0
                          ? "!border-[#A6FF00]/70"
                          : "hover:border-[#00A651]/55 active:scale-95"
                    }`}
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="size-10 shrink-0 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
                    />
                    <div className="w-full min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold leading-tight text-white">
                        {item.name}
                      </p>
                      <span className="mt-0.5 inline-block font-mono text-xs font-bold tabular-nums text-[#FFC400]">
                        ฿{item.price}
                      </span>
                    </div>
                    {qty > 0 && (
                      <span className="absolute right-2 top-2 grid min-w-5 place-items-center rounded-full bg-[#A6FF00] px-1.5 font-mono text-[10px] font-extrabold tabular-nums text-[#050816]">
                        ×{qty}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Segmented Category Pill Bar */}
          <div
            className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-[#00A651]/25 bg-[#0C1510] p-1 sm:w-fit [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label="หมวดสินค้าเคาน์เตอร์"
          >
            {CAT_TABS.map((t) => {
              const on = cat === t.id;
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
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap transition ${
                    on
                      ? "bg-[#A6FF00] text-[#050816]"
                      : "text-[#94A3B8] hover:text-white"
                  }`}
                >
                  <img src={t.icon} alt="" className="size-5 shrink-0 object-contain" />
                  <span>{t.label}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      on ? "font-extrabold text-[#050816]" : "opacity-75"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Grouped Product Grids */}
          {grouped.length === 0 ? (
            <div className="fy-card flex flex-col items-center justify-center gap-2.5 p-8 text-center text-xs text-[#94A3B8]">
              <img
                src="/brand/mascot/3064.png"
                alt="ไม่พบสินค้า"
                className="h-20 w-20 object-contain"
              />
              <p className="font-semibold text-white">ไม่พบสินค้าที่ตรงกับคำค้นหา</p>
            </div>
          ) : (
            grouped.map((group) => (
              <section
                key={group.key}
                className="grid min-w-0 grid-cols-1 gap-2.5"
                aria-label={group.meta.title}
              >
                <div className="flex items-center justify-between px-0.5">
                  <div className="flex items-center gap-2">
                    <img src={group.meta.icon} alt="" className="size-6 shrink-0 object-contain" />
                    <h2 className="text-xs font-bold text-white">
                      {group.meta.title}
                    </h2>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
                    {group.items.length} รายการ
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {group.items.map((item) => {
                    const qty = ticket.get(item.id)?.qty ?? 0;
                    const isFlash = flashId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!item.inStock}
                        onClick={() => addItem(item)}
                        id={`pos-item-${item.id}`}
                        className={`fy-card group relative flex flex-col justify-between p-3 text-left transition duration-150 ${
                          !item.inStock
                            ? "cursor-not-allowed opacity-45"
                            : isFlash
                              ? "scale-[0.97] !border-[#A6FF00]"
                              : qty > 0
                                ? "!border-[#A6FF00]/75"
                                : "hover:border-[#00A651]/55"
                        }`}
                      >
                        {qty > 0 && (
                          <span className="absolute right-2.5 top-2.5 z-10 grid min-w-6 place-items-center rounded-full bg-[#A6FF00] px-1.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums text-[#050816]">
                            ×{qty}
                          </span>
                        )}
                        {!item.inStock && (
                          <span className="absolute right-2 top-2 z-10">
                            <BrandStatusBadge kind="out-stock" size="xs" />
                          </span>
                        )}
                        {item.inStock &&
                          item.stockQty !== undefined &&
                          item.stockQty <= (item.stockLow ?? 5) && (
                            <span
                              className={`absolute ${
                                qty > 0 ? "left-2 top-2" : "right-2 top-2"
                              } z-10`}
                              title={`เหลือ ${item.stockQty}`}
                            >
                              <BrandStatusBadge
                                kind="low-stock"
                                size="xs"
                                alt={`สต็อกใกล้หมด (เหลือ ${item.stockQty})`}
                              />
                            </span>
                          )}

                        <div>
                          <div className="grid h-24 w-full place-items-center rounded-xl border border-white/5 bg-[#060B08] p-2">
                            <img
                              src={item.image}
                              alt={item.shortCode}
                              className="h-20 w-20 object-contain transition-transform duration-200 group-hover:scale-105"
                              loading="lazy"
                            />
                          </div>
                          <p className="mt-2.5 truncate text-xs font-semibold text-white sm:text-sm">
                            {item.name}
                          </p>
                          <p className="truncate text-[11px] text-[#94A3B8]">{item.sub}</p>
                        </div>

                        <div className="mt-2 flex w-full items-center justify-between pt-1">
                          <span className="font-mono text-sm font-bold tabular-nums text-[#FFC400]">
                            ฿{item.price}
                          </span>
                          <BadgeIcon name="ui-plus" size="md" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* ── Right: Checkout Terminal & Cash Keypad Register ── */}
        <aside
          className="fy-card flex min-w-0 flex-col gap-3.5 p-4 xl:sticky xl:top-20 xl:self-start"
          id="pos-register"
        >
          <div className="flex items-center justify-between border-b border-[var(--fy-border)] pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold text-white">บิลปัจจุบัน</p>
                {totalCount > 0 && <BrandStatusBadge kind="preparing" size="xs" />}
              </div>
              <p className="text-xs tabular-nums text-[#94A3B8]">{totalCount} ชิ้นในรายการ</p>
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
                className="jg-clean-btn-danger !min-h-[38px] !px-3 !text-xs"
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
              className="grid min-w-0 grid-cols-1 gap-2 rounded-2xl border border-[#00A651]/45 bg-[#0D1F10] p-3.5 text-xs"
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

              {((receipt.kratomEarned ?? 0) > 0 || (receipt.cannabisEarned ?? 0) > 0) && (
                <div className="rounded-xl border border-[#A6FF00]/30 bg-[#060B08] px-3 py-1.5 text-[11px] font-semibold text-[#A6FF00]">
                  ปั๊มแต้มอัตโนมัติแล้ว:{" "}
                  {[
                    (receipt.kratomEarned ?? 0) > 0 ? `+${receipt.kratomEarned} น้ำ` : null,
                    (receipt.cannabisEarned ?? 0) > 0 ? `+${receipt.cannabisEarned} ดอก` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  {receipt.staffLabel ? ` (โดย ${receipt.staffLabel})` : ""}
                </div>
              )}

              <button
                type="button"
                onClick={() => openReceiptVipSlip(receipt)}
                id="pos-vip-slip-btn"
                className="fy-pill-btn !min-h-[42px] w-full"
              >
                <Ticket size={14} /> การ์ดสลิป VIP (PNG)
              </button>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => printThermalReceipt(receipt)}
                  className="jg-clean-btn flex-1 !min-h-[40px] !px-2.5 !text-xs"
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
                    className="jg-clean-btn flex-1 !min-h-[40px] !px-2.5 !text-xs"
                  >
                    <BadgeIcon name="ui-stamp" size="xs" /> บัตรแต้ม
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Itemized list */}
          {ticketEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--fy-border)] py-6 text-center text-xs text-[#94A3B8]">
              <img
                src="/brand/mascot/3064.png"
                alt="ยังไม่มีรายการในบิล"
                className="h-16 w-16 object-contain opacity-90"
              />
              <span>แตะเลือกรายการสินค้าด้านซ้ายเพื่อเปิดบิล</span>
            </div>
          ) : (
            <ul
              className="grid max-h-64 min-w-0 grid-cols-1 gap-2 overflow-y-auto pr-1"
              id="pos-ticket-lines"
            >
              {ticketEntries.map(({ item, qty }) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--fy-border)] bg-[#060B08] p-2"
                >
                  <img
                    src={item.image}
                    alt=""
                    className="size-9 shrink-0 object-contain"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">
                      {item.name}
                    </p>
                    <p className="font-mono text-xs font-bold tabular-nums text-[#FFC400]">
                      ฿{item.price * qty}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => decItem(item.id)}
                      aria-label={`ลด ${item.name}`}
                      className="grid size-11 place-items-center rounded-xl border border-[var(--fy-border)] bg-[#111D16] text-white transition active:scale-95"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="w-6 text-center font-mono text-xs font-bold tabular-nums text-white">{qty}</span>
                    <button
                      type="button"
                      onClick={() => addItem(item)}
                      aria-label={`เพิ่ม ${item.name}`}
                      className="grid size-11 place-items-center rounded-xl bg-[#A6FF00] text-[#050816] transition active:scale-95"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Segmented Payment Method Selector */}
          <div className="grid grid-cols-2 gap-1 rounded-2xl border border-[var(--fy-border)] bg-[#060B08] p-1">
            <button
              type="button"
              onClick={() => {
                playSfx("tap");
                setPayMethod("cash");
              }}
              id="pos-pay-cash"
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                payMethod === "cash"
                  ? "bg-[#00A651] text-white"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              <BadgeIcon name="ui-ledger" size="sm" />
              เงินสด
            </button>
            <button
              type="button"
              onClick={() => {
                playSfx("tap");
                setPayMethod("qr");
              }}
              id="pos-pay-qr"
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                payMethod === "qr"
                  ? "bg-[#38BDF8] text-[#050816]"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              <BadgeIcon name="ui-qr-scan" size="sm" />
              โอน / QR
            </button>
          </div>

          {/* Cash Received & Change Calculator (Numeric Keypad + Thai Banknotes Switcher) */}
          {payMethod === "cash" && total > 0 && (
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
                    placeholder={String(total)}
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
                      setCashInput(String(total));
                    }}
                    className="flex min-h-10 items-center justify-center rounded-xl border border-[#00A651]/50 bg-[#00A651]/20 px-2.5 text-xs font-bold tabular-nums text-[#A6FF00] transition hover:bg-[#00A651]/30 active:scale-95"
                    id="pos-cash-exact"
                  >
                    รับพอดี ฿{total.toLocaleString("th-TH")}
                  </button>
                  <FintechAmountKeypad
                    id="pos-cash-keypad"
                    label="ยอดรับเงินสดจากลูกค้า"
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
                        setCashInput(String(total));
                      }}
                      className="flex min-h-10 items-center justify-center rounded-xl border border-[#00A651]/50 bg-[#00A651]/20 px-2 text-xs font-bold tabular-nums text-[#A6FF00] active:scale-95"
                      id="pos-cash-exact"
                    >
                      พอดี ฿{total}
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
                  <span className="font-semibold text-[#94A3B8]">เงินทอนลูกค้า</span>
                  <span
                    className={`font-mono text-base font-extrabold tabular-nums ${
                      cashNum < total
                        ? "text-[#EF4444]"
                        : "text-[#00A651]"
                    }`}
                    id="pos-change"
                  >
                    {cashNum < total ? `ขาดอีก ฿${(total - cashNum).toLocaleString("th-TH")}` : `฿${changeDue.toLocaleString("th-TH")}`}
                  </span>
                </div>
                {changeDue > 0 && (
                  <ThaiCashBreakdownStrip amount={changeDue} maxChips={6} size="xs" />
                )}
              </div>
            </div>
          )}

          {/* Member Quick-Picker Autocomplete & Auto-Stamp Sync */}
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
                  } else if (e.key === "Enter" && memberOpen && memberResults.length > 0) {
                    const targetIdx = activeMemberIdx >= 0 ? activeMemberIdx : 0;
                    const chosen = memberResults[targetIdx];
                    if (chosen) {
                      e.preventDefault();
                      selectMemberOption(chosen);
                    }
                  } else if (e.key === "Escape" && memberOpen) {
                    e.preventDefault();
                    setMemberOpen(false);
                    setActiveMemberIdx(-1);
                  }
                }}
                placeholder="ผูกสมาชิก (ชื่อเล่น / เบอร์โทร · ปั๊มแต้มอัตโนมัติ)"
                aria-label="ผูกสมาชิกด้วยชื่อเล่นหรือเบอร์โทร"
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

            {selectedMember && (
              <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-[#FFC400]/35 bg-[#0D1F10] px-3 py-1.5 text-[11px]">
                <div className="flex min-w-0 items-center gap-1.5">
                  <BadgeIcon name="ui-crown" size="xs" />
                  <span className="truncate font-semibold text-white">
                    {selectedMember.displayName}
                  </span>
                </div>
                <span className="shrink-0 font-mono tabular-nums text-[#FFC400]">
                  น้ำ {selectedMember.kratomPoints}/10 · ดอก {selectedMember.cannabisPoints}/10
                </span>
              </div>
            )}

            {memberOpen && (memberSearching || memberResults.length > 0) && (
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
                  memberResults.map((m, idx) => (
                    <button
                      key={m.userId}
                      id={`pos-member-opt-${idx}`}
                      type="button"
                      tabIndex={-1}
                      role="option"
                      aria-selected={selectedMember?.userId === m.userId || activeMemberIdx === idx}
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
                        {m.phone && (
                          <p className="font-mono text-[10px] tabular-nums text-[#94A3B8]">
                            {formatSlipPhone(m.phone)}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-full border border-white/10 bg-[#060B08] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[#FFC400]">
                        น้ำ {m.kratomPoints}/10 · ดอก {m.cannabisPoints}/10
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}

            {earnedStamps > 0 && (
              <p className="px-1 text-[11px] font-semibold tabular-nums text-[#A6FF00]">
                {selectedMember || memberCode.trim()
                  ? `ปั๊มแต้มอัตโนมัติทันทีที่ขาย: ${[
                      posEarned.kratomStamps > 0 ? `+${posEarned.kratomStamps} น้ำ` : null,
                      posEarned.cannabisStamps > 0 ? `+${posEarned.cannabisStamps} ดอก` : null,
                    ]
                      .filter(Boolean)
                      .join(" / ")} (บันทึกชื่อ ${staffName || "พนักงาน"})`
                  : `บิลนี้ได้รับ +${earnedStamps} แต้ม (${[
                      posEarned.kratomStamps > 0 ? `น้ำ +${posEarned.kratomStamps}` : null,
                      posEarned.cannabisStamps > 0 ? `ดอก +${posEarned.cannabisStamps}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}) เมื่อผูกสมาชิก`}
              </p>
            )}
          </div>

          {/* Editable Actual Received Amount + Checkout */}
          <div className="grid min-w-0 grid-cols-1 gap-2.5 border-t border-[var(--fy-border)] pt-3">
            {ticketEntries.length > 0 && (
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
              <span className="text-xs font-medium text-[#94A3B8]">ยอดสุทธิ</span>
              <span
                className="font-mono text-2xl font-extrabold tabular-nums text-[#FFC400] sm:text-3xl"
                id="pos-total"
              >
                ฿{total.toLocaleString("th-TH")}
              </span>
            </div>
            <button
              type="button"
              disabled={ticketEntries.length === 0 || busy}
              onClick={() => void checkout()}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#A6FF00] px-4 text-sm font-extrabold tabular-nums text-[#050816] transition hover:brightness-105 active:scale-[0.99] disabled:opacity-40"
              id="pos-checkout"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <BadgeIcon name="ui-verify" size="sm" />}
              บันทึกขาย · ฿{total.toLocaleString("th-TH")}
            </button>
          </div>

          {/* Recent POS Bills & Quick VIP Slip Re-open Strip */}
          {mergedRecentBills.length > 0 && (
            <section
              className="grid min-w-0 grid-cols-1 gap-2 border-t border-[var(--fy-border)] pt-3"
              id="pos-recent-bills"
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
                <ul className="grid max-h-56 min-w-0 grid-cols-1 gap-1.5 overflow-y-auto pr-0.5">
                  {mergedRecentBills.map((entry) => {
                    const code = entry.kind === "session" ? entry.receipt.orderCode : entry.order.orderCode;
                    const amt = entry.kind === "session" ? entry.receipt.total : entry.order.total;
                    const createdAt = entry.kind === "session" ? entry.receipt.createdAt : entry.order.createdAt;
                    const payMode =
                      entry.kind === "session"
                        ? entry.receipt.paymentMethod
                        : detectSlipPaymentMethod(entry.order.area);
                    return (
                      <li key={code} data-recent-pos-slip={code}>
                        <button
                          type="button"
                          onClick={() =>
                            entry.kind === "session"
                              ? openReceiptVipSlip(entry.receipt)
                              : openOrderVipSlip(entry.order)
                          }
                          className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[#060B08] px-2.5 py-1.5 text-left text-xs transition hover:border-[#00A651]/60 active:scale-[0.99]"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-mono text-xs font-bold text-white">
                              {code}{" "}
                              <span className="font-sans text-[10px] font-semibold text-[#94A3B8]">
                                · {payMode === "qr" ? "โอน/QR" : "เงินสด"}
                              </span>
                            </p>
                            <p className="text-[10px] tabular-nums text-[#94A3B8]">
                              {formatShortBangkokTime(createdAt)}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span className="font-mono text-xs font-extrabold tabular-nums text-[#FFC400]">
                              ฿{amt.toLocaleString("th-TH")}
                            </span>
                            <span className="rounded-lg border border-[#00A651]/45 bg-[#111D16] px-2 py-0.5 text-[10px] font-bold text-[#A6FF00]">
                              สลิป PNG
                            </span>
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
