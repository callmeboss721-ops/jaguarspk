import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Bike,
  CheckCircle2,
  Clock,
  LayoutList,
  Loader2,
  Lock,
  Pencil,
  QrCode,
  ReceiptText,
  Save,
  ScanLine,
  Search,
  Send,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { EXPENSE_CATS, type FeedItem } from "@/lib/ledger-api";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { ThaiCashBreakdownStrip } from "@/components/ui/thai-cash";
import { JaguarDataTable } from "@/components/ui/jaguar-data-table";
import { MENU } from "@/lib/catalog";

const SMOKE_MINI_MAP: Record<string, string> = {
  "vess-red": "/brand/smoke-mini/png_64/mini-vess-red.png",
  "vess-green": "/brand/smoke-mini/png_64/mini-vess-green.png",
  kruengthip: "/brand/smoke-mini/png_64/mini-krongthip.png",
  "texas-blue": "/brand/smoke-mini/png_64/mini-texas-blue.png",
};

function getProductMiniImage(text: string): string | null {
  const byName = MENU.find((m) => text.includes(m.name));
  if (!byName) return null;
  return SMOKE_MINI_MAP[byName.id] ?? byName.image ?? null;
}

export type TxFilter = "all" | "income" | "expense" | "cash" | "qr" | "slip";
export type TxViewMode = "timeline" | "table";

export interface TxEditPayload {
  item: FeedItem;
  amount: number;
  category?: string;
  method?: string;
  note: string | null;
  area?: string | null;
}

/** Distinct, memorable color zones per transaction category (POSNova Light & Dark adaptive) */
function detectChannel(item: FeedItem): {
  kind: "cash" | "qr" | "slip" | "delivery" | "expense" | "telegram";
  label: string;
  badgeCls: string;
  cardCls: string;
  stripeCls: string;
  textCls: string;
} {
  const s = `${item.label} ${item.sub}`.toLowerCase();
  if (item.kind === "expense") {
    return {
      kind: "expense",
      label: "รายจ่ายร้าน",
      badgeCls: "border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-200",
      cardCls: "border-[var(--fy-border)] bg-[var(--fy-card)] hover:border-rose-400/55",
      stripeCls: "bg-rose-500",
      textCls: "text-rose-800 dark:text-rose-200",
    };
  }
  if (item.src === "slip") {
    return {
      kind: "slip",
      label: "สลิปโอน",
      badgeCls: "border-violet-500/35 bg-violet-500/12 text-violet-700 dark:text-violet-200",
      cardCls: "border-[var(--fy-border)] bg-[var(--fy-card)] hover:border-violet-400/55",
      stripeCls: "bg-violet-500",
      textCls: "text-violet-800 dark:text-violet-200",
    };
  }
  if (item.src === "telegram") {
    return {
      kind: "telegram",
      label: "บอท Telegram",
      badgeCls: "border-indigo-500/35 bg-indigo-500/12 text-indigo-700 dark:text-indigo-200",
      cardCls: "border-[var(--fy-border)] bg-[var(--fy-card)] hover:border-indigo-400/55",
      stripeCls: "bg-indigo-500",
      textCls: "text-indigo-800 dark:text-indigo-200",
    };
  }
  if (s.includes("เงินสด")) {
    return {
      kind: "cash",
      label: "เงินสดหน้าร้าน",
      badgeCls: "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-200",
      cardCls: "border-[var(--fy-border)] bg-[var(--fy-card)] hover:border-emerald-500/55",
      stripeCls: "bg-emerald-500",
      textCls: "text-[var(--fy-fg)]",
    };
  }
  if (s.includes("qr") || s.includes("โอน")) {
    return {
      kind: "qr",
      label: "โอน / QR",
      badgeCls: "border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-200",
      cardCls: "border-[var(--fy-border)] bg-[var(--fy-card)] hover:border-sky-500/55",
      stripeCls: "bg-sky-500",
      textCls: "text-[var(--fy-fg)]",
    };
  }
  return {
    kind: "delivery",
    label: "เดลิเวอรี่",
    badgeCls: "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-200",
    cardCls: "border-[var(--fy-border)] bg-[var(--fy-card)] hover:border-amber-500/55",
    stripeCls: "bg-amber-500",
    textCls: "text-[var(--fy-fg)]",
  };
}

