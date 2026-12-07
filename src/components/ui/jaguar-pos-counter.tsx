import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Loader2,
  Minus,
  Plus,
  Printer,
  ReceiptText,
  RotateCcw,
  Search,
  Stamp,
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
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import { THAI_DENOMS, ThaiCashBreakdownStrip, ThaiMoneyIcon } from "@/components/ui/thai-cash";
import { VipSlipModal } from "@/components/ui/vip-slip-modal";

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
  activeCls: string;
  dotCls: string;
}[] = [
  {
    id: "all",
    label: "ทั้งหมด",
    cue: "รวมทุกหมวด",
    icon: "/brand/pos/pos-cat-all.webp",
    activeCls: "border-amber-400/70 bg-gradient-to-br from-[#0c2919] to-[#1a1507] text-amber-200 shadow-md",
    dotCls: "bg-amber-400",
  },
  {
    id: "bottle",
    label: "น้ำสมุนไพร",
    cue: "เขียวสดชื่น · ดับกระหาย",
    icon: "/brand/pos/pos-cat-bottle.webp",
    activeCls: "border-emerald-500 bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-md shadow-emerald-600/25",
    dotCls: "bg-emerald-500",
  },
  {
    id: "flower",
    label: "ดอกกัญชา",
    cue: "ม่วงผ่อนคลาย · พรีเมียม",
    icon: "/brand/pos/pos-cat-flower.webp",
    activeCls: "border-purple-500 bg-gradient-to-br from-purple-600 to-fuchsia-700 text-white shadow-md shadow-purple-600/25",
    dotCls: "bg-purple-500",
  },
  {
    id: "smoke",
    label: "บุหรี่",
    cue: "ฟ้าคูลมิ้นต์ · แยกชัด",
    icon: "/brand/pos/pos-cat-smoke.webp",
    activeCls: "border-sky-500 bg-gradient-to-br from-sky-600 to-cyan-700 text-white shadow-md shadow-sky-600/25",
    dotCls: "bg-sky-500",
  },
  {
    id: "addon",
    label: "มิกเซอร์/เสริม",
    cue: "น้ำแข็ง · น้ำตาลสด · โรล",
    icon: "/brand/pos/pos-cat-addon.webp",
    activeCls: "border-teal-500 bg-gradient-to-br from-teal-600 to-emerald-800 text-white shadow-md shadow-teal-600/25",
    dotCls: "bg-teal-400",
  },
  {
    id: "combo",
    label: "ชุดโปร/คอมโบ",
    cue: "ส้มทอง · กระตุ้นตัดสินใจ",
    icon: "/brand/pos/pos-cat-combo.webp",
    activeCls: "border-amber-400 bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25",
    dotCls: "bg-amber-500",
  },
];

const SECTION_META: Record<
  Exclude<PosCat, "all">,
  {
    title: string;
    icon: string;
    badge: string;
    badgeCls: string;
    topBarCls: string;
    thumbCls: string;
    priceCls: string;
    plusCls: string;
    ringCls: string;
  }
