import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpDown,
  Banknote,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  History,
  Loader2,
  Lock,
  Minus,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShoppingBag,
  Trash2,
} from "@/components/staff/StaffLucide3DBridge";
import type { ColumnDef } from "@tanstack/react-table";
import { useShop } from "@/lib/loyalty";
import { staffDeleteMenuItem } from "@/lib/ops-api";
import {
  staffBatchAuditStock,
  staffMoveStock,
  type StockOverview,
} from "@/lib/stock-api";
import { fetchStaffStock, getCachedStaffStock, invalidateStaffGroups } from "@/lib/staff-query";
import type { MoveKind, StockRow } from "@/lib/stock.server";
import { ThaiCashBreakdownStrip } from "@/components/ui/thai-cash";
import { JaguarDataTable } from "@/components/ui/lazy-staff-modules";
import { BadgeIcon, GreenYellowChips, productBadgeIconName, type BadgeIconName } from "@/components/ui/badge-icon";
import { BrandStatusBadge } from "@/components/ui/brand-locked-assets";
import { OpenUnifiedHistoryButton } from "@/components/ui/open-unified-history-button";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { announceVoice } from "@/lib/voice";
import { playStaffSound } from "@/lib/staffSound";
import { StaffIcon } from "@/components/staff/StaffIcon";
import { BRAND_ASSETS, getModernProductIcon } from "@/lib/brand-assets";
import { PRODUCT_CAT_COLORS } from "@/lib/domain-colors";