function fmtDayLabel(iso: string): string {
  try {
    const d = new Date(iso);
    const bkkNow = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
    const bkkItem = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(d);
    const full = new Intl.DateTimeFormat("th-TH", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "Asia/Bangkok",
    }).format(d);
    if (bkkNow === bkkItem) return `วันนี้ · ${full}`;
    return full;
  } catch {
    return iso.slice(0, 10);
  }
}

function fmtClock(iso: string): string {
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

function fmtDayKey(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

/**
 * Clean, Scannable Transaction History with:
 *  - Memorable color-coded surfaces per payment/expense channel
 *  - Toggle between Day-Grouped Timeline & Sortable TanStack Data Table (`<table>`)
 *  - Inline Edit Button (`แก้`) for Owner + Clear Read-Only Lock indicator for Staff
 *  - Thai Banknote Denomination Strip on every row
 */
export function TransactionHistoryList({
  items,
  canEdit = false,
  onEdit,
  onDelete,
  title = "ประวัติธุรกรรมละเอียด",
  emptyText = "ยังไม่มีรายการธุรกรรมในช่วงเวลานี้",
}: {
  items: FeedItem[];
  canEdit?: boolean;
  onEdit?: (payload: TxEditPayload) => Promise<void>;
  onDelete?: (id: number) => void;
  title?: string;
  emptyText?: string;
}) {
  const [filter, setFilter] = useState<TxFilter>("all");
  const [viewMode, setViewMode] = useState<TxViewMode>("timeline");
  const [q, setQ] = useState("");
  const [showNotesOnAll, setShowNotesOnAll] = useState(true);

  // Inline Editor State
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editAmt, setEditAmt] = useState("");
  const [editCat, setEditCat] = useState("");
  const [editMethod, setEditMethod] = useState("cash");
  const [editArea, setEditArea] = useState("");
  const [editNote, setEditNote] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const openEditor = (item: FeedItem) => {
    setEditingKey(item.key);
    setEditAmt(String(Math.round(item.amount)));
    setEditCat(item.category ?? (item.kind === "expense" ? EXPENSE_CATS[0] : "รายรับหน้าร้าน"));
    setEditMethod(item.method ?? "cash");
    setEditArea(item.area ?? "หน้าร้าน · เงินสด");
    setEditNote(item.note ?? "");
  };

  const submitEdit = async (e: FormEvent, item: FeedItem) => {
    e.preventDefault();
    if (!onEdit || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await onEdit({
        item,
        amount: Math.max(0, Number(editAmt) || 0),
        category: editCat.trim() || undefined,
        method: editMethod,
        area: editArea.trim() || null,
        note: editNote.trim() || null,
      });
      setEditingKey(null);
    } catch {
      /* Parent onError already displayed the error toast; keep the edit form open so typed changes are preserved. */
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return items.filter((item) => {
      const ch = detectChannel(item);
      if (filter === "income" && item.kind !== "income") return false;
      if (filter === "expense" && item.kind !== "expense") return false;
      if (filter === "cash" && ch.kind !== "cash") return false;
      if (filter === "qr" && ch.kind !== "qr" && ch.kind !== "slip") return false;
      if (filter === "slip" && ch.kind !== "slip") return false;
      if (!query) return true;
      return `${item.label} ${item.sub} ${item.amount}`.toLowerCase().includes(query);
    });
  }, [items, filter, q]);

  const groupedByDay = useMemo(() => {
    const map = new Map<
      string,
      {
        dayKey: string;
        dayLabel: string;
        inSum: number;
        outSum: number;
        rows: FeedItem[];
      }
    >();
    for (const item of filtered) {
      const key = fmtDayKey(item.at);
      let g = map.get(key);
      if (!g) {
        g = { dayKey: key, dayLabel: fmtDayLabel(item.at), inSum: 0, outSum: 0, rows: [] };
        map.set(key, g);
      }
      if (item.kind === "income" && item.counted) g.inSum += item.amount;
      if (item.kind === "expense") g.outSum += item.amount;
      g.rows.push(item);
    }
    return Array.from(map.values());
  }, [filtered]);

  const counts = useMemo(() => {
    let inc = 0;
    let exp = 0;
    let cash = 0;
    let qr = 0;
    let slip = 0;
    for (const i of items) {
      const ch = detectChannel(i);
      if (i.kind === "income") inc++;
      if (i.kind === "expense") exp++;
      if (ch.kind === "cash") cash++;
      if (ch.kind === "qr" || ch.kind === "slip") qr++;
      if (ch.kind === "slip") slip++;
    }
    return { all: items.length, income: inc, expense: exp, cash, qr, slip };
  }, [items]);

  const FILTERS: {
    id: TxFilter;
    label: string;
    count: number;
  }[] = [
    { id: "all", label: "ทั้งหมด", count: counts.all },
    { id: "income", label: "รายรับ", count: counts.income },
    { id: "expense", label: "รายจ่าย", count: counts.expense },
    { id: "cash", label: "เงินสด", count: counts.cash },
    { id: "qr", label: "โอน/QR", count: counts.qr },
    { id: "slip", label: "สลิปโอน", count: counts.slip },
  ];

  // TanStack Data Table Columns
  const tableColumns = useMemo<ColumnDef<FeedItem>[]>(
    () => [
      {
        id: "at",
        accessorKey: "at",
        header: "วัน-เวลา",
        size: 115,
        cell: ({ row }) => (
          <div className="font-mono text-[11px] text-[var(--fy-fg-m)]">
            <span className="block font-bold text-[var(--fy-fg)]">{row.original.at.slice(5, 10)}</span>
            <span>{fmtClock(row.original.at)}</span>
          </div>
        ),
      },
      {
        id: "channel",
        accessorFn: (r) => detectChannel(r).label,
        header: "หมวด/ช่องทาง",
        size: 130,
        cell: ({ row }) => {
          const ch = detectChannel(row.original);
          return (
            <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${ch.badgeCls}`}>
              {ch.label}
            </span>
          );
        },
      },
      {
        id: "label",
        accessorKey: "label",
        header: "รายการ & รายละเอียด",
        cell: ({ row }) => {
          const it = row.original;
          const ch = detectChannel(it);
          return (
            <div className="min-w-[180px]">
              <p className={`font-display text-xs font-bold ${ch.textCls}`}>{it.label}</p>
              <p className="line-clamp-1 text-[11px] text-[var(--fy-fg-m)]">{it.sub}</p>
              {showNotesOnAll && it.amount >= 1 && (
                <ThaiCashBreakdownStrip amount={it.amount} maxChips={4} size="xs" className="mt-1" />
              )}
            </div>
          );
        },
      },
      {
        id: "amount",
        accessorKey: "amount",
        header: "จำนวนเงิน (฿)",
        size: 120,
        meta: { align: "right" },
        cell: ({ row }) => {
          const isInc = row.original.kind === "income";
          return (
            <span className={`font-mono text-sm font-black ${isInc ? "text-emerald-600 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300"}`}>
              {isInc ? "+" : "−"}฿{Math.round(row.original.amount).toLocaleString("th-TH")}
            </span>
          );
        },
      },
      {
        id: "actions",
        enableSorting: false,
        header: "จัดการ",
        size: 95,
        meta: { align: "right" },
        cell: ({ row }) => {
          const it = row.original;
          const editable = Boolean(onEdit && (it.id != null || it.orderCode));
          if (!editable) return <span className="text-[10px] text-[var(--fy-fg-m)]">—</span>;
          if (!canEdit) {
            return (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 py-1 text-[10px] text-[var(--fy-fg-m)]">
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
                setViewMode("timeline");
                openEditor(it);
              }}
              className="fy-ghost-btn !min-h-[38px] !min-w-[44px] !px-3 !text-xs"
            >
              <Pencil size={12} /> แก้ไข
            </button>
          );
        },
      },
    ],
    [canEdit, onEdit, showNotesOnAll],
  );

  return (
    <section
      className="fy-card p-4 sm:p-5"
      id="tx-history-section"
    >
      {/* Fintech Banking Header + View Switcher (Timeline vs Data Table) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 font-display text-base font-bold tracking-tight text-[var(--fy-fg)]">
              <ReceiptText size={17} className="text-[var(--fintech-cobalt)]" />
              {title}
            </h2>
            {!canEdit && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--fy-fg-m)]">
                <Lock size={10} /> โหมดดูข้อมูล (แก้ไขได้เฉพาะเจ้าของ)
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-[var(--fy-fg-m)]">
            เงินสด · โอน/QR · เดลิเวอรี่ · สลิป · รายจ่าย
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-1">
            <button
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setViewMode("timeline");
              }}
              id="tx-view-timeline"
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition ${
                viewMode === "timeline"
                  ? "bg-[var(--fintech-cobalt)] text-white shadow-2xs"
                  : "text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
              }`}
            >
              <LayoutList size={14} /> รายการ
            </button>
            <button
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setViewMode("table");
              }}
              id="tx-view-table"
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition ${
                viewMode === "table"
                  ? "bg-[var(--fintech-cobalt)] text-white shadow-2xs"
                  : "text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
              }`}
            >
              <Table2 size={14} /> ตาราง
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              setShowNotesOnAll((v) => !v);
            }}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition ${
              showNotesOnAll
                ? "border-[var(--fintech-cobalt)]/40 bg-[var(--fintech-cobalt)]/12 text-[var(--fintech-cobalt)]"
                : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]"
            }`}
            id="tx-toggle-banknotes"
          >
            <Banknote size={14} className="shrink-0" />
            <span>{showNotesOnAll ? "ซ่อนรูปแบงค์" : "แสดงรูปแบงค์"}</span>
          </button>
        </div>
      </div>

      {/* Search + Fintech Segmented Filter Pills */}
      <div className="mt-3.5 grid gap-2.5">
        <div className="relative">
          <Search
            size={14}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ค้นหารหัสออเดอร์ SPK-XXXX, ยอดเงิน, หมายเหตุ..."
            aria-label="ค้นหารหัสออเดอร์ ยอดเงิน หรือหมายเหตุ"
            className="min-h-[42px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-9 pr-3.5 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-xs"
            id="tx-search"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {FILTERS.map((f) => {
            const on = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setFilter(f.id);
                }}
                id={`tx-filter-${f.id}`}
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition ${
                  on
                    ? "border-[var(--fintech-cobalt)] bg-[var(--fintech-cobalt)] text-white shadow-2xs"
                    : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                }`}
              >
                <span>{f.label}</span>
                <span
                  className={`rounded-full px-1.5 font-mono text-[10px] font-black tabular-nums ${
                    on ? "bg-white/20 text-white" : "bg-[var(--fy-card)] text-[var(--fy-fg)]"
                  }`}
                >
                  {f.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode A: NameThatUI Sortable Data Table */}
      {viewMode === "table" ? (
        <div className="mt-3">
          <JaguarDataTable
            id="tx-data-table"
            data={filtered}
            columns={tableColumns}
            getRowId={(r) => r.key}
            selectable
            emptyText={emptyText}
          />
        </div>
      ) : groupedByDay.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-[var(--fy-border)] bg-[var(--fy-muted)]/50 py-10 text-center text-xs text-[var(--fy-fg-m)]">
          {emptyText}
        </div>
      ) : (
        /* Mode B: Fintech Banking & Crypto Day Timeline (Ref 753 / 749) */
        <div className="mt-4 grid gap-4">
          {groupedByDay.map((group) => (
            <div key={group.dayKey} className="grid gap-2">
              {/* Day Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 py-2 text-xs">
                <span className="font-display font-bold text-[var(--fy-fg)]">{group.dayLabel}</span>
                <div className="flex items-center gap-3 font-mono text-[11px] font-bold tabular-nums">
                  <span className="text-[#10B981]">
                    +฿{Math.round(group.inSum).toLocaleString("th-TH")}
                  </span>
                  {group.outSum > 0 && (
                    <span className="text-[#EF4444] dark:text-[#F43F5E]">
                      −฿{Math.round(group.outSum).toLocaleString("th-TH")}
                    </span>
                  )}
                  <span className="text-[var(--fy-fg-m)]">{group.rows.length} รายการ</span>
                </div>
              </div>

              {/* Clean Scannable Fintech Transaction Rows */}
              <ul className="grid gap-2" id={`tx-day-${group.dayKey}`}>
                {group.rows.map((item) => {
                  const ch = detectChannel(item);
                  const isIncome = item.kind === "income";
                  const isEditing = editingKey === item.key;
                  const editable = Boolean(onEdit && (item.id != null || item.orderCode));
                  const ChannelIcon =
                    ch.kind === "cash"
                      ? Banknote
                      : ch.kind === "qr"
                        ? QrCode
                        : ch.kind === "slip"
                          ? ScanLine
                          : ch.kind === "telegram"
                            ? Send
                            : ch.kind === "expense"
                              ? ArrowUpRight
                              : Bike;

                  return (
                    <li
                      key={item.key}
                      className="relative overflow-hidden rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-3.5 transition hover:border-[var(--fintech-cobalt)]/45"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        {/* Left: 40x40 Tinted Channel Avatar + SemiBold Title + Meta */}
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <div className={`mt-0.5 grid size-10 shrink-0 place-items-center overflow-hidden rounded-2xl border p-1 ${ch.badgeCls}`}>
                            <img
                              src={
                                ch.kind === "expense"
                                  ? "/brand/3d/icons/11-expense-outflow.png"
                                  : ch.kind === "cash"
                                    ? "/brand/3d/icons/12-thai-banknotes-pack.png"
                                    : ch.kind === "qr"
                                      ? "/brand/3d/icons/10-qr-transfer-plaque.png"
                                      : "/brand/3d/icons/03-delivery-rider.png"
                              }
                              alt=""
                              width={28}
                              height={28}
                              loading="lazy"
                              decoding="async"
                              className="size-7 shrink-0 select-none object-contain"
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {(() => {
                                const miniImg = getProductMiniImage(`${item.label} ${item.sub ?? ""}`);
                                return miniImg ? (
                                  <img
                                    src={miniImg}
                                    alt=""
                                    width={18}
                                    height={18}
                                    loading="lazy"
                                    decoding="async"
                                    className="size-4.5 shrink-0 rounded-md border border-white/10 bg-black/25 object-cover"
                                  />
                                ) : null;
                              })()}
                              <span className={`truncate font-display text-sm font-bold ${ch.textCls}`}>
                                {item.label}
                              </span>
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${ch.badgeCls}`}>
                                {ch.label}
                              </span>
                              {!item.counted && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-[#10B981]/35 bg-[#10B981]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#10B981]">
                                  <CheckCircle2 size={10} /> ผูกออเดอร์
                                </span>
                              )}
                            </div>

                            <p className="mt-0.5 break-words text-xs text-[var(--fy-fg-m)]">{item.sub}</p>

                            <p className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[var(--fy-fg-m)]">
                              <Clock size={10} /> {fmtClock(item.at)} น.
                            </p>

                            {showNotesOnAll && ch.kind === "cash" && item.amount >= 1 && (
                              <ThaiCashBreakdownStrip amount={item.amount} maxChips={5} size="xs" className="mt-2" />
                            )}
                          </div>
                        </div>

                        {/* Right: Tabular-Nums Amount + Edit / Delete (Owner) or Lock (Staff) */}
                        <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
                          <span
                            className={`inline-flex items-center gap-0.5 font-mono text-base font-extrabold tabular-nums sm:text-lg ${
                              isIncome ? "text-[#10B981]" : "text-[#EF4444] dark:text-[#F43F5E]"
                            }`}
                          >
                            {isIncome ? <ArrowDownLeft size={14} /> : <ArrowUpRight size={14} />}
                            {isIncome ? "+" : "−"}฿{Math.round(item.amount).toLocaleString("th-TH")}
                          </span>

                          {editable && canEdit && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  unlockSfx();
                                  playSfx("tap");
                                  if (isEditing) setEditingKey(null);
                                  else openEditor(item);
                                }}
                                id={`tx-edit-${item.key}`}
                                className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !px-3 !text-xs"
                              >
                                <Pencil size={12} /> แก้ไข
                              </button>
                              {item.id != null && onDelete && (
                                <button
                                  type="button"
                                  aria-label="ลบรายการธุรกรรม"
                                  onClick={() => {
                                    unlockSfx();
                                    playSfx("tap");
                                    onDelete(item.id as number);
                                  }}
                                  className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !px-3 text-rose-600 dark:text-rose-400"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Inline Edit Drawer (Owner only) */}
                      {isEditing && canEdit && (
                        <form
                          onSubmit={(e) => void submitEdit(e, item)}
                          className="mt-3 grid gap-2.5 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3 pl-3.5"
                          id={`tx-edit-form-${item.key}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-extrabold text-[var(--fy-fg)]">
                              <Pencil size={13} className="shrink-0 text-emerald-500" />
                              <span className="truncate">แก้ไขรายการ: {item.label}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                unlockSfx();
                                playSfx("tap");
                                setEditingKey(null);
                              }}
                              className="grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-xl text-[var(--fy-fg-m)] hover:bg-[var(--fy-card)] hover:text-[var(--fy-fg)]"
                              aria-label="ปิดหน้าแก้ไข"
                            >
                              <X size={16} />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                              ยอดเงินจริง (฿)
                              <input
                                type="number"
                                min={0}
                                value={editAmt}
                                onChange={(e) => setEditAmt(e.target.value)}
                                required
                                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-black text-[var(--fy-fg)] sm:text-sm"
                              />
                            </label>

                            {item.src === "order" ? (
                              <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                ช่องทาง / โซนส่ง
                                <input
                                  type="text"
                                  value={editArea}
                                  onChange={(e) => setEditArea(e.target.value)}
                                  placeholder="เช่น หน้าร้าน · เงินสด"
                                  className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base text-[var(--fy-fg)] sm:text-xs"
                                />
                              </label>
                            ) : (
                              <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                หมวดหมู่
                                <input
                                  type="text"
                                  value={editCat}
                                  onChange={(e) => setEditCat(e.target.value)}
                                  className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base text-[var(--fy-fg)] sm:text-xs"
                                />
                              </label>
                            )}
                          </div>

                          <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                            หมายเหตุ / บันทึกเพิ่มเติม
                            <input
                              type="text"
                              value={editNote}
                              onChange={(e) => setEditNote(e.target.value)}
                              maxLength={120}
                              placeholder="ระบุเหตุผลที่แก้ไขหรือรายละเอียดบิล..."
                              className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base text-[var(--fy-fg)] sm:text-xs"
                            />
                          </label>

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                unlockSfx();
                                playSfx("tap");
                                setEditingKey(null);
                              }}
                              className="fy-ghost-btn !min-h-[44px] !px-4 !text-xs"
                            >
                              ยกเลิก
                            </button>
                            <button
                              type="submit"
                              disabled={saving}
                              className="fy-pill-btn !min-h-[44px] !px-4 !text-xs"
                            >
                              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                              บันทึกการแก้ไข
                            </button>
                          </div>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