> = {
  bottle: {
    title: "หมวดน้ำสมุนไพร 1 ลิตร",
    icon: "/brand/pos/pos-cat-bottle.webp",
    badge: "สมุนไพร 1 ลิตร · สดชื่นธรรมชาติ",
    badgeCls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    topBarCls: "from-emerald-500 to-teal-400",
    thumbCls: "bg-gradient-to-b from-emerald-500/10 to-[var(--fy-muted)]",
    priceCls: "text-emerald-700 dark:text-emerald-400",
    plusCls: "bg-emerald-600 group-hover:bg-emerald-700",
    ringCls: "!border-emerald-600 ring-2 ring-emerald-500/30",
  },
  flower: {
    title: "หมวดดอกกัญชาคัดเกรด",
    icon: "/brand/pos/pos-cat-flower.webp",
    badge: "ดอกคัดเกรด 20+ · ผ่อนคลายพรีเมียม",
    badgeCls: "bg-purple-500/15 text-purple-700 dark:text-purple-300",
    topBarCls: "from-purple-500 to-fuchsia-500",
    thumbCls: "bg-gradient-to-b from-purple-500/10 to-[var(--fy-muted)]",
    priceCls: "text-purple-700 dark:text-purple-300",
    plusCls: "bg-purple-600 group-hover:bg-purple-700",
    ringCls: "!border-purple-600 ring-2 ring-purple-500/30",
  },
  smoke: {
    title: "หมวดบุหรี่ซอง",
    icon: "/brand/pos/pos-cat-smoke.webp",
    badge: "บุหรี่ 20+ · คูลชัดจำง่าย",
    badgeCls: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
    topBarCls: "from-sky-500 to-cyan-400",
    thumbCls: "bg-gradient-to-b from-sky-500/10 to-[var(--fy-muted)]",
    priceCls: "text-sky-700 dark:text-sky-300",
    plusCls: "bg-sky-600 group-hover:bg-sky-700",
    ringCls: "!border-sky-600 ring-2 ring-sky-500/30",
  },
  addon: {
    title: "หมวดมิกเซอร์ & อุปกรณ์เสริม",
    icon: "/brand/pos/pos-cat-addon.webp",
    badge: "น้ำแข็ง · น้ำตาลสด · กระดาษโรล",
    badgeCls: "bg-teal-500/15 text-teal-700 dark:text-teal-300",
    topBarCls: "from-teal-400 to-emerald-500",
    thumbCls: "bg-gradient-to-b from-teal-500/12 to-[var(--fy-muted)]",
    priceCls: "text-teal-700 dark:text-teal-300",
    plusCls: "bg-teal-600 group-hover:bg-teal-700",
    ringCls: "!border-teal-500 ring-2 ring-teal-500/30",
  },
  combo: {
    title: "หมวดชุดคอมโบ & โปรเคาน์เตอร์",
    icon: "/brand/pos/pos-cat-combo.webp",
    badge: "โปรชุดคุ้ม · ตัดสินใจไว",
    badgeCls: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    topBarCls: "from-amber-500 to-orange-500",
    thumbCls: "bg-gradient-to-b from-amber-500/12 to-[var(--fy-muted)]",
    priceCls: "text-amber-700 dark:text-amber-300",
    plusCls: "bg-amber-500 group-hover:bg-amber-600",
    ringCls: "!border-amber-500 ring-2 ring-amber-500/30",
  },
};

