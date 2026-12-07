import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpDown,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  History,
  LayoutGrid,
  Loader2,
  Lock,
  Minus,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShoppingBag,
  Table2,
  Trash2,
} from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  staffBatchAuditStock,
  staffMoveStock,
  staffStockOverview,
  type StockOverview,
} from "@/lib/stock-api";
import type { MoveKind, StockRow } from "@/lib/stock.server";
import { ThaiCashBreakdownStrip } from "@/components/ui/thai-cash";
import { JaguarDataTable } from "@/components/ui/jaguar-data-table";
import { BatchBoilCard } from "@/components/batch-boil-card";
import { playSfx, unlockSfx } from "@/lib/sfx";

type Toast = { msg: string; error?: boolean } | null;
type Mode = "receive" | "adjust" | "waste";
type StockCatFilter = "all" | "bottle" | "flower" | "smoke" | "low" | "out" | "untracked";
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
};

const CAT_LABELS: Record<string, string> = {
  bottle: "น้ำสมุนไพร 1 ลิตร",
  flower: "ดอกกัญชา",
  smoke: "บุหรี่ซอง",
};

const CAT_ICONS: Record<string, string> = {
  bottle: "/brand/pos/pos-cat-bottle.webp",
  flower: "/brand/pos/pos-cat-flower.webp",
  smoke: "/brand/pos/pos-cat-smoke.webp",
};

const CAT_THEME: Record<
  string,
  { pillCls: string; nameCls: string; cardCls: string }
