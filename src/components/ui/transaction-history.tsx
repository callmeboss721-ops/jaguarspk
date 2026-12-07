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
    activeCls: string;
    dotCls?: string;
    icon?: string;
  }[] = [
    { id: "all", label: "ทั้งหมด", count: counts.all, activeCls: "border-emerald-600 bg-emerald-600 text-white" },
    {
      id: "income",
      label: "รายรับ",
      count: counts.income,
      activeCls: "border-emerald-600 bg-emerald-600 text-white",
      dotCls: "bg-emerald-400",
    },
    {
      id: "expense",
      label: "รายจ่าย",
      count: counts.expense,
      activeCls: "border-rose-600 bg-rose-600 text-white",
      dotCls: "bg-rose-400",
    },
    {
      id: "cash",
      label: "เงินสด",
      count: counts.cash,
      activeCls: "border-emerald-600 bg-emerald-600 text-white",
      icon: "/brand/pos/pos-pay-cash-2026.webp",
    },
    {
      id: "qr",
      label: "โอน/QR",
      count: counts.qr,
      activeCls: "border-sky-600 bg-sky-600 text-white",
      icon: "/brand/pos/pos-pay-qr-2026.webp",
    },
    {
      id: "slip",
      label: "สลิปโอน",
      count: counts.slip,
      activeCls: "border-violet-600 bg-violet-600 text-white",
      icon: "/brand/v4/png/128/qr-scan.png",
    },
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
            <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${ch.badgeCls}`}>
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
              <p className={`font-display text-xs font-extrabold ${ch.textCls}`}>{it.label}</p>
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
                setViewMode("timeline");
                openEditor(it);
              }}
              className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !px-3 !text-xs"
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
      {/* Clean Header + View Switcher (Timeline vs Data Table) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-2 font-display text-base font-extrabold text-[var(--fy-fg)]">
              <ReceiptText size={17} className="text-emerald-600 dark:text-emerald-400" />
              {title}
            </h3>
            {!canEdit && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--fy-fg-m)]">
                <Lock size={10} /> โหมดดูข้อมูล (แก้ไขได้เฉพาะเจ้าของ)
              </span>
            )}
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--fy-fg-m)]">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">● เงินสด</span>
            <span className="font-semibold text-sky-600 dark:text-sky-400">● โอน/QR</span>
            <span className="font-semibold text-amber-600 dark:text-amber-400">● เดลิเวอรี่</span>
            <span className="font-semibold text-violet-600 dark:text-violet-400">● สลิป</span>
            <span className="font-semibold text-rose-600 dark:text-rose-400">● รายจ่าย</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-0.5">
            <button
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setViewMode("timeline");
              }}
              id="tx-view-timeline"
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
                viewMode === "timeline"
                  ? "bg-emerald-600 text-white shadow-2xs"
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
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
                viewMode === "table"
                  ? "bg-emerald-600 text-white shadow-2xs"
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
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
              showNotesOnAll
                ? "border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-200"
                : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]"
            }`}
            id="tx-toggle-banknotes"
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
            <span>{showNotesOnAll ? "ซ่อนรูปแบงค์" : "แสดงรูปแบงค์"}</span>
          </button>
        </div>
      </div>

      {/* Search + Color-Coded Category Chips */}
      <div className="mt-3 grid gap-2">
        <div className="relative">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ค้นหารหัสออเดอร์ SPK-XXXX, ยอดเงิน, หมายเหตุ..."
            className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-9 pr-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-emerald-500 focus:outline-none sm:text-xs"
            id="tx-search"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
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
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition ${
                  on
                    ? f.activeCls
                    : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                }`}
              >
                {f.icon && (
                  <img
                    src={f.icon}
                    alt=""
                    aria-hidden="true"
                    width={16}
                    height={16}
                    decoding="async"
                    className="size-4 shrink-0 object-contain"
                  />
                )}
                {f.dotCls && <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${f.dotCls}`} />}
                <span>{f.label}</span>
                <span
                  className={`rounded-full px-1.5 font-mono text-[10px] font-black ${
                    on ? "bg-white/25 text-white" : "bg-[var(--fy-card)] text-[var(--fy-fg)]"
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
        /* Mode B: Clean Color-Zoned Day Timeline */
        <div className="mt-4 grid gap-4">
          {groupedByDay.map((group) => (
            <div key={group.dayKey} className="grid gap-2">
              {/* Day Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 py-2 text-xs">
                <span className="font-display font-bold text-[var(--fy-fg)]">{group.dayLabel}</span>
                <div className="flex items-center gap-3 font-mono text-[11px] font-bold">
                  <span className="text-emerald-600 dark:text-emerald-400">
                    +฿{Math.round(group.inSum).toLocaleString("th-TH")}
                  </span>
                  {group.outSum > 0 && (
                    <span className="text-rose-600 dark:text-rose-400">
                      −฿{Math.round(group.outSum).toLocaleString("th-TH")}
                    </span>
                  )}
                  <span className="text-[var(--fy-fg-m)]">{group.rows.length} รายการ</span>
                </div>
              </div>

              {/* Clean Scannable Transaction Rows */}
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
                    <li key={item.key} className={`relative overflow-hidden rounded-2xl border p-3 transition ${ch.cardCls}`}>
                      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${ch.stripeCls}`} />

                      <div className="flex items-start justify-between gap-2.5 pl-2">
                        {/* Left: Channel Icon + Clear Typography */}
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          <div className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border ${ch.badgeCls}`}>
                            <ChannelIcon size={17} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`truncate font-display text-sm font-extrabold ${ch.textCls}`}>
                                {item.label}
                              </span>
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${ch.badgeCls}`}>
                                {ch.label}
                              </span>
                              {!item.counted && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-200">
                                  <CheckCircle2 size={10} /> ผูกออเดอร์
                                </span>
                              )}
                            </div>

                            <p className="mt-0.5 break-words text-xs text-[var(--fy-fg-m)]">{item.sub}</p>

                            <p className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] text-[var(--fy-fg-m)]">
                              <Clock size={10} /> {fmtClock(item.at)} น.
                            </p>

                            {showNotesOnAll && item.amount >= 1 && (
                              <ThaiCashBreakdownStrip amount={item.amount} maxChips={5} size="xs" className="mt-2" />
                            )}
                          </div>
                        </div>

                        {/* Right: Amount + Edit / Delete (Owner) or Lock (Staff) */}
                        <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
                          <span
                            className={`inline-flex items-center gap-0.5 font-mono text-base font-black sm:text-lg ${
                              isIncome ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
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