function cutImageFor(image: string) {
  if (image.startsWith("/brand/menu-v2/") && image.endsWith(".webp") && !image.endsWith("-cut.webp")) {
    return image.replace(".webp", "-cut.webp");
  }
  return image;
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
      image: cutImageFor(m.image),
      inStock: m.inStock,
      stockQty: m.stockQty,
      stockLow: m.stockLow,
    }));

    const red = shop.menu.find((m) => m.id === "red");
    const silver = shop.menu.find((m) => m.id === "silver");
    const kai = shop.menu.find((m) => m.id === "kai");
    const mochi = shop.menu.find((m) => m.id === "mochi");

    const combos: Omit<PosProduct, "shortCode">[] = [
      {
        id: COMBO.id,
        name: COMBO.name,
        sub: "น้ำสมุนไพร 1L + ดอกคัดเกรด",
        price: COMBO.price,
        cat: "combo",
        image: "/brand/pos/pos-cat-combo.webp",
        inStock: true,
      },
      {
        id: COMBO_TRIO.id,
        name: COMBO_TRIO.name,
        sub: "น้ำสมุนไพร 3 × 1L (คละสูตรได้)",
        price: COMBO_TRIO.price,
        cat: "combo",
        image: red ? cutImageFor(red.image) : "/brand/pos/pos-cat-bottle.webp",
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
        image: mochi ? cutImageFor(mochi.image) : "/brand/pos/pos-cat-combo.webp",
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
  const listTotal = ticketEntries.reduce((s, e) => s + e.item.price * e.qty, 0);
  const total = actualInput.trim() === "" ? listTotal : Math.max(0, Math.floor(Number(actualInput) || 0));
  const totalDiff = total - listTotal;
  const totalCount = ticketEntries.reduce((s, e) => s + e.qty, 0);
  const cashNum = cashInput === "" ? total : Math.max(0, Math.floor(Number(cashInput) || 0));
  const changeDue = payMethod === "cash" ? Math.max(0, cashNum - total) : 0;
  const earnedStamps = Math.floor(total / 100);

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
    <div className="grid grid-cols-1 min-w-0 gap-3.5" id="staff-pos-panel">
      <MedallionSectionHeader
        icon="/brand/staff/nav-png/pos.png"
        title="แคชเชียร์หน้าร้าน · ขายด่วน POS"
        subtitle="JAGUAR SPK · ระบบขายหน้าร้าน 24 ชม."
        badge={totalCount > 0 ? `${totalCount} ชิ้น · ฿${total.toLocaleString("th-TH")}` : `${catalog.length} รายการ`}
      />

      <div className="grid grid-cols-1 min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* ── Left: Categorized Counter Menu ── */}
        <div className="grid grid-cols-1 min-w-0 gap-3.5">
          {/* 1-Tap Quick-Sell Top 3 Strip (uncramped on 390px mobile) */}
          {quickTop3.length > 0 && (
            <div className="grid grid-cols-3 gap-2" id="pos-quick-top3" aria-label="ปุ่มลัดสินค้าขายดี 3 อันดับ">
              {quickTop3.map((item) => {
                const qty = ticket.get(item.id)?.qty ?? 0;
                const isFlash = flashId === item.id;
                return (
                  <button
                    key={`quick-${item.id}`}
                    type="button"
                    onClick={() => addItem(item)}
                    className={`fy-card relative flex min-h-[92px] flex-col items-center justify-center gap-1 overflow-hidden p-2 text-center transition duration-150 sm:min-h-[64px] sm:flex-row sm:justify-start sm:gap-2 sm:text-left ${
                      isFlash
                        ? "scale-[0.96] !border-amber-400 ring-4 ring-emerald-400/55 shadow-lg"
                        : qty > 0
                          ? "!border-emerald-600 ring-1 ring-emerald-500/40"
                          : "hover:border-emerald-500/50 active:scale-95"
                    }`}
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="size-10 shrink-0 rounded-lg bg-[var(--fy-muted)] p-0.5 object-contain"
                    />
                    <div className="w-full min-w-0 flex-1">
                      <p className="truncate font-display text-[11px] font-extrabold leading-tight sm:text-xs">{item.name}</p>
                      <span className="mt-1 inline-block rounded-md border border-amber-400/55 bg-gradient-to-r from-amber-500/15 via-yellow-400/10 to-emerald-500/15 px-1.5 py-0.2 font-mono text-[11px] font-black text-emerald-700 dark:text-amber-300">
                        ฿{item.price}
                      </span>
                    </div>
                    {qty > 0 && (
                      <span className="absolute right-1.5 top-1.5 grid min-w-5 place-items-center rounded-full bg-emerald-600 px-1 text-[10px] font-black text-white">
                        ×{qty}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Category Pills with 3D Brand PNG Icons */}
          <div
            className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 lg:grid-cols-6 sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label="หมวดสินค้าเคาน์เตอร์"
          >
            {CAT_TABS.map((t) => {
              const on = cat === t.id;
              const count = t.id === "all" ? catalog.length : catalog.filter((p) => p.cat === t.id).length;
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
                  className={`flex min-h-[48px] shrink-0 snap-start items-center gap-2 rounded-2xl border px-3 py-1.5 text-left transition ${
                    on
                      ? t.activeCls
                      : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg)] hover:bg-[var(--fy-muted)]"
                  }`}
                >
                  <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full border border-amber-400/60 bg-black/20 p-0.5 shadow-xs">
                    <img src={t.icon} alt="" className="size-full object-contain" />
                  </span>
                  <div className="min-w-0">
                    <p className="whitespace-nowrap text-xs font-extrabold">{t.label}</p>
                    <p className={`font-mono text-[10px] font-bold ${on ? "text-white/85" : "text-[var(--fy-fg-m)]"}`}>
                      {count}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Grouped Product Grids */}
          {grouped.length === 0 ? (
            <div className="fy-card p-8 text-center text-sm text-[var(--fy-fg-m)]">ไม่พบสินค้าที่ตรงกับคำค้นหา</div>
          ) : (
            grouped.map((group) => (
              <section key={group.key} className="grid grid-cols-1 min-w-0 gap-2.5" aria-label={group.meta.title}>
                <div className="relative flex items-center justify-between gap-2 overflow-hidden rounded-2xl border border-amber-400/35 bg-gradient-to-r from-[#091f14] via-[#0e2a1b] to-[#171c14] px-3 py-2 text-white shadow-sm">
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b ${group.meta.topBarCls}`}
                  />
                  <div className="flex min-w-0 items-center gap-2.5 pl-1">
                    <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-amber-400/80 bg-black/40 p-0.5 shadow-[0_0_12px_rgb(245_158_11/0.3)]">
                      <img src={group.meta.icon} alt="" className="size-full object-contain" />
                    </span>
                    <h2 className="truncate font-display text-sm font-extrabold italic tracking-wide text-amber-50">
                      {group.meta.title}
                    </h2>
                  </div>
                  <span className="shrink-0 rounded-full border border-amber-400/60 bg-amber-400/15 px-2.5 py-0.5 font-mono text-[11px] font-black text-amber-300">
                    {group.items.length}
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
                        className={`fy-card group relative flex flex-col justify-between overflow-hidden p-2.5 text-left transition duration-150 ${
                          !item.inStock
                            ? "cursor-not-allowed opacity-50"
                            : isFlash
                              ? "scale-[0.96] !border-amber-400 ring-4 ring-emerald-400/60 shadow-lg"
                              : qty > 0
                                ? group.meta.ringCls
                                : "hover:-translate-y-0.5 hover:shadow-md"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${group.meta.topBarCls}`}
                        />
                        <span className={`absolute left-2 top-2.5 z-10 rounded-lg px-1.5 py-0.5 font-mono text-[10px] font-black tracking-tight ${group.meta.badgeCls}`}>
                          {item.shortCode}
                        </span>
                        {qty > 0 && (
                          <span className="absolute right-2 top-2.5 z-10 grid min-w-6 place-items-center rounded-full bg-emerald-600 px-1.5 py-0.5 text-xs font-extrabold text-white shadow">
                            ×{qty}
                          </span>
                        )}
                        {!item.inStock && (
                          <span className="absolute right-2 top-2.5 z-10 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            หมด
                          </span>
                        )}
                        {item.inStock &&
                          item.stockQty !== undefined &&
                          item.stockQty <= (item.stockLow ?? 5) && (
                            <span
                              className={`absolute ${qty > 0 ? "left-2 top-8" : "right-2 top-2.5"} z-10 inline-flex items-center gap-1 rounded-full border border-amber-400/70 bg-amber-500/90 px-2 py-0.5 text-[10px] font-black text-zinc-950 shadow-sm animate-pulse`}
                            >
                              เหลือ {item.stockQty}
                            </span>
                          )}
                        <div>
                          <div className={`grid h-24 w-full place-items-center rounded-xl p-2 ${group.meta.thumbCls}`}>
                            <img
                              src={item.image}
                              alt={item.shortCode}
                              className="h-20 w-20 object-contain transition-transform duration-200 group-hover:scale-105"
                              loading="lazy"
                            />
                          </div>
                          <p className="mt-2 flex items-center gap-1 font-display text-xs font-extrabold sm:text-sm">
                            <span className="truncate">{item.name}</span>
                            <img src={group.meta.icon} alt="" className="size-4 shrink-0 object-contain" />
                          </p>
                        </div>

                        <div className="mt-2 flex w-full items-center justify-between pt-0.5">
                          <span className="inline-flex items-center rounded-lg border border-amber-400/60 bg-gradient-to-r from-amber-500/15 via-yellow-400/12 to-emerald-500/15 px-2 py-0.5 font-mono text-sm font-black text-emerald-800 shadow-2xs dark:text-amber-300">
                            ฿{item.price}
                          </span>
                          <span className={`grid size-8 place-items-center rounded-full text-white shadow-xs transition ${group.meta.plusCls}`}>
                            <Plus size={15} />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* ── Right: Order Ticket & Register ── */}
        <aside className="fy-card flex min-w-0 flex-col gap-3.5 p-4 xl:sticky xl:top-20 xl:self-start" id="pos-register">
          <div className="flex items-center justify-between border-b border-[var(--fy-border)] pb-3">
            <div className="flex items-center gap-2.5">
              <img src="/brand/staff/nav-png/pos.png" alt="" className="size-8 object-contain" />
              <div>
                <p className="font-display text-sm font-extrabold">รายการสั่งซื้อปัจจุบัน</p>
                <p className="text-[11px] text-[var(--fy-fg-m)]">{totalCount} ชิ้นในบิล</p>
              </div>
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
                className="fy-ghost-btn !min-h-11 !px-3 !text-xs text-rose-600"
                aria-label="ล้างบิล"
                id="pos-clear"
              >
                <Trash2 size={14} /> ล้าง
              </button>
            )}
          </div>

          {/* Receipt confirmation banner after checkout */}
          {receipt && (
            <div className="grid grid-cols-1 min-w-0 gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs" id="pos-receipt">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 size={14} /> ปิดบิลสำเร็จ
                </span>
                <span className="font-mono font-extrabold">{receipt.orderCode}</span>
              </div>
              <p className="text-[var(--fy-fg-m)]">
                ยอด <b>฿{receipt.total.toLocaleString("th-TH")}</b> ·{" "}
                {receipt.paymentMethod === "cash" ? `เงินสด (ทอน ฿${receipt.changeDue})` : "โอน/QR"}
                {receipt.memberSnapshot && (
                  <span className="ml-1 font-bold text-amber-700 dark:text-amber-300">
                    · คุณ{receipt.memberSnapshot.nickname || receipt.memberSnapshot.displayName}
                  </span>
                )}
              </p>

              {/* Primary CTA: VIP Slip Card PNG */}
              <button
                type="button"
                onClick={() => openReceiptVipSlip(receipt)}
                id="pos-vip-slip-btn"
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-amber-400/75 bg-gradient-to-r from-[#091f14] via-[#123120] to-[#241b08] px-3 text-xs font-extrabold text-amber-200 shadow-sm transition hover:brightness-110 active:scale-[0.99]"
              >
                <img src="/brand/v4/png/128/member-card.png" alt="" className="size-5 shrink-0 object-contain" />
                การ์ดสลิป VIP (PNG)
              </button>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => printThermalReceipt(receipt)}
                  className="fy-ghost-btn flex-1 !min-h-11 !px-2.5 !text-xs"
                  id="pos-print-receipt"
                >
                  <Printer size={14} /> พิมพ์ใบเสร็จ
                </button>
                {stampTargetForReceipt && (
                  <button
                    type="button"
                    onClick={() => {
                      playSfx("tap");
                      onGoStamp(stampTargetForReceipt);
                    }}
                    className="fy-pill-btn flex-1 !min-h-11 !px-2.5 !text-xs"
                  >
                    <Stamp size={14} /> ปั๊มแต้ม
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Itemized list */}
          {ticketEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--fy-border)] py-8 text-center text-xs text-[var(--fy-fg-m)]">
              <ReceiptText size={24} className="mx-auto mb-1.5 opacity-55" />
              แตะเลือกรายการสินค้าเพื่อเปิดบิล
            </div>
          ) : (
            <ul className="grid grid-cols-1 min-w-0 max-h-64 gap-2 overflow-y-auto pr-1" id="pos-ticket-lines">
              {ticketEntries.map(({ item, qty }) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)]/70 p-2"
                >
                  <img
                    src={item.image}
                    alt=""
                    className="size-10 shrink-0 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] p-0.5 object-contain"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-extrabold">{item.name}</p>
                    <p className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      ฿{item.price * qty}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => decItem(item.id)}
                      aria-label={`ลด ${item.name}`}
                      className="grid size-11 place-items-center rounded-full border border-[var(--fy-border)] bg-[var(--fy-card)] transition active:scale-95 sm:size-10"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="w-6 text-center font-mono text-xs font-extrabold">{qty}</span>
                    <button
                      type="button"
                      onClick={() => addItem(item)}
                      aria-label={`เพิ่ม ${item.name}`}
                      className="grid size-11 place-items-center rounded-full bg-emerald-600 text-white shadow-2xs transition active:scale-95 sm:size-10"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Payment method selector */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                playSfx("tap");
                setPayMethod("cash");
              }}
              id="pos-pay-cash"
              className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-2.5 text-xs font-extrabold transition ${
                payMethod === "cash"
                  ? "border-emerald-600 bg-emerald-500/15 text-emerald-800 shadow-xs dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-200"
                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] opacity-80 hover:opacity-100"
              }`}
            >
              <img src="/brand/pos/pos-pay-cash-2026.webp" alt="" className="size-7 object-contain" />
              เงินสด
            </button>
            <button
              type="button"
              onClick={() => {
                playSfx("tap");
                setPayMethod("qr");
              }}
              id="pos-pay-qr"
              className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-2.5 text-xs font-extrabold transition ${
                payMethod === "qr"
                  ? "border-sky-600 bg-sky-500/15 text-sky-800 shadow-xs dark:border-sky-400 dark:bg-sky-500/20 dark:text-sky-200"
                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] opacity-80 hover:opacity-100"
              }`}
            >
              <img src="/brand/pos/pos-pay-qr-2026.webp" alt="" className="size-7 object-contain" />
              โอน / QR
            </button>
          </div>

          {/* Cash received & change calculator */}
          {payMethod === "cash" && total > 0 && (
            <div className="grid grid-cols-1 min-w-0 gap-2.5 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3" id="pos-cash-box">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-emerald-700 dark:text-emerald-300">รับเงินสด (แตะบวกแบงค์/เหรียญ)</span>
                <div className="flex items-center gap-1.5">
                  {cashInput !== "" && (
                    <button
                      type="button"
                      onClick={() => {
                        playSfx("remove");
                        setCashInput("");
                      }}
                      className="grid size-11 place-items-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)] sm:size-10"
                      title="ล้างยอดรับเงินสด"
                      aria-label="ล้างยอดรับเงินสด"
                      id="pos-cash-reset"
                    >
                      <RotateCcw size={14} />
                    </button>
                  )}
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={cashInput}
                    placeholder={String(total)}
                    onChange={(e) => setCashInput(e.target.value)}
                    className="min-h-11 w-24 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 py-1.5 text-right font-mono text-base font-extrabold text-[var(--fy-fg)] sm:text-sm"
                    id="pos-cash-input"
                  />
                </div>
              </div>

              {/* Quick Exact + Additive Banknotes */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playSfx("tap");
                    setCashInput(String(total));
                  }}
                  className="flex min-h-11 items-center justify-center rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-2 text-xs font-extrabold text-emerald-700 active:scale-95 dark:text-emerald-200"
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
                      const base = cashInput === "" ? 0 : Math.max(0, Math.floor(Number(cashInput) || 0));
                      setCashInput(String(base + n.value));
                    }}
                    id={`pos-tap-note-${n.value}`}
                    className="flex min-h-11 items-center justify-between gap-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 py-1 text-[11px] font-extrabold text-[var(--fy-fg)] transition hover:border-emerald-500/50 active:scale-95"
                  >
                    <ThaiMoneyIcon denom={n.value} size="xs" />
                    <span className="font-mono">+{n.value}</span>
                  </button>
                ))}
              </div>

              {/* Additive Coins */}
              <div className="grid grid-cols-3 gap-1.5">
                {THAI_DENOMS.filter((d) => d.kind === "coin").map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => {
                      playSfx("tap");
                      const base = cashInput === "" ? 0 : Math.max(0, Math.floor(Number(cashInput) || 0));
                      setCashInput(String(base + c.value));
                    }}
                    id={`pos-tap-coin-${c.value}`}
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 py-1 text-[11px] font-extrabold text-[var(--fy-fg)] transition hover:border-emerald-500/50 active:scale-95"
                  >
                    <ThaiMoneyIcon denom={c.value} size="xs" />
                    <span className="font-mono">+{c.value}</span>
                  </button>
                ))}
              </div>

              {/* Change Due */}
              <div className="grid grid-cols-1 min-w-0 gap-1.5 border-t border-[var(--fy-border)] pt-2 text-xs">
                <div className="flex items-baseline justify-between">
                  <span className="text-[var(--fy-fg-m)]">เงินทอนลูกค้า</span>
                  <span
                    className={`price text-lg font-extrabold ${
                      cashNum < total ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
                    }`}
                    id="pos-change"
                  >
                    {cashNum < total ? `ขาดอีก ฿${total - cashNum}` : `฿${changeDue}`}
                  </span>
                </div>
                {changeDue > 0 && (
                  <div>
                    <p className="mb-1 text-[10px] font-semibold text-[var(--fy-fg-m)]">หยิบทอนตามแบงค์/เหรียญ:</p>
                    <ThaiCashBreakdownStrip amount={changeDue} maxChips={6} size="xs" />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Member Quick-Picker Autocomplete + Free-Text Fallback */}
          <div
            className="relative grid grid-cols-1 min-w-0 gap-1.5"
            ref={memberBoxRef}
            onBlur={(e) => {
              if (!memberBoxRef.current?.contains(e.relatedTarget as Node)) {
                setMemberOpen(false);
                setActiveMemberIdx(-1);
              }
            }}
          >
            <div className="relative flex items-center">
              <Search size={14} className="pointer-events-none absolute left-3 text-[var(--fy-fg-m)]" />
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
                    if (!memberOpen) {
                      setMemberOpen(true);
                    }
                    if (memberResults.length > 0) {
                      setActiveMemberIdx((prev) => (prev + 1) % memberResults.length);
                    }
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    if (!memberOpen) {
                      setMemberOpen(true);
                    }
                    if (memberResults.length > 0) {
                      setActiveMemberIdx((prev) => (prev <= 0 ? memberResults.length - 1 : prev - 1));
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
                placeholder="ค้นหาสมาชิก ชื่อเล่น / เบอร์โทร / รหัส 6 หลัก"
                className="min-h-11 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-9 pr-11 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] sm:text-sm"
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
                  className="absolute right-0 grid size-11 place-items-center rounded-xl text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Matched VIP Chip */}
            {selectedMember && (
              <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-amber-500/45 bg-amber-500/12 px-2.5 py-1.5 text-[11px]">
                <div className="flex min-w-0 items-center gap-1.5">
                  <img src="/brand/v4/png/128/crown-vip.png" alt="" className="size-4 shrink-0 object-contain" />
                  <span className="truncate font-extrabold text-amber-800 dark:text-amber-200">
                    {selectedMember.displayName}
                  </span>
                </div>
                <span className="shrink-0 font-mono font-bold text-emerald-700 dark:text-emerald-300">
                  ใบ {selectedMember.kratomPoints}/10 · ดอก {selectedMember.cannabisPoints}/10
                </span>
              </div>
            )}

            {/* Live Autocomplete Dropdown */}
            {memberOpen && (memberSearching || memberResults.length > 0) && (
              <div
                className="z-30 grid grid-cols-1 min-w-0 max-h-60 gap-1 overflow-y-auto rounded-2xl border border-amber-500/40 bg-[var(--fy-card)] p-1.5 shadow-xl"
                id="pos-member-picker"
                role="listbox"
                aria-label="เลือกสมาชิกสะสมแต้ม"
              >
                {memberSearching && memberResults.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-3 text-xs text-[var(--fy-fg-m)]">
                    <Loader2 size={14} className="animate-spin" /> กำลังค้นหาสมาชิก...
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
                      className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left transition hover:bg-[var(--fy-muted)] active:scale-[0.99] ${
                        activeMemberIdx === idx ? "bg-[var(--fy-muted)] ring-2 ring-amber-400/70" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[var(--fy-fg)]">{m.displayName}</p>
                        {m.phone && (
                          <p className="font-mono text-[10px] text-[var(--fy-fg-m)]">{formatSlipPhone(m.phone)}</p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-lg bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        ใบ {m.kratomPoints}/10 · ดอก {m.cannabisPoints}/10
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}

            {earnedStamps > 0 && (
              <p className="px-1 text-[11px] font-semibold text-fuchsia-600 dark:text-fuchsia-400">
                บิลนี้สะสมได้ +{earnedStamps} แต้ม (ทุก ฿100 = 1 แต้ม)
              </p>
            )}
          </div>

          {/* Editable Actual Received Amount + Submit */}
          <div className="grid grid-cols-1 min-w-0 gap-2.5 border-t border-[var(--fy-border)] pt-3">
            {ticketEntries.length > 0 && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2">
                <div className="min-w-0">
                  <label htmlFor="pos-actual-total" className="block text-xs font-bold text-amber-800 dark:text-amber-300">
                    ยอดเงินจริงที่ได้รับ (แก้ได้)
                  </label>
                  {totalDiff !== 0 ? (
                    <span className="text-[11px] text-[var(--fy-fg-m)]">
                      ราคาป้าย ฿{listTotal} ({totalDiff < 0 ? `ลด ฿${Math.abs(totalDiff)}` : `+฿${totalDiff}`})
                    </span>
                  ) : (
                    <span className="text-[11px] text-[var(--fy-fg-m)]">เว้นว่าง = ใช้ราคาป้าย ฿{listTotal}</span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-amber-700 dark:text-amber-400">฿</span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={actualInput}
                    placeholder={String(listTotal)}
                    onChange={(e) => setActualInput(e.target.value)}
                    className="min-h-11 w-24 rounded-lg border border-amber-500/45 bg-[var(--fy-card)] px-2 py-1.5 text-right font-mono text-base font-extrabold text-amber-800 dark:text-amber-300"
                    id="pos-actual-total"
                  />
                </div>
              </div>
            )}

            <div className="flex items-baseline justify-between">
              <span className="text-sm font-bold text-[var(--fy-fg)]">ยอดรับจริงสุทธิ</span>
              <span className="price text-3xl font-extrabold text-emerald-600 dark:text-emerald-400" id="pos-total">
                ฿{total}
              </span>
            </div>
            <button
              type="button"
              disabled={ticketEntries.length === 0 || busy}
              onClick={() => void checkout()}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 text-sm font-extrabold text-white shadow-md shadow-emerald-600/25 transition hover:from-emerald-700 hover:to-teal-700 active:scale-[0.99] disabled:opacity-45 disabled:shadow-none"
              id="pos-checkout"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
              บันทึกขาย &amp; รับจริง ฿{total}
            </button>
          </div>
        </aside>
      </div>

      {/* ── Collapsible Recent POS Bills Strip for Historical VIP Slip Card PNG ── */}
      <section className="fy-card grid grid-cols-1 min-w-0 gap-2.5 p-3.5 sm:p-4" id="pos-recent-slips">
        <button
          type="button"
          onClick={() => {
            playSfx("tap");
            setRecentOpen((v) => !v);
          }}
          aria-expanded={recentOpen}
          className="flex min-h-11 w-full items-center justify-between gap-2 text-left"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-amber-400/65 bg-gradient-to-br from-[#091f14] to-[#1a1507] p-1">
              <img src="/brand/v4/png/128/member-card.png" alt="" className="size-full object-contain" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-extrabold text-[var(--fy-fg)]">
                บิล POS ล่าสุด · ออกการ์ดสลิป VIP ย้อนหลัง
              </p>
              <p className="truncate text-[11px] text-[var(--fy-fg-m)]">
                กดปุ่มการ์ดสลิป VIP (PNG) เพื่อส่งให้ลูกค้าทาง LINE ได้ทันที
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-full bg-[var(--fy-muted)] px-2.5 py-1 font-mono text-xs font-extrabold text-[var(--fy-fg)]">
              {mergedRecentBills.length} บิล
            </span>
            {recentOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
        </button>

        {recentOpen && (
          mergedRecentBills.length === 0 ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--fy-border)] py-5 text-xs text-[var(--fy-fg-m)]">
              <History size={15} /> ยังไม่มีบิลล่าสุดในระบบ — บันทึกขายหน้าร้านเพื่อออกการ์ดสลิป VIP
            </div>
          ) : (
            <div className="grid grid-cols-1 min-w-0 max-h-72 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-2">
              {mergedRecentBills.map((entry) => {
                const bill = entry.kind === "session" ? entry.receipt : entry.order;
                const method =
                  entry.kind === "session"
                    ? entry.receipt.paymentMethod
                    : detectSlipPaymentMethod(entry.order.area);
                const payIcon =
                  method === "cash"
                    ? "/brand/pos/pos-pay-cash-2026.webp"
                    : "/brand/pos/pos-pay-qr-2026.webp";
                const itemsPreview = bill.items
                  .slice(0, 2)
                  .map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}`)
                  .join(", ");
                const moreCount = Math.max(0, bill.items.length - 2);

                return (
                  <div
                    key={bill.orderCode}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)]/60 p-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img src={payIcon} alt="" className="size-8 shrink-0 object-contain" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-black text-[var(--fy-fg)]">{bill.orderCode}</span>
                          <span className="font-mono text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                            ฿{bill.total.toLocaleString("th-TH")}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-[var(--fy-fg-m)]">
                          {itemsPreview}
                          {moreCount > 0 ? ` +${moreCount}` : ""}
                        </p>
                        <p className="text-[10px] text-[var(--fy-fg-m)]">{formatShortBangkokTime(bill.createdAt)}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-recent-pos-slip={bill.orderCode}
                      onClick={() =>
                        entry.kind === "session"
                          ? openReceiptVipSlip(entry.receipt)
                          : openOrderVipSlip(entry.order)
                      }
                      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-amber-500/55 bg-gradient-to-r from-[#091f14] to-[#211907] px-3 text-xs font-extrabold text-amber-200 transition hover:brightness-110 active:scale-95"
                    >
                      <img src="/brand/v4/png/128/member-card.png" alt="" className="size-4 shrink-0 object-contain" />
                      สลิป VIP
                    </button>
                  </div>
                );
              })}
            </div>
          )
        )}
      </section>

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
