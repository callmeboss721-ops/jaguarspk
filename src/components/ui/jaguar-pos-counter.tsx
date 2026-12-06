import { useMemo, useState } from "react";
import { CheckCircle2, Loader2, Minus, Plus, Printer, ReceiptText, RotateCcw, Stamp, Trash2 } from "lucide-react";
import { COMBO, LINE_ID } from "@/lib/catalog";
import { useShop } from "@/lib/loyalty";
import { staffCreatePosSale, type OrderLine, type OrderView, type PosPaymentMethod } from "@/lib/ops-api";
import { playSfx } from "@/lib/sfx";
import { THAI_DENOMS, ThaiCashBreakdownStrip, ThaiMoneyIcon } from "@/components/ui/thai-cash";
import { formatShortCode } from "@/components/ui/item-svg-icons";

type PosCat = "all" | "bottle" | "flower" | "smoke" | "combo";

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
    activeCls: "border-slate-700 bg-gradient-to-br from-slate-800 to-slate-950 text-white shadow-md shadow-slate-900/20",
    dotCls: "bg-slate-400",
  },
  {
    id: "bottle",
    label: "น้ำสมุนไพร 1L",
    cue: "เขียวสดชื่น · ดับกระหาย",
    icon: "/brand/pos/pos-cat-bottle.webp",
    activeCls: "border-emerald-600 bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-md shadow-emerald-600/25",
    dotCls: "bg-emerald-500",
  },
  {
    id: "flower",
    label: "ดอกกัญชา",
    cue: "ม่วงผ่อนคลาย · พรีเมียม",
    icon: "/brand/pos/pos-cat-flower.webp",
    activeCls: "border-purple-600 bg-gradient-to-br from-purple-600 to-fuchsia-700 text-white shadow-md shadow-purple-600/25",
    dotCls: "bg-purple-500",
  },
  {
    id: "smoke",
    label: "บุหรี่",
    cue: "ฟ้าคูลมิ้นต์ · แยกชัด",
    icon: "/brand/pos/pos-cat-smoke.webp",
    activeCls: "border-sky-600 bg-gradient-to-br from-sky-600 to-cyan-700 text-white shadow-md shadow-sky-600/25",
    dotCls: "bg-sky-500",
  },
  {
    id: "combo",
    label: "ชุดคอมโบ/โปร",
    cue: "ส้มทอง · กระตุ้นตัดสินใจ",
    icon: "/brand/pos/pos-cat-combo.webp",
    activeCls: "border-amber-500 bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25",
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
    badge: "HERBAL 1L · สดชื่นธรรมชาติ",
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
    badge: "FLOWER 20+ · ผ่อนคลายพรีเมียม",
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
    badge: "TOBACCO 20+ · คูลชัดจำง่าย",
    badgeCls: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
    topBarCls: "from-sky-500 to-cyan-400",
    thumbCls: "bg-gradient-to-b from-sky-500/10 to-[var(--fy-muted)]",
    priceCls: "text-sky-700 dark:text-sky-300",
    plusCls: "bg-sky-600 group-hover:bg-sky-700",
    ringCls: "!border-sky-600 ring-2 ring-sky-500/30",
  },
  combo: {
    title: "หมวดชุดคอมโบ & โปรเคาน์เตอร์",
    icon: "/brand/pos/pos-cat-combo.webp",
    badge: "COMBO DEAL · คุ้มตัดสินใจไว",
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

type ReceiptState = (OrderView & { paymentMethod: PosPaymentMethod; cashReceived: number; changeDue: number; memberCode?: string }) | null;

export function JaguarPosCounter({
  token,
  staffName,
  search,
  onSaleRecorded,
  onError,
  setToast,
  onGoStamp,
}: {
  token: string;
  staffName: string;
  search: string;
  onSaleRecorded: () => void;
  onError: (e: unknown) => void;
  setToast: (t: { msg: string; error?: boolean } | null) => void;
  onGoStamp: (memberCode: string) => void;
}) {
  const shop = useShop();
  const [cat, setCat] = useState<PosCat>("all");
  const [ticket, setTicket] = useState<Map<string, { item: PosProduct; qty: number }>>(() => new Map());
  const [payMethod, setPayMethod] = useState<PosPaymentMethod>("cash");
  const [cashInput, setCashInput] = useState("");
  const [memberCode, setMemberCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptState>(null);
  const [flashId, setFlashId] = useState<string | null>(null);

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

    const combos: Omit<PosProduct, "shortCode">[] = [
      {
        id: COMBO.id,
        name: COMBO.name,
        sub: "น้ำสมุนไพร + ดอก",
        price: COMBO.price,
        cat: "combo",
        image: "/brand/pos/pos-cat-combo.webp",
        inStock: true,
      },
      ...(red
        ? [
            {
              id: "pos-trio-red",
              name: "เซต 3 ขวด แดง",
              sub: "3 × 1L",
              price: red.price * 3,
              cat: "combo" as const,
              image: cutImageFor(red.image),
              inStock: red.inStock,
              expand: [{ id: red.id, name: red.name, qty: 3, price: red.price }],
            },
          ]
        : []),
      ...(silver
        ? [
            {
              id: "pos-trio-silver",
              name: "เซต 3 ขวด เงิน",
              sub: "3 × 1L",
              price: silver.price * 3,
              cat: "combo" as const,
              image: cutImageFor(silver.image),
              inStock: silver.inStock,
              expand: [{ id: silver.id, name: silver.name, qty: 3, price: silver.price }],
            },
          ]
        : []),
      ...(kai
        ? [
            {
              id: "pos-trio-kai",
              name: "เซต 3 ขวด ไก่",
              sub: "3 × 1L",
              price: kai.price * 3,
              cat: "combo" as const,
              image: cutImageFor(kai.image),
              inStock: kai.inStock,
              expand: [{ id: kai.id, name: kai.name, qty: 3, price: kai.price }],
            },
          ]
        : []),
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
    const order: Exclude<PosCat, "all">[] = cat === "all" ? ["bottle", "flower", "smoke", "combo"] : [cat];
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
    setTicket((prev) => {
      const next = new Map(prev);
      const cur = next.get(id);
      if (!cur) return prev;
      if (cur.qty <= 1) next.delete(id);
      else next.set(id, { ...cur, qty: cur.qty - 1 });
      return next;
    });
  };

  const [actualInput, setActualInput] = useState("");
  const ticketEntries = Array.from(ticket.values());
  const listTotal = ticketEntries.reduce((s, e) => s + e.item.price * e.qty, 0);
  const total = actualInput.trim() === "" ? listTotal : Math.max(0, Math.floor(Number(actualInput) || 0));
  const totalDiff = total - listTotal;
  const totalCount = ticketEntries.reduce((s, e) => s + e.qty, 0);
  const cashNum = cashInput === "" ? total : Math.max(0, Math.floor(Number(cashInput) || 0));
  const changeDue = payMethod === "cash" ? Math.max(0, cashNum - total) : 0;
  const earnedStamps = Math.floor(total / 100);

  const checkout = async () => {
    if (ticketEntries.length === 0 || busy) return;
    if (payMethod === "cash" && cashNum < total) {
      playSfx("error");
      setToast({ msg: `รับเงินมาไม่พอ (ขาดอีก ฿${total - cashNum})`, error: true });
      return;
    }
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
      const sale = await staffCreatePosSale({
        data: {
          token,
          items: Array.from(merged.values()),
          paymentMethod: payMethod,
          actualTotal: actualInput.trim() === "" ? undefined : total,
          cashReceived: payMethod === "cash" ? cashNum : total,
          memberCode: memberCode.trim() || undefined,
          staffLabel: staffName,
        },
      });
      playSfx("cashier");
      setReceipt({ ...sale, memberCode: memberCode.trim() || undefined });
      setTicket(new Map());
      setCashInput("");
      setActualInput("");
      setToast({ msg: `บันทึกขาย ${sale.orderCode} · รับจริง ฿${sale.total} แล้ว` });
      onSaleRecorded();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  const printThermalReceipt = (r: NonNullable<ReceiptState>) => {
    const win = window.open("", "_blank", "width=340,height=600");
    if (!win) {
      setToast({ msg: "เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป", error: true });
      return;
    }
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
      <p class="sub">Midnight Delivery · บุญศิริ ซอย 6<br>ใบเสร็จเคาน์เตอร์ #${esc(r.orderCode)}<br>${esc(when)}</p>
      <hr><table>${rows}</table><hr>
      <table>
        <tr class="tot"><td>รวมสุทธิ</td><td style="text-align:right">฿${r.total}</td></tr>
        <tr><td>ชำระโดย</td><td style="text-align:right">${r.paymentMethod === "cash" ? "เงินสด" : "โอน / QR"}</td></tr>
        ${r.paymentMethod === "cash" ? `<tr><td>รับเงิน</td><td style="text-align:right">฿${r.cashReceived}</td></tr><tr><td>เงินทอน</td><td style="text-align:right">฿${r.changeDue}</td></tr>` : ""}
        ${r.staffLabel ? `<tr><td>พนักงาน</td><td style="text-align:right">${esc(r.staffLabel)}</td></tr>` : ""}
        ${r.memberCode ? `<tr><td>สมาชิก</td><td style="text-align:right">${esc(r.memberCode)}</td></tr>` : ""}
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

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]" id="staff-pos-panel">
      {/* ── Left: Categorized Counter Menu ── */}
      <div className="min-w-0 grid gap-3.5">
        {/* 1-Tap Quick-Sell Top 3 Strip */}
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
                  className={`fy-card relative flex min-h-[58px] items-center gap-2 overflow-hidden p-2 text-left transition duration-150 ${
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
                  <div className="min-w-0 flex-1">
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

        {/* Category Pills with 3D Brand PNG Icons — clean & zero overlap */}
        <div
          className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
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
                onClick={() => setCat(t.id)}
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

        {/* Grouped Product Grids with JAGUAR SPK Medallion Section Headers */}
        {grouped.length === 0 ? (
          <div className="fy-card p-8 text-center text-sm text-[var(--fy-fg-m)]">ไม่พบสินค้าที่ตรงกับคำค้นหา</div>
        ) : (
          grouped.map((group) => (
            <section key={group.key} className="grid gap-2.5" aria-label={group.meta.title}>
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

                      {/* Metallic Street Price Tag + Circular Plus Button */}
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

      {/* ── Right: POSNova Order Ticket & Register ── */}
      <aside className="fy-card flex flex-col gap-3.5 p-4 xl:sticky xl:top-20 xl:self-start" id="pos-register">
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
                setTicket(new Map());
                setCashInput("");
              }}
              className="fy-ghost-btn !min-h-8 !px-2.5 !text-xs text-rose-600"
              aria-label="ล้างบิล"
              id="pos-clear"
            >
              <Trash2 size={13} /> ล้าง
            </button>
          )}
        </div>

        {/* Receipt confirmation banner after checkout */}
        {receipt && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs" id="pos-receipt">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 size={14} /> ปิดบิลสำเร็จ
              </span>
              <span className="font-mono font-extrabold">{receipt.orderCode}</span>
            </div>
            <p className="mt-1 text-[var(--fy-fg-m)]">
              ยอด <b>฿{receipt.total}</b> · {receipt.paymentMethod === "cash" ? `เงินสด (ทอน ฿${receipt.changeDue})` : "โอน/QR"}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => printThermalReceipt(receipt)}
                className="fy-ghost-btn flex-1 !min-h-9 !px-2.5 !text-xs"
                id="pos-print-receipt"
              >
                <Printer size={13} /> พิมพ์ใบเสร็จ
              </button>
              {receipt.memberCode && (
                <button
                  type="button"
                  onClick={() => onGoStamp(receipt.memberCode!)}
                  className="fy-pill-btn flex-1 !min-h-9 !px-2.5 !text-xs"
                >
                  <Stamp size={13} /> ปั๊มแต้ม
                </button>
              )}
            </div>
          </div>
        )}

        {/* Itemized list (POSNova Style: Thumb + Name/Price + Circular - / qty / +) */}
        {ticketEntries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--fy-border)] py-8 text-center text-xs text-[var(--fy-fg-m)]">
            <ReceiptText size={24} className="mx-auto mb-1.5 opacity-55" />
            แตะเลือกรายการสินค้าเพื่อเปิดบิล
          </div>
        ) : (
          <ul className="grid max-h-64 gap-2 overflow-y-auto pr-1" id="pos-ticket-lines">
            {ticketEntries.map(({ item, qty }) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)]/70 p-2"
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
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => decItem(item.id)}
                    aria-label={`ลด ${item.name}`}
                    className="grid size-7 place-items-center rounded-full border border-[var(--fy-border)] bg-[var(--fy-card)] transition active:scale-95"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="w-5 text-center font-mono text-xs font-extrabold">{qty}</span>
                  <button
                    type="button"
                    onClick={() => addItem(item)}
                    aria-label={`เพิ่ม ${item.name}`}
                    className="grid size-7 place-items-center rounded-full bg-emerald-600 text-white shadow-2xs transition active:scale-95"
                  >
                    <Plus size={12} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Payment method selector with Color Psychology: Emerald (Cash) vs Sky-Blue (Digital Trust) */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPayMethod("cash")}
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
            onClick={() => setPayMethod("qr")}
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

        {/* Cash received & change calculator with Thai Banknote & Coin quick-tap */}
        {payMethod === "cash" && total > 0 && (
          <div className="grid gap-2.5 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3" id="pos-cash-box">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-emerald-700 dark:text-emerald-300">รับเงินสด (แตะบวกแบงค์/เหรียญ)</span>
              <div className="flex items-center gap-1">
                {cashInput !== "" && (
                  <button
                    type="button"
                    onClick={() => {
                      playSfx("tap");
                      setCashInput("");
                    }}
                    className="grid size-7 place-items-center rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                    title="ล้างยอดรับเงินสด"
                    id="pos-cash-reset"
                  >
                    <RotateCcw size={12} />
                  </button>
                )}
                <input
                  type="number"
                  min={0}
                  value={cashInput}
                  placeholder={String(total)}
                  onChange={(e) => setCashInput(e.target.value)}
                  className="w-24 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 py-1 text-right font-mono text-sm font-extrabold text-[var(--fy-fg)]"
                  id="pos-cash-input"
                />
              </div>
            </div>

            {/* Quick Exact + Additive Banknotes (20 / 50 / 100 / 500 / 1000) */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playSfx("tap");
                  setCashInput(String(total));
                }}
                className="flex min-h-9 items-center justify-center rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-2 text-xs font-extrabold text-emerald-700 active:scale-95 dark:text-emerald-200"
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
                  className="flex min-h-9 items-center justify-between gap-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-1.5 py-1 text-[11px] font-extrabold text-[var(--fy-fg)] transition hover:border-emerald-500/50 active:scale-95"
                >
                  <ThaiMoneyIcon denom={n.value} size="xs" />
                  <span className="font-mono">+{n.value}</span>
                </button>
              ))}
            </div>

            {/* Additive Coins (10 / 5 / 1) */}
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
                  className="flex min-h-8 items-center justify-center gap-1.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 py-1 text-[11px] font-extrabold text-[var(--fy-fg)] transition hover:border-emerald-500/50 active:scale-95"
                >
                  <ThaiMoneyIcon denom={c.value} size="xs" />
                  <span className="font-mono">+{c.value}</span>
                </button>
              ))}
            </div>

            {/* Change Due + Exact Banknotes/Coins to hand back */}
            <div className="grid gap-1.5 border-t border-[var(--fy-border)] pt-2 text-xs">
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

        {/* Optional Member Identity (Nickname / Phone / 6-digit PIN) */}
        <div className="grid gap-1">
          <input
            type="text"
            value={memberCode}
            onChange={(e) => setMemberCode(e.target.value)}
            placeholder="ชื่อเล่น / เบอร์โทร / รหัส 6 หลัก (ถ้าสะสมแต้ม)"
            className="min-h-10 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-xs text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)]"
            id="pos-member-code"
          />
          {earnedStamps > 0 && (
            <p className="px-1 text-[11px] font-semibold text-fuchsia-600 dark:text-fuchsia-400">
              บิลนี้สะสมได้ +{earnedStamps} แต้ม (ทุก ฿100 = 1 แต้ม)
            </p>
          )}
        </div>

        {/* Editable Actual Received Amount + Submit */}
        <div className="grid gap-2.5 border-t border-[var(--fy-border)] pt-3">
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
                  className="w-24 rounded-lg border border-amber-500/45 bg-[var(--fy-card)] px-2 py-1.5 text-right font-mono text-base font-extrabold text-amber-800 dark:text-amber-300"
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
  );
}