type Toast = { msg: string; error?: boolean } | null;
type Mode = "receive" | "adjust" | "waste";
type StockCatFilter = "all" | "bottle" | "promo_gy" | "flower" | "smoke" | "addon" | "low" | "out" | "untracked";
type StockSort = "urgency" | "qty_asc" | "value_desc" | "name";
type StockViewMode = "cards" | "table";
type MoveFilter = "all" | MoveKind;

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const str = String(v ?? "");
    return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = "\uFEFF" + [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const MODE_META: Record<
  Mode,
  { label: string; short: string; icon: typeof PackagePlus; hint: string; ok: string; presets: number[]; btnCls: string }
> = {
  receive: {
    label: "รับของเข้า",
    short: "รับเข้า",
    icon: ArrowDownToLine,
    hint: "จำนวนที่รับเพิ่ม (ชิ้น/ขวด/กรัม)",
    ok: "รับของเข้าสต๊อกแล้ว",
    presets: [1, 5, 10, 12, 24, 50],
    btnCls: "border-emerald-600 bg-emerald-600 text-white",
  },
  adjust: {
    label: "นับจริง/แก้ยอด",
    short: "เช็กนับจริง",
    icon: ClipboardCheck,
    hint: "จำนวนที่เช็กนับได้จริงตอนนี้",
    ok: "อัปเดตยอดเช็กสต๊อกแล้ว",
    presets: [0, 5, 10, 20, 30, 50],
    btnCls: "border-amber-600 bg-amber-600 text-white",
  },
  waste: {
    label: "ตัดเสีย/แตก",
    short: "ตัดเสีย",
    icon: Trash2,
    hint: "จำนวนที่ชำรุด/เสีย/สูญหาย",
    ok: "บันทึกตัดของเสียแล้ว",
    presets: [1, 2, 3, 5, 10],
    btnCls: "border-rose-600 bg-rose-600 text-white",
  },
};

const MOVE_META: Record<
  MoveKind,
  { label: string; badgeCls: string; stripeCls: string; icon: typeof Package }
> = {
  receive: {
    label: "รับของเข้า",
    badgeCls: "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-200",
    stripeCls: "bg-emerald-500",
    icon: ArrowDownToLine,
  },
  sale: {
    label: "ตัดขายบิล",
    badgeCls: "border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-200",
    stripeCls: "bg-sky-500",
    icon: ShoppingBag,
  },
  adjust: {
    label: "เช็กนับสต๊อก",
    badgeCls: "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-200",
    stripeCls: "bg-amber-500",
    icon: ClipboardCheck,
  },
  waste: {
    label: "ตัดของเสีย",
    badgeCls: "border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-200",
    stripeCls: "bg-rose-500",
    icon: Trash2,
  },
  restore: {
    label: "คืนสต๊อก (ยกเลิกบิล)",
    badgeCls: "border-indigo-500/35 bg-indigo-500/12 text-indigo-700 dark:text-indigo-200",
    stripeCls: "bg-indigo-500",
    icon: RotateCcw,
  },
  giveaway: {
    label: "แจก (ตัดต้นทุน)",
    badgeCls: "border-fuchsia-500/35 bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-200",
    stripeCls: "bg-fuchsia-500",
    icon: Send,
  },
  freebie: {
    label: "แถมลูกค้า",
    badgeCls: "border-pink-500/35 bg-pink-500/12 text-pink-700 dark:text-pink-200",
    stripeCls: "bg-pink-500",
    icon: PackagePlus,
  },
  quota: {
    label: "โควต้า พนง",
    badgeCls: "border-violet-500/35 bg-violet-500/12 text-violet-700 dark:text-violet-200",
    stripeCls: "bg-violet-500",
    icon: ClipboardCheck,
  },
  staff_buy: {
    label: "พนงซื้อราคาทุน",
    badgeCls: "border-yellow-500/35 bg-yellow-500/12 text-yellow-800 dark:text-yellow-200",
    stripeCls: "bg-yellow-500",
    icon: ShoppingBag,
  },
};

const CAT_LABELS: Record<string, string> = {
  bottle: "น้ำสมุนไพร 1 ลิตร",
  flower: "ดอกกัญชา (กรัม G)",
  smoke: "บุหรี่ซอง",
  addon: "มิกเซอร์ & เสริม",
};


const CAT_THEME: Record<
  string,
  { pillCls: string; nameCls: string; cardCls: string }
> = {
  bottle: {
    pillCls: "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]",
    nameCls: "text-[var(--fy-fg)]",
    cardCls: "border-[var(--fy-border)] bg-[var(--fy-card)] hover:border-[var(--fintech-cobalt)]/40",
  },
  flower: {
    pillCls: "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]",
    nameCls: "text-[var(--fy-fg)]",
    cardCls: "border-[var(--fy-border)] bg-[var(--fy-card)] hover:border-[var(--fintech-cobalt)]/40",
  },
  smoke: {
    pillCls: "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]",
    nameCls: "text-[var(--fy-fg)]",
    cardCls: "border-[var(--fy-border)] bg-[var(--fy-card)] hover:border-[var(--fintech-cobalt)]/40",
  },
};

function cutImg(src: string) {
  if (src.startsWith("/brand/menu-v2/") && src.endsWith(".webp") && !src.endsWith("-cut.webp")) {
    return src.replace(".webp", "-cut.webp");
  }
  return src;
}

function fmtDayKey(iso: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function fmtDayLabel(iso: string) {
  try {
    const d = new Date(iso);
    const nowKey = fmtDayKey(new Date().toISOString());
    const itemKey = fmtDayKey(iso);
    const full = new Intl.DateTimeFormat("th-TH", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "Asia/Bangkok",
    }).format(d);
    return nowKey === itemKey ? `วันนี้ · ${full}` : full;
  } catch {
    return iso.slice(0, 10);
  }
}

function fmtClock(iso: string) {
  try {
    return new Intl.DateTimeFormat("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
  } catch {
    return iso.slice(11, 19);
  }
}

export function StaffStockPanel({
  token,
  staffName,
  search = "",
  canEdit = true,
  onRequestOwnerUnlock,
  onOpenBoil,
  onManageMenu,
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  search?: string;
  canEdit?: boolean;
  onRequestOwnerUnlock?: () => void;
  onOpenBoil?: () => void;
  onManageMenu?: () => void;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const shop = useShop();
  const [data, setData] = useState<StockOverview | null>(() => getCachedStaffStock());
  const [loading, setLoading] = useState(false);
  const [confirmDiscontinueId, setConfirmDiscontinueId] = useState<string | null>(null);

  const discontinueItemFromStock = useCallback(
    async (it: StockRow) => {
      if (!canEdit) return;
      unlockSfx();
      playSfx("remove");
      announceVoice("menu_deleted");
      setConfirmDiscontinueId(null);

      // 0ms instant removal from Stock view + Storefront/POS menu
      setData((prev) =>
        prev ? { ...prev, items: prev.items.filter((row) => row.id !== it.id) } : prev,
      );
      shop.optimisticDeleteMenu(it.id, false);
      setToast({ msg: `ลบเมนู "${it.name}" ออกจากรายการขายและสต็อกแล้ว (กู้คืนได้ในหน้าจัดการเมนู)` });

      try {
        await staffDeleteMenuItem({ data: { token, id: it.id, permanent: false } });
        shop.refreshMenu();
        void invalidateStaffGroups(["menu", "orders", "stock"]);
      } catch (err) {
        shop.refreshMenu();
        onError(err);
      }
    },
    [canEdit, onError, setToast, shop, token],
  );

  // Filter, Sort & View Mode (Cards vs TanStack Data Table)
  const [catFilter, setCatFilter] = useState<StockCatFilter>("all");
  const [sortBy, setSortBy] = useState<StockSort>("urgency");
  const [viewMode, setViewMode] = useState<StockViewMode>("cards");
  const [localSearch, setLocalSearch] = useState("");

  // Single-card Quick Action Drawer
  const [open, setOpen] = useState<{ id: string; mode: Mode } | null>(null);
  const [amount, setAmount] = useState("");
  const [cost, setCost] = useState("");
  const [low, setLow] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  // Batch Physical Check Mode (โหมดเช็กสต๊อกด่วนทั้งร้าน)
  const [checkMode, setCheckMode] = useState(false);
  const [draftCounts, setDraftCounts] = useState<Record<string, number>>({});
  const [checkNote, setCheckNote] = useState("");
  const [batchBusy, setBatchBusy] = useState(false);

  // Stock Movement History Filter
  const [moveFilter, setMoveFilter] = useState<MoveFilter>("all");
  const [moveSearch, setMoveSearch] = useState("");
  const [showMoveNotes, setShowMoveNotes] = useState(true);

  const load = useCallback(async (force = false) => {
    if (!getCachedStaffStock()) setLoading(true);
    try {
      const res = await fetchStaffStock(token, force);
      setData(res);
    } catch (e) {
      onError(e);
    } finally {
      setLoading(false);
    }
  }, [token, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  const items = useMemo(() => data?.items ?? [], [data?.items]);
  const itemById = useMemo(() => new Map<string, StockRow>(items.map((i) => [i.id, i])), [items]);

  const tracked = useMemo(() => items.filter((i) => i.tracked), [items]);
  const lowItems = useMemo(() => tracked.filter((i) => i.qty > 0 && i.qty <= i.low), [tracked]);
  const outItems = useMemo(() => tracked.filter((i) => i.qty <= 0), [tracked]);
  const alertItems = useMemo(() => tracked.filter((i) => i.qty <= i.low), [tracked]);

  const retailValue = useMemo(() => {
    const seenPool = new Set<string>();
    let sum = 0;
    for (const r of tracked) {
      const poolKey = r.sharedPoolId ?? r.id;
      if (seenPool.has(poolKey)) continue;
      seenPool.add(poolKey);
      const packs = Math.floor(Math.max(0, r.qty) / Math.max(1, r.packGrams));
      sum += packs * r.price;
    }
    return sum;
  }, [tracked]);
  const costValue = data?.value ?? 0;
  const estProfit = Math.max(0, retailValue - costValue);

  const combinedQuery = `${search} ${localSearch}`.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const list = items.filter((it) => {
      if (catFilter === "bottle" && it.cat !== "bottle") return false;
      if (catFilter === "promo_gy" && it.cat !== "promo_gy") return false;
      if (catFilter === "flower" && it.cat !== "flower") return false;
      if (catFilter === "smoke" && it.cat !== "smoke") return false;
      if (catFilter === "addon" && it.cat !== "addon") return false;
      if (catFilter === "low" && (!it.tracked || it.qty <= 0 || it.qty > it.low)) return false;
      if (catFilter === "out" && (!it.tracked || it.qty > 0)) return false;
      if (catFilter === "untracked" && it.tracked) return false;
      if (!combinedQuery) return true;
      return `${it.name} ${it.id} ${it.cat}`.toLowerCase().includes(combinedQuery);
    });
    const urgencyRank = (it: StockRow) => (!it.tracked ? 3 : it.qty <= 0 ? 0 : it.qty <= it.low ? 1 : 2);
    return [...list].sort((a, b) => {
      if (sortBy === "urgency") {
        const diff = urgencyRank(a) - urgencyRank(b);
        return diff !== 0 ? diff : a.qty - b.qty;
      }
      if (sortBy === "qty_asc") {
        if (a.tracked !== b.tracked) return a.tracked ? -1 : 1;
        return a.qty - b.qty;
      }
      if (sortBy === "value_desc") {
        return (b.tracked ? b.qty * b.price : 0) - (a.tracked ? a.qty * a.price : 0);
      }
      return a.name.localeCompare(b.name, "th");
    });
  }, [items, catFilter, combinedQuery, sortBy]);

  // Enter / Exit Batch Physical Check Mode
  const startCheckMode = () => {
    const init: Record<string, number> = {};
    for (const it of items) {
      if (it.tracked) init[it.id] = it.qty;
    }
    setDraftCounts(init);
    setCheckNote("");
    setCheckMode(true);
    unlockSfx();
    playSfx("tap");
  };

  const setDraftQty = (id: string, val: number) => {
    const clean = Math.max(0, Math.min(99999, Math.floor(val)));
    setDraftCounts((prev) => ({ ...prev, [id]: clean }));
  };

  const changedDraftEntries = useMemo(() => {
    const list: { item: StockRow; before: number; after: number; diff: number }[] = [];
    for (const it of items) {
      if (!(it.id in draftCounts)) continue;
      const after = draftCounts[it.id];
      const before = it.tracked ? it.qty : 0;
      if (!it.tracked || after !== before) {
        list.push({ item: it, before, after, diff: after - before });
      }
    }
    return list;
  }, [items, draftCounts]);

  const submitBatchCheck = async () => {
    if (changedDraftEntries.length === 0 || batchBusy) return;
    unlockSfx();
    setBatchBusy(true);
    try {
      const res = await staffBatchAuditStock({
        data: {
          token,
          counts: changedDraftEntries.map((c) => ({ itemId: c.item.id, qty: c.after })),
          note: checkNote.trim() || "เช็กสต๊อกด่วนประจำวัน",
          staffLabel: staffName || undefined,
        },
      });
      playSfx("cashier");
      announceVoice("stock_audit");
      setToast({ msg: `บันทึกเช็กสต๊อกรวดเดียว ${res.updated} รายการเรียบร้อย!` });
      setCheckMode(false);
      await Promise.all([
        invalidateStaffGroups(["stock", "salesAnalysis", "dashboard"]),
        load(true),
      ]);
    } catch (e) {
      onError(e);
    } finally {
      setBatchBusy(false);
    }
  };

  const submitSingle = async () => {
    if (!open || busy) return;
    unlockSfx();
    setBusy(true);
    try {
      await staffMoveStock({
        data: {
          token,
          itemId: open.id,
          kind: open.mode,
          amount: Number(amount),
          cost: cost === "" ? undefined : Number(cost),
          low: low === "" ? undefined : Number(low),
          note: note.trim() || undefined,
          staffLabel: staffName || undefined,
        },
      });
      playSfx(open.mode === "waste" ? "remove" : "save");
      announceVoice(
        open.mode === "receive"
          ? "stock_in"
          : open.mode === "waste"
            ? "stock_waste"
            : "stock_audit",
      );
      if (open.mode === "receive") playStaffSound("restock");
      else if (open.mode === "waste") playStaffSound("waste");
      setToast({ msg: MODE_META[open.mode].ok });
      setOpen(null);
      setAmount("");
      setCost("");
      setLow("");
      setNote("");
      await Promise.all([
        invalidateStaffGroups(["stock", "salesAnalysis", "dashboard"]),
        load(true),
      ]);
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  // Filtered & Day-grouped Stock Movements
  const filteredMoves = useMemo(() => {
    const q = moveSearch.trim().toLowerCase();
    return (data?.moves ?? []).filter((m) => {
      if (moveFilter !== "all" && m.kind !== moveFilter) return false;
      if (!q) return true;
      const name = itemById.get(m.itemId)?.name ?? m.itemId;
      return `${name} ${m.itemId} ${m.ref ?? ""} ${m.note ?? ""} ${m.staff ?? ""}`.toLowerCase().includes(q);
    });
  }, [data?.moves, moveFilter, moveSearch, itemById]);

  const groupedMoves = useMemo(() => {
    const map = new Map<
      string,
      { dayKey: string; dayLabel: string; plusQty: number; minusQty: number; rows: NonNullable<StockOverview["moves"]> }
    >();
    for (const m of filteredMoves) {
      const k = fmtDayKey(m.at);
      let g = map.get(k);
      if (!g) {
        g = { dayKey: k, dayLabel: fmtDayLabel(m.at), plusQty: 0, minusQty: 0, rows: [] };
        map.set(k, g);
      }
      if (m.delta > 0) g.plusQty += m.delta;
      if (m.delta < 0) g.minusQty += Math.abs(m.delta);
      g.rows.push(m);
    }
    return Array.from(map.values());
  }, [filteredMoves]);

  const exportStockCsv = () => {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
    downloadCsv(
      `jaguarspk-stock-${day}.csv`,
      ["รหัสสินค้า", "ชื่อสินค้า", "หมวดหมู่", "สถานะติดตาม", "คงเหลือ", "จุดเตือนใกล้หมด", "ทุนต่อหน่วย", "ราคาขาย", "มูลค่าทุนรวม", "มูลค่าขายรวม", "สถานะ"],
      filteredItems.map((it) => {
        const st = !it.tracked ? "ยังไม่ผูกสต๊อก" : it.qty <= 0 ? "ของหมด" : it.qty <= it.low ? "ใกล้หมด" : "พร้อมขาย";
        return [
          it.id,
          it.name,
          it.cat,
          it.tracked ? "ติดตาม" : "ไม่จำกัด",
          it.tracked ? it.qty : 0,
          it.low,
          it.cost,
          it.price,
          it.tracked ? Math.max(0, it.qty) * it.cost : 0,
          it.tracked ? Math.max(0, it.qty) * it.price : 0,
          st,
        ];
      }),
    );
    unlockSfx();
    playSfx("export");
    setToast({ msg: `ส่งออกไฟล์สต๊อก ${filteredItems.length} รายการเรียบร้อย` });
  };

  const exportMovesCsv = () => {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
    downloadCsv(
      `jaguarspk-stock-moves-${day}.csv`,
      ["วันเวลา", "รหัสสินค้า", "ชื่อสินค้า", "ประเภท", "เปลี่ยนแปลง", "คงเหลือหลังทำรายการ", "เลขอ้างอิง", "พนักงาน", "หมายเหตุ"],
      filteredMoves.map((m) => [
        m.at,
        m.itemId,
        itemById.get(m.itemId)?.name ?? m.itemId,
        MOVE_META[m.kind]?.label ?? m.kind,
        m.delta,
        m.qtyAfter,
        m.ref ?? "",
        m.staff ?? "",
        m.note ?? "",
      ]),
    );
    unlockSfx();
    playSfx("export");
    setToast({ msg: `ส่งออกประวัติเคลื่อนไหว ${filteredMoves.length} รายการเรียบร้อย` });
  };

  const CAT_TABS: { id: StockCatFilter; label: string; count: number; warn?: boolean; icon: BadgeIconName; gy?: boolean }[] = [
    { id: "all", label: "ทั้งหมด", count: items.length, icon: "ui-list" },
    { id: "bottle", label: "น้ำสมุนไพร 1L", count: items.filter((i) => i.cat === "bottle").length, icon: "krt-red" },
    { id: "promo_gy", label: "โปรเขียว-เหลือง", count: items.filter((i) => i.cat === "promo_gy").length, icon: "pro-cat-gy", gy: true },
    { id: "flower", label: "ดอกกัญชา (G)", count: items.filter((i) => i.cat === "flower").length, icon: "cnb-top-bud" },
    { id: "smoke", label: "บุหรี่ซอง", count: items.filter((i) => i.cat === "smoke").length, icon: "smk-krongthip" },
    { id: "addon", label: "มิกเซอร์ & เสริม", count: items.filter((i) => i.cat === "addon").length, icon: "raw-syrup" },
    { id: "low", label: "ใกล้หมด", count: lowItems.length, warn: true, icon: "ui-hourglass" },
    { id: "out", label: "หมดเกลี้ยง", count: outItems.length, warn: true, icon: "ui-cancel" },
    { id: "untracked", label: "ยังไม่ผูกสต๊อก", count: items.length - tracked.length, icon: "ui-eye" },
  ];

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" data-panel="stock">
      {/* ── 1. Symmetric 2-Column / 4-Column Inventory Valuation KPI Cards ── */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="fy-card relative overflow-hidden !border-sky-400/30 bg-[#09151C] p-4">
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-sky-400/90 via-cyan-300/80 to-sky-500/40" />
          <div className="flex items-center justify-between text-sky-300">
            <span className="text-xs font-bold text-sky-200">สินค้าที่ผูกสต๊อกแล้ว</span>
            <BadgeIcon name="ui-verify" size="xs" />
          </div>
          <p className="mt-1.5 font-sans text-2xl font-black tabular-nums text-[var(--fy-fg)] sm:text-3xl">
            {tracked.length}
            <span className="font-sans text-xs font-semibold text-[#94A3B8]">/{items.length} รายการ</span>
          </p>
          <p className="mt-1 text-[11px] tabular-nums text-[#94A3B8]">
            พร้อมขาย {tracked.filter((i) => i.qty > i.low).length} · ใกล้หมด {lowItems.length} · หมด {outItems.length}
          </p>
        </div>

        <div
          className={`fy-card relative overflow-hidden p-4 ${alertItems.length > 0 ? "!border-rose-500/45 !bg-[#1F0D0D]" : "!border-emerald-500/30 bg-[#0A1710]"}`}
          id="stock-kpi-alert-card"
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r ${
              alertItems.length > 0
                ? "from-rose-400/95 via-red-400/80 to-rose-500/40"
                : "from-emerald-400/90 via-[#A6FF00]/80 to-emerald-500/40"
            }`}
          />
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${alertItems.length > 0 ? "text-rose-200" : "text-emerald-200"}`}>
              ต้องเติมด่วน (ใกล้หมด/หมด)
            </span>
            <img
              src={BRAND_ASSETS.extra_ops.waste_damage}
              alt=""
              aria-hidden="true"
              width={20}
              height={20}
              loading="lazy"
              decoding="async"
              className="size-5 shrink-0 object-contain"
            />
          </div>
          <p
            className={`mt-1.5 font-sans text-2xl font-black tabular-nums sm:text-3xl ${
              alertItems.length > 0 ? "text-rose-300" : "text-[#00A651]"
            }`}
          >
            {alertItems.length}{" "}
            <span className="font-sans text-xs font-semibold text-[#94A3B8]">รายการ</span>
          </p>
          <p className="mt-1 truncate text-[11px] text-[#94A3B8]">
            {alertItems.length > 0 ? alertItems.map((i) => `${i.name} (${i.qty} ${i.unit})`).join(", ") : "สต๊อกเพียงพอครบทุกรายการ"}
          </p>
        </div>

        <div className="fy-card relative overflow-hidden !border-orange-400/30 bg-[#17110A] p-4">
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-orange-400/95 via-amber-400/80 to-orange-500/40" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-orange-200">มูลค่าต้นทุนรวมในร้าน</span>
            <BadgeIcon name="ui-ledger" size="xs" />
          </div>
          <p className="mt-1.5 font-sans text-2xl font-black tabular-nums text-orange-300 sm:text-3xl">
            ฿{costValue.toLocaleString("th-TH")}
          </p>
          {costValue > 0 ? (
            <ThaiCashBreakdownStrip amount={costValue} maxChips={3} size="xs" className="mt-1.5" />
          ) : (
            <p className="mt-1 text-[11px] text-[#94A3B8]">คำนวณจากยอดคงเหลือจริง × ต้นทุนต่อหน่วย/กรัม</p>
          )}
        </div>

        <div className="fy-card relative overflow-hidden !border-[#FFC400]/40 bg-[#161409] p-4" id="stock-kpi-retail-card">
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#FFC400]/95 via-amber-300/80 to-amber-500/40" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-200">มูลค่าขาย &amp; กำไรขั้นต้น</span>
            <BadgeIcon name="ui-crown" size="xs" />
          </div>
          <p className="mt-1.5 font-sans text-2xl font-black tabular-nums text-[#FFC400] sm:text-3xl">
            ฿{retailValue.toLocaleString("th-TH")}
          </p>
          {estProfit > 0 ? (
            <p className="mt-1 text-[11px] font-bold tabular-nums text-[#A6FF00]">
              กำไรคาดการณ์ +฿{estProfit.toLocaleString("th-TH")} (
              {retailValue > 0 ? Math.round((estProfit / retailValue) * 100) : 0}% Margin)
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-[#94A3B8]">คำนวณจากยอดคงเหลือ × ราคาขาย</p>
          )}
        </div>
      </div>

      {/* ── 2. Command Toolbar: Cards/Table (ui-list / ui-table) + CSV (ui-export) + Refresh (ui-refresh) + Search (ui-search) ── */}
      <div className="fy-card grid grid-cols-1 min-w-0 gap-3.5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex items-center gap-2 font-display text-base font-bold tracking-tight text-[var(--fy-fg)]">
                <img
                  src={BRAND_ASSETS.ops_modern.stock_crate}
                  alt=""
                  aria-hidden="true"
                  width={22}
                  height={22}
                  loading="lazy"
                  decoding="async"
                  className="size-5.5 shrink-0 object-contain"
                />
                <span>เช็กสต๊อก &amp; คลังสินค้า (ครบ {items.length} รายการ)</span>
              </h2>
              {!canEdit && (
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-[#FFC400]/35 bg-[#111D16] px-2.5 py-0.5 text-[10px] font-bold text-[#FFC400]"
                    id="stock-readonly-badge"
                  >
                    <Lock size={10} /> โหมดพนักงาน: ดูยอดคงเหลือได้
                  </span>
                  {onRequestOwnerUnlock && (
                    <button
                      type="button"
                      id="stock-enable-write-btn"
                      onClick={onRequestOwnerUnlock}
                      className="jg-clean-btn !min-h-[36px] !px-3 !text-xs"
                    >
                      <BadgeIcon name="ui-unlock" size="2xs" />
                      <span>ปลดล็อกแก้ไขสต็อก</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-[#94A3B8]">
              น้ำสมุนไพร 1L (ขวด) · ดอกกัญชาตัดคลังรวมเป็นกรัม (G) · บุหรี่ซอง · มิกเซอร์ &amp; เสริม
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Cards vs Table View Switcher (ui-list / ui-table) */}
            <div className="inline-flex rounded-full border border-[var(--fy-border)] bg-[#111D16] p-1">
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setViewMode("cards");
                }}
                id="stock-view-cards"
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-extrabold transition ${
                  viewMode === "cards"
                    ? "bg-sky-400 text-[#050816]"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                <BadgeIcon name="ui-list" size="2xs" />
                <span>การ์ด</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setViewMode("table");
                }}
                id="stock-view-table"
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-extrabold transition ${
                  viewMode === "table"
                    ? "bg-sky-400 text-[#050816]"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                <BadgeIcon name="ui-table" size="2xs" />
                <span>ตาราง</span>
              </button>
            </div>

            {canEdit &&
              (!checkMode ? (
                <button
                  type="button"
                  onClick={startCheckMode}
                  id="stock-start-batch-check"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-500/12 px-3.5 text-xs font-extrabold text-sky-200 transition hover:border-sky-300 hover:bg-sky-500/20 active:scale-95"
                >
                  <img
                    src={BRAND_ASSETS.extra_ops.stock_audit}
                    alt=""
                    aria-hidden="true"
                    width={16}
                    height={16}
                    loading="lazy"
                    decoding="async"
                    className="size-4 shrink-0 object-contain"
                  />
                  <span>โหมดเช็กสต๊อกด่วนทั้งร้าน</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setCheckMode(false);
                  }}
                  id="stock-cancel-batch-check"
                  className="jg-clean-btn !min-h-[40px] !px-3.5 !text-xs"
                >
                  <BadgeIcon name="ui-close" size="2xs" />
                  <span>ยกเลิกโหมดนับด่วน</span>
                </button>
              ))}

            {onManageMenu && (
              <button
                type="button"
                id="stock-open-menu-btn"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  onManageMenu();
                }}
                className="jg-action-spring inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#A6FF00]/50 bg-[#A6FF00]/14 px-3.5 text-xs font-extrabold text-[#A6FF00]"
              >
                <Pencil size={13} />
                <span>แก้ไข/ลบเมนูสินค้า</span>
              </button>
            )}

            <button
              type="button"
              id="stock-export-csv"
              disabled={filteredItems.length === 0}
              onClick={exportStockCsv}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/10 px-3.5 text-xs font-extrabold text-indigo-100 transition hover:border-indigo-300 hover:bg-indigo-500/18 active:scale-95 disabled:opacity-40"
            >
              <img
                src={BRAND_ASSETS.extra_ops.export_csv}
                alt=""
                aria-hidden="true"
                width={16}
                height={16}
                loading="lazy"
                decoding="async"
                className="size-4 shrink-0 object-contain"
              />
              <span>ส่งออก CSV</span>
            </button>

            <button
              type="button"
              className="jg-medallion-btn"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                void load();
              }}
              disabled={loading}
              aria-label="รีเฟรชสต๊อก"
              title="รีเฟรชสต๊อก"
              id="stock-refresh-btn"
            >
              <BadgeIcon name="ui-refresh" size="md" className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Search (ui-search) + Sort + Semantic Color-Coded Category Filter Chips */}
        <div className="grid grid-cols-1 min-w-0 gap-2 sm:grid-cols-[240px_190px_1fr] sm:items-center">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
              <BadgeIcon name="ui-search" size="2xs" />
            </span>
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า / รหัส..."
              aria-label="ค้นหาชื่อสินค้าหรือรหัสสินค้า"
              className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-9 pr-3.5 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-sky-400 focus:outline-none sm:text-xs"
              id="stock-search-input"
            />
          </div>

          <div className="relative">
            <ArrowUpDown
              size={13}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sky-400"
            />
            <select
              value={sortBy}
              onChange={(e) => {
                unlockSfx();
                playSfx("tap");
                setSortBy(e.target.value as StockSort);
              }}
              aria-label="เรียงลำดับสินค้า"
              id="stock-sort-select"
              className="min-h-[44px] w-full appearance-none rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-8 pr-4 text-base font-bold text-[var(--fy-fg)] focus:border-sky-400 focus:outline-none sm:text-xs"
            >
              <option value="urgency">เรียง: หมด/ใกล้หมดก่อน</option>
              <option value="qty_asc">เรียง: คงเหลือน้อย→มาก</option>
              <option value="value_desc">เรียง: มูลค่ามาก→น้อย</option>
              <option value="name">เรียง: ชื่อสินค้า ก–ฮ</option>
            </select>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {CAT_TABS.map((t) => {
              const on = catFilter === t.id;
              const pc = PRODUCT_CAT_COLORS[t.id] ?? PRODUCT_CAT_COLORS.all;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx(t.warn ? "warning" : "filter");
                    setCatFilter(t.id);
                  }}
                  id={`stock-filter-${t.id}`}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition active:scale-95 ${
                    on ? pc.activeCls : pc.idleCls
                  }`}
                >
                  <BadgeIcon name={t.icon} size="xs" />
                  <span>{t.label}</span>
                  {t.gy && <GreenYellowChips size="xs" />}
                  <span
                    className={`rounded-full px-1.5 font-mono text-[10px] font-black tabular-nums ${
                      on ? "bg-[#050816]/20 text-[#050816]" : "bg-black/30 opacity-90"
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sticky Batch Physical Check Summary Bar when checkMode is active */}
        {canEdit && checkMode && (
          <div
            className="sticky top-16 z-30 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#A6FF00]/45 bg-[#0C1510] p-3 shadow-md"
            id="stock-batch-bar"
          >
            <div className="min-w-0 flex-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white">
                <BadgeIcon name="ui-verify" size="xs" />
                <span>โหมดเช็กสต๊อกหน้าร้าน: กด − / + หรือพิมพ์ยอดที่นับได้จริงในแต่ละการ์ดด้านล่าง</span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                แก้ไขแล้ว <b className="font-mono tabular-nums text-[#A6FF00]">{changedDraftEntries.length}</b> รายการ
                {changedDraftEntries.length > 0 &&
                  ` (${changedDraftEntries
                    .slice(0, 3)
                    .map((c) => `${c.item.name}: ${c.before}→${c.after} ${c.item.unit}`)
                    .join(", ")}${changedDraftEntries.length > 3 ? " ..." : ""})`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={checkNote}
                onChange={(e) => setCheckNote(e.target.value)}
                placeholder="หมายเหตุ (เช่น เช็กกะดึก)"
                maxLength={80}
                className="min-h-[42px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[#A6FF00] focus:outline-none sm:text-xs"
                id="stock-batch-note"
              />
              <button
                type="button"
                disabled={changedDraftEntries.length === 0 || batchBusy}
                onClick={() => void submitBatchCheck()}
                id="stock-batch-save"
                className="fy-pill-btn !min-h-[42px] !px-4 !text-xs disabled:opacity-40"
              >
                {batchBusy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                ยืนยันบันทึก {changedDraftEntries.length} รายการ
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3A. Sortable Data Table View */}
      {viewMode === "table" ? (
        <JaguarDataTable<StockRow>
          id="stock-data-table"
          data={filteredItems}
          getRowId={(r) => r.id}
          selectable
          emptyText="ไม่พบสินค้าในหมวดหรือคำค้นหานี้"
          renderBulkBar={(selected, clear) => (
            <button
              type="button"
              onClick={() => {
                unlockSfx();
                const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
                downloadCsv(
                  `jaguarspk-stock-selected-${day}.csv`,
                  ["รหัสสินค้า", "ชื่อสินค้า", "หมวด", "คงเหลือ", "หน่วย", "ทุน/หน่วย", "ราคาขาย", "% Margin"],
                  selected.map((it) => [
                    it.id,
                    it.name,
                    it.cat,
                    it.tracked ? it.qty : 0,
                    it.unit,
                    it.cost,
                    it.price,
                    `${it.marginPct}%`,
                  ]),
                );
                playSfx("save");
                clear();
                setToast({ msg: `ส่งออกสินค้าที่เลือก ${selected.length} รายการแล้ว` });
              }}
              className="jg-clean-btn !min-h-[44px] !px-3.5 !text-xs"
            >
              <BadgeIcon name="ui-export" size="xs" />
              <span>ส่งออกที่เลือก ({selected.length})</span>
            </button>
          )}
          columns={
            [
              {
                id: "name",
                accessorKey: "name",
                header: "สินค้า",
                cell: ({ row }) => {
                  const it = row.original;
                  return (
                    <div className="flex items-center gap-2.5">
                      <img
                        src={getModernProductIcon(it.id, it.cat)}
                        alt=""
                        aria-hidden="true"
                        width={32}
                        height={32}
                        loading="lazy"
                        decoding="async"
                        className="size-8 shrink-0 object-contain"
                      />
                      <div>
                        <p className="font-display text-xs font-extrabold text-[var(--fy-fg)]">{it.name}</p>
                        <code className="text-[10px] text-[#94A3B8]">
                          {it.id} · หน่วย: {it.unit}
                          {it.packGrams > 1 ? ` (ตัด ${it.packGrams}G/แพ็ก จากคลัง ${it.sharedPoolId ?? it.id})` : ""}
                        </code>
                      </div>
                    </div>
                  );
                },
              },
              {
                id: "cat",
                accessorKey: "cat",
                header: "หมวดหมู่",
                size: 135,
                cell: ({ row }) => {
                  const catTone = PRODUCT_CAT_COLORS[row.original.cat] ?? PRODUCT_CAT_COLORS.all;
                  return (
                    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${catTone.badgeCls}`}>
                      {CAT_LABELS[row.original.cat] ?? row.original.cat}
                    </span>
                  );
                },
              },
              {
                id: "qty",
                accessorFn: (r) => (r.tracked ? r.qty : -1),
                header: "คงเหลือ",
                size: 165,
                meta: { align: "right" },
                cell: ({ row }) => {
                  const it = row.original;
                  if (!it.tracked) return <span className="text-[#94A3B8]">ไม่จำกัด</span>;
                  const cls =
                    it.qty <= 0
                      ? "text-rose-400"
                      : it.qty <= it.low
                        ? "text-[#FFC400]"
                        : "text-[#00A651]";
                  const badgeKind =
                    it.qty <= 0 ? "out-stock" : it.qty <= it.low ? "low-stock" : "ready";
                  return (
                    <div className="inline-flex items-center justify-end gap-2">
                      <BrandStatusBadge kind={badgeKind} size="xs" />
                      <span className={`font-mono text-sm font-black ${cls}`}>
                        {it.qty} {it.unit}
                      </span>
                    </div>
                  );
                },
              },
              {
                id: "cost",
                accessorKey: "cost",
                header: "ทุน/หน่วย",
                size: 95,
                meta: { align: "right" },
                cell: ({ row }) => (
                  <span className="font-sans tabular-nums text-xs text-[#94A3B8]">
                    {row.original.cost > 0 ? `฿${row.original.cost}/${row.original.unit}` : "—"}
                  </span>
                ),
              },
              {
                id: "price",
                accessorKey: "price",
                header: "ราคาขาย / Margin",
                size: 130,
                meta: { align: "right" },
                cell: ({ row }) => (
                  <div className="text-right font-sans tabular-nums">
                    <span className="font-bold text-[#FFC400]">฿{row.original.price}</span>
                    {row.original.packCost > 0 && (
                      <span className="ml-1.5 text-[10px] font-bold text-[#00A651]">
                        ({row.original.marginPct}%)
                      </span>
                    )}
                  </div>
                ),
              },
              {
                id: "actions",
                enableSorting: false,
                header: "จัดการ",
                size: 130,
                meta: { align: "right" },
                cell: ({ row }) => {
                  const it = row.original;
                  if (!canEdit) {
                    return (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2 py-1 text-[10px] text-[#94A3B8]">
                        <Lock size={10} /> ดูอย่างเดียว
                      </span>
                    );
                  }
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        setViewMode("cards");
                        setOpen({ id: it.id, mode: "receive" });
                        setAmount("");
                        setCost(it.cost ? String(it.cost) : "");
                        setLow(it.tracked ? String(it.low) : "5");
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#00A651] bg-[#00A651]/20 px-3 text-xs font-bold text-white transition active:scale-95"
                    >
                      <img
                        src={BRAND_ASSETS.extra_ops.restock}
                        alt=""
                        aria-hidden="true"
                        width={15}
                        height={15}
                        loading="lazy"
                        decoding="async"
                        className="size-3.5 shrink-0 object-contain"
                      />
                      <span>เติมสต็อก</span>
                    </button>
                  );
                },
              },
            ] satisfies ColumnDef<StockRow, unknown>[]
          }
        />
      ) : filteredItems.length === 0 ? (
        <div className="fy-card flex flex-col items-center justify-center gap-2 py-10 text-center">
          <img
            src="/brand/mascot/3064.webp"
            alt="ไม่พบรายการสต๊อก"
            width={900}
            height={900}
            loading="lazy"
            decoding="async"
            className="h-24 w-24 object-contain"
          />
          <p className="font-display text-sm font-bold text-white">ไม่พบสินค้าในหมวดหรือคำค้นหานี้</p>
          <p className="text-xs text-[#94A3B8]">ลองเปลี่ยนตัวกรองหมวดหมู่ หรือล้างช่องค้นหาด้านบน</p>
        </div>
      ) : (
        /* 3B. Clean Matte Product Stock Cards Grid (#0C1510 + products_modern PNGs + ic-restock / ic-stock-audit / ic-waste-damage) */
        <div className="grid grid-cols-1 min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((it) => {
            const pct = it.tracked ? Math.min(100, Math.max(4, Math.round((it.qty / Math.max(it.low * 4, 20)) * 100))) : 0;
            const state = !it.tracked ? "off" : it.qty <= 0 ? "out" : it.qty <= it.low ? "low" : "ok";
            const isOpen = open?.id === it.id;
            const isGram = it.unit === "กรัม";
            const isSharedAlias = Boolean(it.sharedPoolId);
            const availablePacks = Math.floor(Math.max(0, it.qty) / Math.max(1, it.packGrams));
            const catTone = PRODUCT_CAT_COLORS[it.cat] ?? PRODUCT_CAT_COLORS.all;

            const draftVal = it.id in draftCounts ? draftCounts[it.id] : it.tracked ? it.qty : 0;
            const draftDiff = draftVal - (it.tracked ? it.qty : 0);
            const itemCostTotal = it.tracked && it.qty > 0 && it.cost > 0 ? it.qty * it.cost : 0;
            const itemRetailTotal = it.tracked && availablePacks > 0 ? availablePacks * it.price : 0;

            return (
              <article
                key={it.id}
                id={`stock-card-${it.id}`}
                className={`fy-card relative flex flex-col justify-between gap-3 overflow-hidden p-4 transition ${
                  state === "out"
                    ? "!border-rose-500/50 !bg-[#1F0D0D]/70"
                    : state === "low"
                      ? "!border-[#FFC400]/50"
                      : ""
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 left-0 w-[3.5px] ${catTone.sectionBarCls}`}
                />
                {/* Top Info Row with Modern Product PNG */}
                <div className="flex items-start gap-3">
                  <div className="grid size-14 shrink-0 place-items-center rounded-2xl border border-[var(--fy-border)] bg-[#111D16] p-1.5">
                    <img
                      src={getModernProductIcon(it.id, it.cat)}
                      alt={it.name}
                      width={44}
                      height={44}
                      loading="lazy"
                      decoding="async"
                      className="size-11 object-contain"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${catTone.badgeCls}`}>
                        {CAT_LABELS[it.cat] ?? it.cat}
                      </span>
                      {isGram && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#FFC400]/30 bg-[#111D16] px-2 py-0.5 text-[10px] font-bold text-[#FFC400]">
                          <img
                            src={BRAND_ASSETS.products_modern.gram_scale}
                            alt=""
                            aria-hidden="true"
                            width={13}
                            height={13}
                            loading="lazy"
                            decoding="async"
                            className="size-3 object-contain"
                          />
                          <span>{it.packGrams > 1 ? `ตัด ${it.packGrams}G/แพ็ก` : "หน่วยกรัม (G)"}</span>
                        </span>
                      )}
                      {state === "out" ? (
                        <BrandStatusBadge kind="out-stock" size="xs" />
                      ) : state === "low" ? (
                        <BrandStatusBadge kind="low-stock" size="xs" alt={`สต็อกใกล้หมด (≤${it.low})`} />
                      ) : state === "ok" ? (
                        <BrandStatusBadge kind="ready" size="xs" />
                      ) : (
                        <span className="rounded-full bg-[#111D16] px-2 py-0.5 text-[10px] font-extrabold text-[#94A3B8]">
                          ยังไม่ผูกสต๊อก
                        </span>
                      )}
                    </div>

                    <p className="mt-1 line-clamp-2 font-display text-sm font-extrabold leading-snug text-[var(--fy-fg)]">
                      {it.name}
                    </p>
                    <p className="font-sans tabular-nums text-[11px] text-[#94A3B8]">
                      ขาย ฿{it.price}
                      {it.cost > 0 ? ` · ทุน ฿${it.cost}/${it.unit}` : ""}
                      {it.packGrams > 1 && it.packCost > 0 ? ` (ทุนแพ็ก ฿${it.packCost})` : ""}
                      {it.packCost > 0 && it.price > it.packCost ? (
                        <span className="font-bold text-[#00A651]">
                          {" "}
                          · +{it.marginPct}% Margin
                        </span>
                      ) : null}
                    </p>
                    {isSharedAlias && (
                      <p className="mt-0.5 text-[10px] font-semibold text-[#FFC400]">
                        คลังกรัมรวมกับ ซุปเปอร์บูฟ 1G (พร้อมขาย {availablePacks} แพ็ก 3G)
                      </p>
                    )}
                  </div>

                  {/* Current Qty Badge (strict numeric text inside #stock-qty-{id} for E2E T1-07!) */}
                  <div className="shrink-0 text-right">
                    <p
                      className={`font-mono text-2xl font-black leading-none ${
                        state === "out"
                          ? "text-rose-400"
                          : state === "low"
                            ? "text-[#FFC400]"
                            : state === "ok"
                              ? "text-[#00A651]"
                              : "text-[#94A3B8]"
                      }`}
                      id={`stock-qty-${it.id}`}
                    >
                      {it.tracked ? it.qty : "—"}
                    </p>
                    <span className="text-[10px] font-semibold text-[#94A3B8]">
                      คงเหลือ ({it.unit})
                    </span>
                  </div>
                </div>

                {/* Stock Meter Bar + Stock Value */}
                <div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#111D16]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        state === "out"
                          ? "bg-rose-500"
                          : state === "low"
                            ? "bg-[#FFC400]"
                            : state === "ok"
                              ? "bg-[#00A651]"
                              : "bg-white/15"
                      }`}
                      style={{ width: `${it.tracked ? pct : 0}%` }}
                    />
                  </div>
                  {it.tracked && it.qty > 0 && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[10px] text-[#94A3B8]">
                      <span>
                        มูลค่าขาย <b className="font-sans tabular-nums text-white">฿{itemRetailTotal.toLocaleString("th-TH")}</b>
                        {itemCostTotal > 0 && !isSharedAlias ? ` · ทุนรวม ฿${itemCostTotal.toLocaleString("th-TH")}` : ""}
                      </span>
                      <ThaiCashBreakdownStrip amount={itemRetailTotal} maxChips={2} size="xs" />
                    </div>
                  )}
                </div>

                {/* 3 Modern Flat Pill Buttons: เติมสต็อก (ic-restock), เช็กนับจริง (ic-stock-audit), ตัดเสีย (ic-waste-damage) */}
                {!canEdit ? (
                  <div className="flex items-center justify-between rounded-xl border border-[var(--fy-border)] bg-[#111D16] px-3 py-2 text-[11px] text-[#94A3B8]">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Lock size={12} className="text-[#FFC400]" /> โหมดดูสต๊อกอย่างเดียว
                    </span>
                    <span>แก้ยอดเฉพาะเจ้าของร้าน</span>
                  </div>
                ) : checkMode ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#00A651]/35 bg-[#111D16] px-2.5 py-2">
                    <div className="text-xs">
                      <span className="font-bold text-white">นับจริง ({it.unit}):</span>
                      {(draftDiff !== 0 || (!it.tracked && it.id in draftCounts)) && (
                        <span
                          className={`ml-1.5 font-mono text-[11px] font-extrabold tabular-nums ${
                            draftDiff > 0
                              ? "text-[#A6FF00]"
                              : draftDiff < 0
                                ? "text-rose-400"
                                : "text-[#FFC400]"
                          }`}
                        >
                          ({draftDiff > 0 ? `+${draftDiff}` : draftDiff})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          unlockSfx();
                          playSfx("tap");
                          setDraftQty(it.id, draftVal - 1);
                        }}
                        className="grid size-11 min-h-[44px] min-w-[44px] place-items-center rounded-xl border border-[var(--fy-border)] bg-[#0C1510] text-white active:scale-95"
                        aria-label={`ลดยอดนับ ${it.name}`}
                      >
                        <Minus size={14} />
                      </button>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={it.id in draftCounts ? String(draftCounts[it.id]) : ""}
                        placeholder={it.tracked ? String(it.qty) : "0"}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, "");
                          if (raw === "") {
                            setDraftCounts((prev) => {
                              const copy = { ...prev };
                              delete copy[it.id];
                              return copy;
                            });
                          } else {
                            setDraftQty(it.id, Number(raw));
                          }
                        }}
                        className="min-h-[44px] w-16 rounded-xl border border-[#00A651]/45 bg-[#0C1510] text-center font-mono text-base font-black tabular-nums text-white sm:text-sm"
                        id={`stock-draft-${it.id}`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          unlockSfx();
                          playSfx("tap");
                          setDraftQty(it.id, draftVal + 1);
                        }}
                        className="grid size-11 min-h-[44px] min-w-[44px] place-items-center rounded-xl bg-[#A6FF00] text-[#050816] active:scale-95"
                        aria-label={`เพิ่มยอดนับ ${it.name}`}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      id={`stock-act-${it.id}-receive`}
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        const active = isOpen && open?.mode === "receive";
                        setOpen(active ? null : { id: it.id, mode: "receive" });
                        setAmount("");
                        setCost(it.cost ? String(it.cost) : "");
                        setLow(it.tracked ? String(it.low) : "5");
                        setNote("");
                      }}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold transition active:scale-95 ${
                        isOpen && open?.mode === "receive"
                          ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                          : "border-[#00A651] bg-[#00A651]/20 text-white hover:bg-[#00A651]/30"
                      }`}
                    >
                      <StaffIcon name="ui-box-in" variant="neon" size="sm" />
                      <span className="truncate">เติมสต็อก</span>
                    </button>

                    <button
                      type="button"
                      id={`stock-act-${it.id}-adjust`}
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        const active = isOpen && open?.mode === "adjust";
                        setOpen(active ? null : { id: it.id, mode: "adjust" });
                        setAmount(it.tracked ? String(it.qty) : "");
                        setCost(it.cost ? String(it.cost) : "");
                        setLow(it.tracked ? String(it.low) : "5");
                        setNote("");
                      }}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold transition active:scale-95 ${
                        isOpen && open?.mode === "adjust"
                          ? "border-[#FFC400] bg-[#FFC400] text-[#050816]"
                          : "border-[#94A3B8]/30 bg-[#111D16] text-white hover:border-[#94A3B8]/60"
                      }`}
                    >
                      <StaffIcon name="ui-verify" variant="gold" size="sm" />
                      <span className="truncate">เช็กนับจริง</span>
                    </button>

                    <button
                      type="button"
                      id={`stock-act-${it.id}-waste`}
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        const active = isOpen && open?.mode === "waste";
                        setOpen(active ? null : { id: it.id, mode: "waste" });
                        setAmount("");
                        setCost(it.cost ? String(it.cost) : "");
                        setLow(it.tracked ? String(it.low) : "5");
                        setNote("");
                      }}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold transition active:scale-95 ${
                        isOpen && open?.mode === "waste"
                          ? "border-[#EF4444] bg-[#EF4444] text-white"
                          : "border-[#EF4444]/40 bg-[#1F0D0D] text-rose-200 hover:border-[#EF4444]/75"
                      }`}
                    >
                      <StaffIcon name="ui-trash-red" variant="danger" size="sm" />
                      <span className="truncate">ตัดเสีย</span>
                    </button>
                  </div>
                )}

                {/* Direct Menu Edit / Delete Discontinued SKU Strip on every Stock Card */}
                {canEdit && !checkMode && (
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--fy-border)] pt-2">
                    {onManageMenu ? (
                      <button
                        type="button"
                        id={`stock-edit-menu-${it.id}`}
                        onClick={() => {
                          unlockSfx();
                          playSfx("tap");
                          onManageMenu();
                        }}
                        className="jg-action-spring inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#00D4FF]/35 bg-[#00D4FF]/10 px-2.5 text-[11px] font-extrabold text-[#00D4FF]"
                      >
                        <Pencil size={12} />
                        <span>แก้ชื่อ/ราคา</span>
                      </button>
                    ) : (
                      <span />
                    )}

                    {confirmDiscontinueId === it.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          id={`stock-delete-confirm-${it.id}`}
                          onClick={() => void discontinueItemFromStock(it)}
                          className="jg-action-spring inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#FF3B5C] bg-[#FF3B5C] px-2.5 text-[11px] font-black text-white"
                        >
                          <Trash2 size={12} />
                          <span>ยืนยันลบเมนู</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDiscontinueId(null)}
                          className="inline-flex min-h-[34px] items-center rounded-xl border border-[var(--fy-border)] px-2 text-[11px] font-bold text-[var(--fy-fg-m)]"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        id={`stock-delete-menu-${it.id}`}
                        onClick={() => {
                          unlockSfx();
                          playSfx("warning");
                          setConfirmDiscontinueId(it.id);
                        }}
                        className="jg-action-spring inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#FF3B5C]/35 bg-[#FF3B5C]/10 px-2.5 text-[11px] font-extrabold text-[#FF3B5C]"
                      >
                        <Trash2 size={12} />
                        <span>ลบเมนูที่เลิกขาย</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Expanded Quick Drawer Form for Single Item */}
                {canEdit && !checkMode && isOpen && open && (
                  <form
                    className="grid gap-2.5 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void submitSingle();
                    }}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--fy-fg)]">{MODE_META[open.mode].hint}</span>
                      {open.mode === "receive" && Number(amount) > 0 && Number(cost || it.cost) > 0 && (
                        <span className="font-sans text-[11px] font-bold tabular-nums text-[var(--fintech-cobalt)]">
                          รวมทุน ฿{(Number(amount) * Number(cost || it.cost)).toLocaleString("th-TH")}
                        </span>
                      )}
                    </div>

                    {/* Preset Quick Chips */}
                    <div className="flex flex-wrap gap-1.5">
                      {MODE_META[open.mode].presets.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            unlockSfx();
                            playSfx("tap");
                            if (open.mode === "adjust") {
                              setAmount(String(p));
                            } else {
                              setAmount(String((Number(amount) || 0) + p));
                            }
                          }}
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--fintech-cobalt)]/35 bg-[var(--fy-card)] px-3 font-mono text-xs font-extrabold tabular-nums text-[var(--fintech-cobalt)] active:scale-95"
                        >
                          {open.mode === "adjust" ? `=${p}` : `+${p}`}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                        จำนวน
                        <input
                          inputMode="numeric"
                          autoFocus
                          value={amount}
                          onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
                          placeholder="0"
                          required
                          className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-extrabold tabular-nums text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-sm"
                          id={`stock-input-amt-${it.id}`}
                        />
                      </label>
                      <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                        หมายเหตุ (ถ้ามี)
                        <input
                          type="text"
                          value={note}
                          maxLength={80}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder={open.mode === "receive" ? "เช่น ล็อตใหม่" : "เช่น เช็กตู้แช่"}
                          className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-xs"
                        />
                      </label>
                    </div>

                    {open.mode !== "waste" && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
                          ต้นทุนต่อ{it.unit} (฿)
                          <input
                            inputMode="numeric"
                            value={cost}
                            onChange={(e) => setCost(e.target.value.replace(/\D/g, ""))}
                            placeholder="0"
                            className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-bold tabular-nums text-[var(--fy-fg)] focus:border-[#A6FF00] focus:outline-none sm:text-xs"
                          />
                        </label>
                        <label className="grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
                          แจ้งเตือนเมื่อเหลือ ≤ ({it.unit})
                          <input
                            inputMode="numeric"
                            value={low}
                            onChange={(e) => setLow(e.target.value.replace(/\D/g, ""))}
                            placeholder="5"
                            className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-bold tabular-nums text-[var(--fy-fg)] focus:border-[#A6FF00] focus:outline-none sm:text-xs"
                          />
                        </label>
                      </div>
                    )}

                    {/* Show Thai Banknotes for Receive Batch Cost */}
                    {open.mode === "receive" && Number(amount) > 0 && Number(cost || it.cost) > 0 && (
                      <ThaiCashBreakdownStrip
                        amount={Number(amount) * Number(cost || it.cost)}
                        maxChips={4}
                        size="xs"
                      />
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          unlockSfx();
                          playSfx("tap");
                          setOpen(null);
                        }}
                        className="fy-ghost-btn !min-h-[44px] shrink-0 !px-4 !text-xs"
                        id={`stock-cancel-${it.id}`}
                      >
                        ปิด
                      </button>
                      <button
                        type="submit"
                        disabled={busy || amount === ""}
                        className="fy-pill-btn w-full !min-h-[44px] !text-xs disabled:opacity-45"
                        id={`stock-submit-${it.id}`}
                      >
                        {busy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                        ยืนยัน{MODE_META[open.mode].label}
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* 4. Detailed Stock Movement & Check History Timeline */}
      <section className="fy-card p-4 sm:p-5" id="stock-history-section">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[var(--fy-fg)]">
              <History size={17} className="text-[var(--fintech-cobalt)]" />
              ประวัติเช็กสต๊อก &amp; ความเคลื่อนไหวสินค้า
            </h2>
            <p className="text-[11px] text-[var(--fy-fg-m)]">
              บันทึกครบทุกครั้งที่รับของเข้า · ตัดขายอัตโนมัติ · เช็กนับจริง · ตัดเสีย พร้อมมูลค่าธนบัตรไทย
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <OpenUnifiedHistoryButton
              id="stock-open-unified-history"
              category="stock"
              label="ดูในเมนูประวัติรวม"
            />
            <button
              type="button"
              onClick={exportMovesCsv}
              disabled={filteredMoves.length === 0}
              id="stock-export-moves-csv"
              className="fy-ghost-btn !min-h-[40px] !px-3.5 !text-xs disabled:opacity-40"
            >
              <Download size={13} /> ส่งออกประวัติ CSV
            </button>

            <button
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setShowMoveNotes((v) => !v);
              }}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition ${
                showMoveNotes
                  ? "border-[var(--fintech-cobalt)]/45 bg-[var(--fintech-cobalt)]/12 text-[var(--fintech-cobalt)]"
                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]"
              }`}
            >
              <Banknote size={14} className="shrink-0" />
              <span>{showMoveNotes ? "ซ่อนรูปแบงค์มูลค่า" : "แสดงรูปแบงค์มูลค่า"}</span>
            </button>
          </div>
        </div>

        {/* Search + Filter Chips */}
        <div className="mt-3 grid gap-2">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]" />
            <input
              type="search"
              value={moveSearch}
              onChange={(e) => setMoveSearch(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า, รหัสบิล SPK-XXXX, พนักงาน, หมายเหตุ..."
              aria-label="ค้นหาประวัติความเคลื่อนไหวสต๊อก"
              className="min-h-[42px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-9 pr-3.5 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-xs"
              id="stock-move-search"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: "all", label: "ทั้งหมด", icon: "ui-list" },
                { id: "receive", label: "รับของเข้า", icon: "ui-box-in" },
                { id: "sale", label: "ตัดขายบิล", icon: "ui-slip" },
                { id: "adjust", label: "เช็กนับสต๊อก", icon: "cnb-scale" },
                { id: "waste", label: "ตัดเสีย", icon: "ui-trash-red" },
                { id: "restore", label: "คืนสต๊อก", icon: "ui-refresh" },
              ] as { id: MoveFilter; label: string; icon: BadgeIconName }[]
            ).map((f) => {
              const on = moveFilter === f.id;
              const cnt =
                f.id === "all"
                  ? (data?.moves.length ?? 0)
                  : (data?.moves.filter((m) => m.kind === f.id).length ?? 0);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("filter");
                    setMoveFilter(f.id);
                  }}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    on
                      ? "border-[var(--fintech-cobalt)] bg-[var(--fintech-cobalt)] text-white shadow-xs"
                      : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                  }`}
                >
                  <BadgeIcon name={f.icon} size="xs" />
                  <span>{f.label}</span>
                  <span
                    className={`rounded-full px-1.5 font-mono text-[10px] font-black tabular-nums ${
                      on ? "bg-white/25 text-white" : "bg-[var(--fy-card)] text-[var(--fy-fg)]"
                    }`}
                  >
                    {cnt}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grouped Movement Cards */}
        {groupedMoves.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[var(--fy-border)] bg-[var(--fy-muted)]/50 py-10 text-center text-xs text-[var(--fy-fg-m)]">
            ยังไม่มีประวัติความเคลื่อนไหวสต๊อกในหมวดนี้ — กด “รับของเข้า” หรือ “โหมดเช็กสต๊อกด่วนทั้งร้าน” เพื่อเริ่มต้น
          </div>
        ) : (
          <div className="mt-4 grid gap-4">
            {groupedMoves.map((group) => (
              <div key={group.dayKey} className="grid gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 py-2 text-xs">
                  <span className="font-display font-bold text-[var(--fy-fg)]">{group.dayLabel}</span>
                  <div className="flex items-center gap-3 font-sans text-[11px] font-bold tabular-nums">
                    {group.plusQty > 0 && <span className="text-emerald-600 dark:text-emerald-400">+{group.plusQty} ชิ้น</span>}
                    {group.minusQty > 0 && <span className="text-rose-600 dark:text-rose-400">−{group.minusQty} ชิ้น</span>}
                    <span className="text-[var(--fy-fg-m)]">{group.rows.length} รายการ</span>
                  </div>
                </div>

                <ul className="grid gap-2">
                  {group.rows.map((m) => {
                    const meta = MOVE_META[m.kind] ?? MOVE_META.adjust;
                    const Icon = meta.icon;
                    const prod = itemById.get(m.itemId);
                    const unitVal =
                      m.kind === "receive" || m.kind === "waste"
                        ? prod?.cost || prod?.price || 0
                        : prod?.price || 0;
                    const estBaht = Math.abs(m.delta) * unitVal;
                    const beforeQty = m.qtyAfter - m.delta;

                    return (
                      <li
                        key={m.id}
                        className="relative overflow-hidden rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-3 transition hover:border-[var(--fintech-cobalt)]/45"
                      >
                        <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${meta.stripeCls}`} />
                        <div className="flex items-start justify-between gap-2.5 pl-1.5">
                          <div className="flex min-w-0 flex-1 items-start gap-2.5">
                            {prod?.image ? (
                              <img
                                src={cutImg(prod.image)}
                                alt=""
                                aria-hidden="true"
                                width={40}
                                height={40}
                                loading="lazy"
                                decoding="async"
                                className="size-10 shrink-0 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-0.5 object-contain"
                              />
                            ) : (
                              <div className={`grid size-9 shrink-0 place-items-center rounded-xl border ${meta.badgeCls}`}>
                                <Icon size={16} />
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate font-display text-sm font-extrabold text-[var(--fy-fg)]">
                                  {prod?.name ?? m.itemId}
                                </span>
                                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${meta.badgeCls}`}>
                                  {meta.label}
                                </span>
                                {m.ref && (
                                  <span className="rounded-full bg-[var(--fy-muted)] px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[var(--fy-fg)]">
                                    #{m.ref}
                                  </span>
                                )}
                              </div>

                              <p className="mt-0.5 text-xs tabular-nums text-[var(--fy-fg-m)]">
                                ยอดเดิม <b className="font-mono text-[var(--fy-fg)]">{beforeQty}</b> → คงเหลือใหม่{" "}
                                <b className="font-mono text-[var(--fintech-cobalt)]">{m.qtyAfter}</b>
                                {m.note ? ` · หมายเหตุ: ${m.note}` : ""}
                                {m.staff ? ` · โดย ${m.staff}` : ""}
                              </p>

                              <p className="mt-1 inline-flex items-center gap-1 font-sans text-[10px] tabular-nums text-[var(--fy-fg-m)]">
                                <Clock size={10} /> {fmtClock(m.at)} น.
                                {estBaht > 0 ? ` · มูลค่าราว ฿${estBaht.toLocaleString("th-TH")}` : ""}
                              </p>

                              {showMoveNotes && estBaht >= 1 && (
                                <ThaiCashBreakdownStrip amount={estBaht} maxChips={4} size="xs" className="mt-1.5" />
                              )}
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <span
                              className={`font-mono text-lg font-black tabular-nums ${
                                m.delta > 0
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : m.delta < 0
                                    ? "text-rose-600 dark:text-rose-400"
                                    : "text-amber-600 dark:text-amber-300"
                              }`}
                            >
                              {m.delta > 0 ? `+${m.delta}` : m.delta}
                            </span>
                            <span className="block text-[10px] text-[var(--fy-fg-m)]">ชิ้น</span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4.5 Shortcut to Dedicated Boil-Pot & Cost Calculator Page */}
      {onOpenBoil && (
        <section className="fy-card flex flex-wrap items-center justify-between gap-3 border-[#FFC400]/25 bg-[#0C1510] p-4">
          <div className="flex items-center gap-3">
            <BadgeIcon name="pot-boil" size="md" />
            <div>
              <p className="text-sm font-extrabold text-white">คำนวณหม้อต้ม &amp; ต้นทุน (แยกหน้าเฉพาะแล้ว)</p>
              <p className="text-xs text-[#94A3B8]">
                คำนวณต้นทุนต่อขวด วางแผนผลิต และนำเข้าสต็อกขวดอัตโนมัติได้ที่เมนูคำนวณหม้อต้ม
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              onOpenBoil();
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95"
          >
            <BadgeIcon name="pot-boil" size="xs" />
            <span>เปิดหน้าคำนวณหม้อต้ม</span>
          </button>
        </section>
      )}

      {/* 5. Telegram Stock Bot Quick Commands Reference */}
      <section className="fy-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-sm font-extrabold text-[var(--fy-fg)]">
            <Send size={15} className="text-[var(--fintech-cobalt)]" /> คำสั่งเช็กสต๊อกผ่านบอท Telegram
          </h2>
          <span className="rounded-full bg-[var(--fintech-cobalt)]/12 px-2.5 py-0.5 text-[11px] font-bold text-[var(--fintech-cobalt)]">
            {data?.telegram.configured ? `เชื่อมแล้ว ${data.telegram.linked} แชท` : "ยังไม่ตั้งค่าบอท"}
          </span>
        </div>
        <p className="mt-1 text-xs text-[var(--fy-fg-m)]">
          {data?.telegram.configured
            ? "พิมพ์คำสั่งในแชทบอทเพื่อเช็กยอดคงเหลือหรือตัดสต๊อกจากมือถือได้ทันที:"
            : "ตั้งค่าการเชื่อมต่อบอท Telegram ในหน้าตั้งค่า เพื่อแจ้งเตือนเมื่อของใกล้หมดอัตโนมัติ"}
        </p>
        <div className="mt-2.5 grid gap-1.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
          {[
            { cmd: "/stock", desc: "ดูสต๊อกทั้งหมด" },
            { cmd: "/low", desc: "เช็กรายการใกล้หมด" },
            { cmd: "/add red 24", desc: "รับของเข้า" },
            { cmd: "/set red 10", desc: "อัปเดตยอดนับจริง" },
          ].map((c) => (
            <button
              key={c.cmd}
              type="button"
              onClick={() => {
                unlockSfx();
                void navigator.clipboard?.writeText(c.cmd);
                playSfx("tap");
                setToast({ msg: `คัดลอกคำสั่ง ${c.cmd} แล้ว` });
              }}
              className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 py-2 text-left font-mono text-xs transition hover:border-[var(--fintech-cobalt)]/50 active:scale-95"
            >
              <span className="truncate">
                <b className="text-[var(--fintech-cobalt)]">{c.cmd}</b>{" "}
                <span className="text-[var(--fy-fg-m)]">{c.desc}</span>
              </span>
              <Copy size={13} className="shrink-0 text-[var(--fy-fg-m)]" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