> = {
  bottle: {
    pillCls: "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-200",
    nameCls: "text-[var(--fy-fg)]",
    cardCls: "border-[var(--fy-border)] bg-[var(--fy-card)] hover:border-emerald-500/45",
  },
  flower: {
    pillCls: "border-fuchsia-500/35 bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-200",
    nameCls: "text-[var(--fy-fg)]",
    cardCls: "border-[var(--fy-border)] bg-[var(--fy-card)] hover:border-fuchsia-500/45",
  },
  smoke: {
    pillCls: "border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-200",
    nameCls: "text-[var(--fy-fg)]",
    cardCls: "border-[var(--fy-border)] bg-[var(--fy-card)] hover:border-sky-500/45",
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
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  search?: string;
  canEdit?: boolean;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const [data, setData] = useState<StockOverview | null>(null);
  const [loading, setLoading] = useState(false);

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

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await staffStockOverview({ data: { token } });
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

  const retailValue = useMemo(
    () => tracked.reduce((s, r) => s + Math.max(0, r.qty) * r.price, 0),
    [tracked],
  );
  const costValue = data?.value ?? 0;
  const estProfit = Math.max(0, retailValue - costValue);

  const combinedQuery = `${search} ${localSearch}`.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const list = items.filter((it) => {
      if (catFilter === "bottle" && it.cat !== "bottle") return false;
      if (catFilter === "flower" && it.cat !== "flower") return false;
      if (catFilter === "smoke" && it.cat !== "smoke") return false;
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
      setToast({ msg: `บันทึกเช็กสต๊อกรวดเดียว ${res.updated} รายการเรียบร้อย!` });
      setCheckMode(false);
      await load();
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
      setToast({ msg: MODE_META[open.mode].ok });
      setOpen(null);
      setAmount("");
      setCost("");
      setLow("");
      setNote("");
      await load();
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
    playSfx("save");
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
    playSfx("save");
    setToast({ msg: `ส่งออกประวัติเคลื่อนไหว ${filteredMoves.length} รายการเรียบร้อย` });
  };

  const CAT_TABS: { id: StockCatFilter; label: string; count: number; icon?: string; warn?: boolean }[] = [
    { id: "all", label: "ทั้งหมด", count: items.length, icon: "/brand/pos/pos-cat-all.webp" },
    { id: "bottle", label: "น้ำสมุนไพร 1 ลิตร", count: items.filter((i) => i.cat === "bottle").length, icon: CAT_ICONS.bottle },
    { id: "flower", label: "ดอกกัญชา", count: items.filter((i) => i.cat === "flower").length, icon: CAT_ICONS.flower },
    { id: "smoke", label: "บุหรี่ซอง", count: items.filter((i) => i.cat === "smoke").length, icon: CAT_ICONS.smoke },
    { id: "low", label: "ใกล้หมด", count: lowItems.length, warn: true },
    { id: "out", label: "หมดเกลี้ยง", count: outItems.length, warn: true },
    { id: "untracked", label: "ยังไม่ผูกสต๊อก", count: items.length - tracked.length },
  ];

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" data-panel="stock">
      {/* ── 1. Executive Inventory KPI Cards with Thai Banknote Strip ── */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="fy-card p-4">
          <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
            <span className="text-xs font-bold text-[var(--fy-fg-m)]">สินค้าที่เช็กสต๊อกอยู่</span>
            <Boxes size={16} />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-black text-[var(--fy-fg)] sm:text-3xl">
            {tracked.length}
            <span className="font-sans text-xs font-semibold text-[var(--fy-fg-m)]">/{items.length} รายการ</span>
          </p>
          <p className="mt-1 text-[11px] text-[var(--fy-fg-m)]">
            พร้อมขาย {tracked.filter((i) => i.qty > i.low).length} · ใกล้หมด {lowItems.length} · หมด {outItems.length}
          </p>
        </div>

        <div
          className={`fy-card p-4 ${
            alertItems.length > 0 ? "border-amber-500/50 bg-amber-500/10" : ""
          }`}
        >
          <div className="flex items-center justify-between text-amber-600 dark:text-amber-400">
            <span className="text-xs font-bold text-[var(--fy-fg-m)]">ต้องเติมด่วน (ใกล้หมด/หมด)</span>
            <AlertTriangle size={16} />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-black text-amber-700 dark:text-amber-300 sm:text-3xl">
            {alertItems.length} <span className="font-sans text-xs font-semibold text-[var(--fy-fg-m)]">รายการ</span>
          </p>
          <p className="mt-1 truncate text-[11px] text-[var(--fy-fg-m)]">
            {alertItems.length > 0 ? alertItems.map((i) => `${i.name} (${i.qty})`).join(", ") : "สต๊อกเพียงพอทุกรายการ"}
          </p>
        </div>

        <div className="fy-card p-4">
          <div className="flex items-center justify-between text-sky-600 dark:text-sky-400">
            <span className="text-xs font-bold text-[var(--fy-fg-m)]">มูลค่าต้นทุนรวมในร้าน</span>
            <Package size={16} />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-black text-[var(--fy-fg)] sm:text-3xl">
            ฿{costValue.toLocaleString("th-TH")}
          </p>
          {costValue > 0 ? (
            <ThaiCashBreakdownStrip amount={costValue} maxChips={3} size="xs" className="mt-1.5" />
          ) : (
            <p className="mt-1 text-[11px] text-[var(--fy-fg-m)]">ระบุต้นทุนตอนกด “รับของเข้า”</p>
          )}
        </div>

        <div className="fy-card p-4">
          <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
            <span className="text-xs font-bold text-[var(--fy-fg-m)]">มูลค่าขายหน้าร้านรวม</span>
            <ArrowUpRight size={16} />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-black text-emerald-600 dark:text-emerald-400 sm:text-3xl">
            ฿{retailValue.toLocaleString("th-TH")}
          </p>
          {estProfit > 0 ? (
            <p className="mt-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              กำไรขั้นต้นคาดการณ์ +฿{estProfit.toLocaleString("th-TH")}
            </p>
          ) : retailValue > 0 ? (
            <ThaiCashBreakdownStrip amount={retailValue} maxChips={3} size="xs" className="mt-1.5" />
          ) : (
            <p className="mt-1 text-[11px] text-[var(--fy-fg-m)]">คำนวณจากยอดคงเหลือ × ราคาขาย</p>
          )}
        </div>
      </div>

      {/* ── 2. Command Toolbar: Quick Physical Check Mode + View Toggle + Search + Category Tabs ── */}
      <div className="fy-card grid grid-cols-1 min-w-0 gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="flex items-center gap-2 font-display text-base font-extrabold text-[var(--fy-fg)]">
                <ClipboardCheck size={18} className="text-emerald-600 dark:text-emerald-400" />
                เช็กสต๊อก &amp; คลังสินค้า
              </h3>
              {!canEdit && (
                <span
                  className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200"
                  id="stock-readonly-badge"
                >
                  <Lock size={10} /> โหมดพนักงาน: ดูยอดคงเหลือได้ (ปรับสต๊อกเฉพาะเจ้าของ)
                </span>
              )}
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--fy-fg-m)]">
              <span className="inline-flex items-center gap-1">
                <img src={CAT_ICONS.bottle} alt="" aria-hidden="true" width={14} height={14} decoding="async" className="size-3.5 object-contain" />
                น้ำสมุนไพร 1 ลิตร
              </span>
              <span className="inline-flex items-center gap-1">
                <img src={CAT_ICONS.flower} alt="" aria-hidden="true" width={14} height={14} decoding="async" className="size-3.5 object-contain" />
                ดอกกัญชา
              </span>
              <span className="inline-flex items-center gap-1">
                <img src={CAT_ICONS.smoke} alt="" aria-hidden="true" width={14} height={14} decoding="async" className="size-3.5 object-contain" />
                บุหรี่ซอง
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Cards vs Table View Switcher */}
            <div className="inline-flex rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-0.5">
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setViewMode("cards");
                }}
                id="stock-view-cards"
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
                  viewMode === "cards"
                    ? "bg-emerald-600 text-white shadow-2xs"
                    : "text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                }`}
              >
                <LayoutGrid size={14} /> การ์ด
              </button>
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setViewMode("table");
                }}
                id="stock-view-table"
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
                  viewMode === "table"
                    ? "bg-emerald-600 text-white shadow-2xs"
                    : "text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                }`}
              >
                <Table2 size={14} /> ตาราง
              </button>
            </div>

            {canEdit &&
              (!checkMode ? (
                <button
                  type="button"
                  onClick={startCheckMode}
                  id="stock-start-batch-check"
                  className="fy-pill-btn !min-h-[44px] !px-3.5 !text-xs"
                >
                  <ClipboardCheck size={15} /> โหมดเช็กสต๊อกด่วนทั้งร้าน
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
                  className="fy-ghost-btn !min-h-[44px] !px-3.5 !text-xs"
                >
                  ยกเลิกโหมดนับด่วน
                </button>
              ))}

            <button
              type="button"
              className="fy-ghost-btn !min-h-[44px] !px-3.5 !text-xs"
              onClick={exportStockCsv}
              disabled={filteredItems.length === 0}
              id="stock-export-csv"
            >
              <Download size={14} /> ส่งออก CSV
            </button>

            <button
              type="button"
              className="fy-ghost-btn !min-h-[44px] !px-3.5 !text-xs"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                void load();
              }}
              disabled={loading}
              aria-label="รีเฟรชสต๊อก"
              id="stock-refresh-btn"
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} รีเฟรช
            </button>
          </div>
        </div>

        {/* Search + Sort + Filter Chips */}
        <div className="grid grid-cols-1 min-w-0 gap-2 sm:grid-cols-[220px_190px_1fr] sm:items-center">
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]"
            />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า / รหัส..."
              className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-9 pr-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-emerald-500 focus:outline-none sm:text-xs"
              id="stock-search-input"
            />
          </div>

          <div className="relative">
            <ArrowUpDown
              size={13}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600 dark:text-emerald-400"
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
              className="min-h-[44px] w-full appearance-none rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-8 pr-4 text-base font-bold text-[var(--fy-fg)] focus:border-emerald-500 focus:outline-none sm:text-xs"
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
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setCatFilter(t.id);
                  }}
                  id={`stock-filter-${t.id}`}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition ${
                    on
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                  }`}
                >
                  {t.icon && (
                    <img
                      src={t.icon}
                      alt=""
                      aria-hidden="true"
                      width={16}
                      height={16}
                      decoding="async"
                      className="size-4 shrink-0 object-contain"
                    />
                  )}
                  {t.warn && <AlertTriangle size={13} className="shrink-0" />}
                  <span>{t.label}</span>
                  <span
                    className={`rounded-full px-1.5 font-mono text-[10px] font-black ${
                      on ? "bg-white/25 text-white" : "bg-[var(--fy-card)] text-[var(--fy-fg)]"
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
            className="sticky top-16 z-30 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-emerald-500/45 bg-[var(--fy-card)] p-3 shadow-md"
            id="stock-batch-bar"
          >
            <div className="min-w-0 flex-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--fy-fg)]">
                <img
                  src="/brand/staff/nav-png/stock.png"
                  alt=""
                  aria-hidden="true"
                  width={16}
                  height={16}
                  decoding="async"
                  className="size-4 shrink-0 rounded object-contain"
                />
                <span>โหมดเช็กสต๊อกหน้าร้าน: กด − / + หรือพิมพ์ยอดที่นับได้จริงในแต่ละการ์ดด้านล่าง</span>
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--fy-fg-m)]">
                แก้ไขแล้ว <b className="font-mono text-emerald-600 dark:text-emerald-400">{changedDraftEntries.length}</b> รายการ
                {changedDraftEntries.length > 0 &&
                  ` (${changedDraftEntries
                    .slice(0, 3)
                    .map((c) => `${c.item.name}: ${c.before}→${c.after}`)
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
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] sm:text-xs"
                id="stock-batch-note"
              />
              <button
                type="button"
                disabled={changedDraftEntries.length === 0 || batchBusy}
                onClick={() => void submitBatchCheck()}
                id="stock-batch-save"
                className="fy-pill-btn !min-h-[44px] !px-4 !text-xs disabled:opacity-40"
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
                  ["รหัสสินค้า", "ชื่อสินค้า", "หมวด", "คงเหลือ", "ทุน/ชิ้น", "ราคาขาย", "มูลค่าขายรวม"],
                  selected.map((it) => [
                    it.id,
                    it.name,
                    it.cat,
                    it.tracked ? it.qty : 0,
                    it.cost,
                    it.price,
                    it.tracked ? Math.max(0, it.qty) * it.price : 0,
                  ]),
                );
                playSfx("save");
                clear();
                setToast({ msg: `ส่งออกสินค้าที่เลือก ${selected.length} รายการแล้ว` });
              }}
              className="fy-pill-btn !min-h-[44px] !px-3.5 !text-xs"
            >
              <Download size={13} /> ส่งออกที่เลือก ({selected.length})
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
                  const ct = CAT_THEME[it.cat] ?? CAT_THEME.bottle;
                  return (
                    <div className="flex items-center gap-2.5">
                      <img
                        src={cutImg(it.image)}
                        alt=""
                        aria-hidden="true"
                        width={36}
                        height={36}
                        loading="lazy"
                        decoding="async"
                        className="size-9 shrink-0 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-muted)] p-0.5 object-contain"
                      />
                      <div>
                        <p className={`font-display text-xs font-extrabold ${ct.nameCls}`}>{it.name}</p>
                        <code className="text-[10px] text-[var(--fy-fg-m)]">{it.id}</code>
                      </div>
                    </div>
                  );
                },
              },
              {
                id: "cat",
                accessorKey: "cat",
                header: "หมวดหมู่",
                size: 130,
                cell: ({ row }) => {
                  const ct = CAT_THEME[row.original.cat] ?? CAT_THEME.bottle;
                  const icon = CAT_ICONS[row.original.cat];
                  return (
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${ct.pillCls}`}>
                      {icon && (
                        <img
                          src={icon}
                          alt=""
                          aria-hidden="true"
                          width={14}
                          height={14}
                          decoding="async"
                          className="size-3.5 shrink-0 object-contain"
                        />
                      )}
                      {CAT_LABELS[row.original.cat] ?? row.original.cat}
                    </span>
                  );
                },
              },
              {
                id: "qty",
                accessorFn: (r) => (r.tracked ? r.qty : -1),
                header: "คงเหลือ",
                size: 95,
                meta: { align: "right" },
                cell: ({ row }) => {
                  const it = row.original;
                  if (!it.tracked) return <span className="text-[var(--fy-fg-m)]">ไม่จำกัด</span>;
                  const cls =
                    it.qty <= 0
                      ? "text-rose-600 dark:text-rose-400"
                      : it.qty <= it.low
                        ? "text-amber-600 dark:text-amber-300"
                        : "text-emerald-600 dark:text-emerald-300";
                  return <span className={`font-mono text-sm font-black ${cls}`}>{it.qty}</span>;
                },
              },
              {
                id: "cost",
                accessorKey: "cost",
                header: "ทุน/ชิ้น",
                size: 85,
                meta: { align: "right" },
                cell: ({ row }) => (
                  <span className="text-[var(--fy-fg-m)]">{row.original.cost > 0 ? `฿${row.original.cost}` : "—"}</span>
                ),
              },
              {
                id: "price",
                accessorKey: "price",
                header: "ราคาขาย",
                size: 90,
                meta: { align: "right" },
                cell: ({ row }) => (
                  <span className="font-bold text-emerald-700 dark:text-amber-300">฿{row.original.price}</span>
                ),
              },
              {
                id: "value",
                accessorFn: (r) => (r.tracked ? Math.max(0, r.qty) * r.price : 0),
                header: "มูลค่าขายรวม",
                size: 120,
                meta: { align: "right" },
                cell: ({ row }) => {
                  const v = row.original.tracked ? Math.max(0, row.original.qty) * row.original.price : 0;
                  return <span className="font-bold text-[var(--fy-fg)]">{v > 0 ? `฿${v.toLocaleString("th-TH")}` : "—"}</span>;
                },
              },
              {
                id: "actions",
                enableSorting: false,
                header: "จัดการ",
                size: 110,
                meta: { align: "right" },
                cell: ({ row }) => {
                  const it = row.original;
                  if (!canEdit) {
                    return (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2 py-1 text-[10px] text-[var(--fy-fg-m)]">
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
                        setOpen({ id: it.id, mode: "adjust" });
                        setAmount(it.tracked ? String(it.qty) : "");
                        setCost(it.cost ? String(it.cost) : "");
                        setLow(it.tracked ? String(it.low) : "5");
                      }}
                      className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !px-3 !text-xs"
                    >
                      <Pencil size={12} /> แก้ไข
                    </button>
                  );
                },
              },
            ] satisfies ColumnDef<StockRow, unknown>[]
          }
        />
      ) : filteredItems.length === 0 ? (
        <div className="fy-card py-10 text-center text-xs text-[var(--fy-fg-m)]">
          ไม่พบสินค้าในหมวดหรือคำค้นหานี้
        </div>
      ) : (
        /* 3B. Color-Zoned Product Stock Cards Grid */
        <div className="grid grid-cols-1 min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((it) => {
            const pct = it.tracked ? Math.min(100, Math.max(4, Math.round((it.qty / Math.max(it.low * 4, 20)) * 100))) : 0;
            const state = !it.tracked ? "off" : it.qty <= 0 ? "out" : it.qty <= it.low ? "low" : "ok";
            const isOpen = open?.id === it.id;
            const catTheme = CAT_THEME[it.cat] ?? CAT_THEME.bottle;
            const catIcon = CAT_ICONS[it.cat];

            const draftVal = it.id in draftCounts ? draftCounts[it.id] : it.tracked ? it.qty : 0;
            const draftDiff = draftVal - (it.tracked ? it.qty : 0);
            const itemCostTotal = it.tracked && it.qty > 0 && it.cost > 0 ? it.qty * it.cost : 0;
            const itemRetailTotal = it.tracked && it.qty > 0 ? it.qty * it.price : 0;

            return (
              <article
                key={it.id}
                id={`stock-card-${it.id}`}
                className={`fy-card relative flex flex-col justify-between gap-3 p-4 transition ${
                  state === "out"
                    ? "border-rose-500/55 bg-rose-500/[0.06]"
                    : state === "low"
                      ? "border-amber-500/55 bg-amber-500/[0.06]"
                      : catTheme.cardCls
                }`}
              >
                {/* Top Info Row */}
                <div className="flex items-start gap-3">
                  <div className="grid size-14 shrink-0 place-items-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-1">
                    <img
                      src={cutImg(it.image)}
                      alt={it.name}
                      width={48}
                      height={48}
                      className="size-12 object-contain"
                      loading="lazy"
                      decoding="async"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${catTheme.pillCls}`}>
                        {catIcon && (
                          <img
                            src={catIcon}
                            alt=""
                            aria-hidden="true"
                            width={14}
                            height={14}
                            decoding="async"
                            className="size-3.5 shrink-0 object-contain"
                          />
                        )}
                        {CAT_LABELS[it.cat] ?? it.cat}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          state === "out"
                            ? "bg-rose-500/15 text-rose-700 dark:text-rose-200"
                            : state === "low"
                              ? "bg-amber-500/15 text-amber-800 dark:text-amber-200"
                              : state === "ok"
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-200"
                                : "bg-[var(--fy-muted)] text-[var(--fy-fg-m)]"
                        }`}
                      >
                        {state === "out"
                          ? "ของหมด"
                          : state === "low"
                            ? `ใกล้หมด (≤${it.low})`
                            : state === "ok"
                              ? "พร้อมขาย"
                              : "ยังไม่ผูกสต๊อก"}
                      </span>
                    </div>

                    <p className={`mt-1 line-clamp-2 font-display text-sm font-extrabold leading-snug ${catTheme.nameCls}`}>
                      {it.name}
                    </p>
                    <p className="font-mono text-[11px] text-[var(--fy-fg-m)]">
                      ขาย ฿{it.price}
                      {it.cost > 0 ? ` · ทุน ฿${it.cost}` : ""}
                      {it.cost > 0 && it.price > it.cost ? (
                        <span className="font-bold text-emerald-600 dark:text-emerald-300">
                          {" "}
                          (+฿{it.price - it.cost} · {Math.round(((it.price - it.cost) / it.price) * 100)}%)
                        </span>
                      ) : null}
                    </p>
                  </div>

                  {/* Current Qty Badge */}
                  <div className="shrink-0 text-right">
                    <p
                      className={`font-mono text-2xl font-black leading-none ${
                        state === "out"
                          ? "text-rose-600 dark:text-rose-400"
                          : state === "low"
                            ? "text-amber-600 dark:text-amber-300"
                            : state === "ok"
                              ? "text-emerald-600 dark:text-emerald-300"
                              : "text-[var(--fy-fg-m)]"
                      }`}
                      id={`stock-qty-${it.id}`}
                    >
                      {it.tracked ? it.qty : "—"}
                    </p>
                    <span className="text-[10px] font-semibold text-[var(--fy-fg-m)]">คงเหลือ</span>
                  </div>
                </div>

                {/* Stock Meter Bar + Stock Value Banknote Strip */}
                <div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--fy-muted)]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        state === "out"
                          ? "bg-rose-500"
                          : state === "low"
                            ? "bg-amber-500"
                            : state === "ok"
                              ? "bg-emerald-500"
                              : "bg-slate-300 dark:bg-white/15"
                      }`}
                      style={{ width: `${it.tracked ? pct : 0}%` }}
                    />
                  </div>
                  {it.tracked && it.qty > 0 && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[10px] text-[var(--fy-fg-m)]">
                      <span>
                        มูลค่าขาย <b className="font-mono text-[var(--fy-fg)]">฿{itemRetailTotal.toLocaleString("th-TH")}</b>
                        {itemCostTotal > 0 ? ` (ทุน ฿${itemCostTotal.toLocaleString("th-TH")})` : ""}
                      </span>
                      <ThaiCashBreakdownStrip amount={itemRetailTotal} maxChips={2} size="xs" />
                    </div>
                  )}
                </div>

                {/* Action Row: Staff Read-Only Badge OR Owner Batch/Quick Controls */}
                {!canEdit ? (
                  <div className="flex items-center justify-between rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 py-2 text-[11px] text-[var(--fy-fg-m)]">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Lock size={12} className="text-amber-600 dark:text-amber-300" /> โหมดดูสต๊อกอย่างเดียว
                    </span>
                    <span>แก้ยอดเฉพาะเจ้าของร้าน</span>
                  </div>
                ) : checkMode ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-[var(--fy-muted)] px-2.5 py-2">
                    <div className="text-xs">
                      <span className="font-bold text-[var(--fy-fg)]">นับได้จริง:</span>
                      {(draftDiff !== 0 || (!it.tracked && it.id in draftCounts)) && (
                        <span
                          className={`ml-1.5 font-mono text-[11px] font-extrabold ${
                            draftDiff > 0
                              ? "text-emerald-600 dark:text-emerald-300"
                              : draftDiff < 0
                                ? "text-rose-600 dark:text-rose-300"
                                : "text-amber-600 dark:text-amber-300"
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
                        className="grid size-11 min-h-[44px] min-w-[44px] place-items-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg)] active:scale-95"
                        aria-label={`ลดยอดนับ ${it.name}`}
                      >
                        <Minus size={14} />
                      </button>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={it.id in draftCounts ? String(draftCounts[it.id]) : ""}
                        placeholder={it.tracked ? String(it.qty) : "ยังไม่นับ"}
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
                        className="min-h-[44px] w-16 rounded-xl border border-emerald-500/45 bg-[var(--fy-card)] text-center font-mono text-base font-black text-[var(--fy-fg)] sm:text-sm"
                        id={`stock-draft-${it.id}`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          unlockSfx();
                          playSfx("tap");
                          setDraftQty(it.id, draftVal + 1);
                        }}
                        className="grid size-11 min-h-[44px] min-w-[44px] place-items-center rounded-xl bg-emerald-600 text-white active:scale-95"
                        aria-label={`เพิ่มยอดนับ ${it.name}`}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {(Object.keys(MODE_META) as Mode[]).map((m) => {
                      const Icon = MODE_META[m].icon;
                      const active = isOpen && open?.mode === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          id={`stock-act-${it.id}-${m}`}
                          onClick={() => {
                            unlockSfx();
                            playSfx("tap");
                            setOpen(active ? null : { id: it.id, mode: m });
                            setAmount(m === "adjust" && it.tracked ? String(it.qty) : "");
                            setCost(it.cost ? String(it.cost) : "");
                            setLow(it.tracked ? String(it.low) : "5");
                            setNote("");
                          }}
                          className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-extrabold transition active:scale-95 ${
                            active
                              ? MODE_META[m].btnCls
                              : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg)] hover:border-emerald-500/45"
                          }`}
                        >
                          <Icon size={13} className="shrink-0" />
                          <span className="whitespace-nowrap sm:hidden">{MODE_META[m].short}</span>
                          <span className="hidden truncate sm:inline">{MODE_META[m].label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Expanded Quick Drawer Form for Single Item (Owner only) */}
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
                        <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-amber-300">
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
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-emerald-500/35 bg-[var(--fy-card)] px-3 font-mono text-xs font-extrabold text-emerald-700 active:scale-95 dark:text-emerald-300"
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
                          className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-extrabold text-[var(--fy-fg)] sm:text-sm"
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
                          className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base text-[var(--fy-fg)] sm:text-xs"
                        />
                      </label>
                    </div>

                    {open.mode !== "waste" && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                          ต้นทุน/ชิ้น (฿)
                          <input
                            inputMode="numeric"
                            value={cost}
                            onChange={(e) => setCost(e.target.value.replace(/\D/g, ""))}
                            placeholder="0"
                            className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-bold text-[var(--fy-fg)] sm:text-xs"
                          />
                        </label>
                        <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                          แจ้งเตือนเมื่อเหลือ ≤
                          <input
                            inputMode="numeric"
                            value={low}
                            onChange={(e) => setLow(e.target.value.replace(/\D/g, ""))}
                            placeholder="5"
                            className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-bold text-[var(--fy-fg)] sm:text-xs"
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
            <h3 className="flex items-center gap-2 font-display text-base font-extrabold text-[var(--fy-fg)]">
              <History size={17} className="text-emerald-600 dark:text-emerald-400" />
              ประวัติเช็กสต๊อก &amp; ความเคลื่อนไหวสินค้า
            </h3>
            <p className="text-[11px] text-[var(--fy-fg-m)]">
              บันทึกครบทุกครั้งที่รับของเข้า · ตัดขายอัตโนมัติ · เช็กนับจริง · ตัดเสีย พร้อมมูลค่าธนบัตรไทย
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={exportMovesCsv}
              disabled={filteredMoves.length === 0}
              id="stock-export-moves-csv"
              className="fy-ghost-btn !min-h-[44px] !px-3.5 !text-xs disabled:opacity-40"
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
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                showMoveNotes
                  ? "border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-200"
                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]"
              }`}
            >
              <img
                src="/brand/pos/pos-pay-cash-2026.webp"
                alt=""
                aria-hidden="true"
                width={16}
                height={16}
                decoding="async"
                className="size-4 shrink-0 object-contain"
              />
              <span>{showMoveNotes ? "ซ่อนรูปแบงค์มูลค่า" : "แสดงรูปแบงค์มูลค่า"}</span>
            </button>
          </div>
        </div>

        {/* Search + Filter Chips */}
        <div className="mt-3 grid gap-2">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]" />
            <input
              type="search"
              value={moveSearch}
              onChange={(e) => setMoveSearch(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า, รหัสบิล SPK-XXXX, พนักงาน, หมายเหตุ..."
              className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-9 pr-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-emerald-500 focus:outline-none sm:text-xs"
              id="stock-move-search"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: "all", label: "ทั้งหมด" },
                { id: "receive", label: "รับของเข้า" },
                { id: "sale", label: "ตัดขายบิล" },
                { id: "adjust", label: "เช็กนับสต๊อก" },
                { id: "waste", label: "ตัดเสีย" },
                { id: "restore", label: "คืนสต๊อก" },
              ] as { id: MoveFilter; label: string }[]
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
                    playSfx("tap");
                    setMoveFilter(f.id);
                  }}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition ${
                    on
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                  }`}
                >
                  <span>{f.label}</span>
                  <span
                    className={`rounded-full px-1.5 font-mono text-[10px] font-black ${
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
                  <div className="flex items-center gap-3 font-mono text-[11px] font-bold">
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
                        className="relative overflow-hidden rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-3 transition hover:border-emerald-500/45"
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
                                  <span className="rounded-full bg-[var(--fy-muted)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--fy-fg)]">
                                    #{m.ref}
                                  </span>
                                )}
                              </div>

                              <p className="mt-0.5 text-xs text-[var(--fy-fg-m)]">
                                ยอดเดิม <b className="font-mono text-[var(--fy-fg)]">{beforeQty}</b> → คงเหลือใหม่{" "}
                                <b className="font-mono text-emerald-600 dark:text-emerald-400">{m.qtyAfter}</b>
                                {m.note ? ` · หมายเหตุ: ${m.note}` : ""}
                                {m.staff ? ` · โดย ${m.staff}` : ""}
                              </p>

                              <p className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] text-[var(--fy-fg-m)]">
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
                              className={`font-mono text-lg font-black ${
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

      {/* 4.5 Boil Pot Cost & Yield Tracker (หม้อต้ม & เติมสต๊อกขวด) */}
      <BatchBoilCard
        token={token}
        staffName={staffName}
        canEdit={canEdit}
        onSaved={() => void load()}
        onError={onError}
        setToast={setToast}
      />

      {/* 5. Telegram Stock Bot Quick Commands Reference */}
      <section className="fy-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-display text-sm font-extrabold text-[var(--fy-fg)]">
            <Send size={15} className="text-sky-600 dark:text-sky-400" /> คำสั่งเช็กสต๊อกผ่านบอท Telegram
          </h3>
          <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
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
              className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 py-2 text-left font-mono text-xs transition hover:border-emerald-500/50 active:scale-95"
            >
              <span className="truncate">
                <b className="text-emerald-700 dark:text-emerald-300">{c.cmd}</b>{" "}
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
