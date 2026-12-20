import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  FileText,
  Landmark,
  Loader2,
  Lock,
  MoreHorizontal,
  Pencil,
  ReceiptText,
  Rows3,
  Save,
  ShoppingCart,
  Trash2,
  UserCheck,
  Wallet,
} from "@/components/staff/StaffLucide3DBridge";
import type { ColumnDef } from "@tanstack/react-table";
import { EXPENSE_CATS, type FeedItem } from "@/lib/ledger-api";
import { ADVANCE_PAYERS, EXPENSE_POCKETS, advancePayerStyle, type ExpensePocket } from "@/lib/batch-constants";
import {
  parseStructuredBill,
  type BillPaymentGroup,
  type StructuredBillView,
} from "@/lib/bill-format";
import {
  BILL_HISTORY_GROUPS,
  classifyBillHistoryRow,
  type BillHistoryGroupId,
} from "@/lib/bill-history-groups";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { ThaiCashBreakdownStrip } from "@/components/ui/thai-cash";
import { JaguarDataTable } from "@/components/ui/lazy-staff-modules";
import { BadgeIcon, type BadgeIconName } from "@/components/ui/badge-icon";
import { BillHistoryGroupedList } from "@/components/ui/bill-history-grouped-list";

export type TxFilter = "all" | BillHistoryGroupId;
export type TxViewMode = "grouped" | "timeline" | "table";

export interface TxEditPayload {
  item: FeedItem;
  amount: number;
  category?: string;
  method?: string;
  note: string | null;
  area?: string | null;
  pocket?: ExpensePocket;
  advancedBy?: string | null;
  advanceCleared?: boolean;
}

/** Crisp Money-Bag Mini-Icon (ไอคอนถุงเงินสำหรับเงินสด) */
export function MoneyBagMiniIcon({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <img
      src="/assets/icons/master3d/coins-stack-24k-gold-256.webp"
      alt=""
      width={size}
      height={size}
      decoding="async"
      className={`shrink-0 object-contain ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}

interface PaymentVisualTheme {
  group: BillPaymentGroup;
  shortLabel: string;
  leftBarCls: string;
  cardBorderCls: string;
  bandCls: string;
  iconBoxCls: string;
  pillCls: string;
  amountWellCls: string;
  amountTextCls: string;
}

function getPaymentTheme(group: BillPaymentGroup): PaymentVisualTheme {
  if (group === "cash") {
    return {
      group: "cash",
      shortLabel: "เงินสด",
      leftBarCls: "bg-gradient-to-b from-[#00E676] via-[#10B981] to-[#A6FF00]",
      cardBorderCls: "border-emerald-500/28 hover:border-emerald-400/60",
      bandCls:
        "border-emerald-500/35 bg-gradient-to-r from-emerald-500/16 via-emerald-500/8 to-transparent",
      iconBoxCls:
        "border-emerald-400/50 bg-emerald-500/20 text-emerald-600 dark:text-[#00E676]",
      pillCls:
        "border-emerald-500/45 bg-emerald-500/18 text-emerald-800 dark:text-[#A6FF00]",
      amountWellCls:
        "border-emerald-500/40 bg-emerald-950/75 dark:bg-[#04120B]",
      amountTextCls: "text-emerald-300 dark:text-[#A6FF00]",
    };
  }
  if (group === "transfer") {
    return {
      group: "transfer",
      shortLabel: "เงินโอน",
      leftBarCls: "bg-gradient-to-b from-[#00D4FF] via-[#38BDF8] to-[#818CF8]",
      cardBorderCls: "border-sky-500/30 hover:border-sky-400/60",
      bandCls:
        "border-sky-500/38 bg-gradient-to-r from-sky-500/18 via-cyan-500/8 to-transparent",
      iconBoxCls:
        "border-sky-400/50 bg-sky-500/20 text-sky-600 dark:text-[#00D4FF]",
      pillCls:
        "border-sky-400/50 bg-sky-500/18 text-sky-800 dark:text-[#7DD3FC]",
      amountWellCls:
        "border-sky-400/45 bg-sky-950/80 dark:bg-[#040D17]",
      amountTextCls: "text-sky-200 dark:text-[#38BDF8]",
    };
  }
  return {
    group: "expense",
    shortLabel: "รายจ่าย",
    leftBarCls: "bg-gradient-to-b from-[#FF3B5C] via-rose-500 to-orange-400",
    cardBorderCls: "border-rose-500/28 hover:border-rose-400/55",
    bandCls:
      "border-rose-500/35 bg-gradient-to-r from-rose-500/16 via-rose-500/7 to-transparent",
    iconBoxCls:
      "border-rose-400/50 bg-rose-500/20 text-rose-600 dark:text-[#FF5C77]",
    pillCls:
      "border-rose-400/45 bg-rose-500/16 text-rose-800 dark:text-rose-200",
    amountWellCls:
      "border-rose-500/40 bg-rose-950/80 dark:bg-[#16060B]",
    amountTextCls: "text-rose-200 dark:text-[#FF6B86]",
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

function fmtClockShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
  } catch {
    return iso.slice(11, 16);
  }
}

function fmtDayKey(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

type EnrichedRow = {
  item: FeedItem;
  bill: StructuredBillView;
  seqNo: number; // chronological sequence number within the day ("รายการที่ #N")
};

/**
 * JAGUAR SPK — Space-Action Hierarchical Bill List
 *
 * Designed for instant visual scanning, generous breathing room, and tactile depth:
 *  - Tier 1: Prominent `"รายการที่ #N"` + short bill code + dedicated `"ผู้ทำรายการ"` slot
 *  - Tier 2: Color-separated `"เงินสด"` (Money Bag · Emerald) vs `"เงินโอน"` (Bank · Cyan) band
 *            paired with high-contrast large `"จำนวนเงิน"` display well
 *  - Tier 3: Airy Product Mini-Table with Cart mini-icon, 1-to-1 product mini-icons & shortened names
 *  - Tier 4: Clean Space-Action footer (time, optional banknotes, edit/delete actions)
 */
/** Faint gold crown watermark (bottom-right of every bill card). */
function BillCrownWatermark() {
  return (
    <img
      src="/icons/3d/ui-crown.webp"
      alt=""
      aria-hidden="true"
      decoding="async"
      className="jg-bc-watermark object-contain"
    />
  );
}

export function TransactionHistoryList({
  items,
  canEdit = false,
  onEdit,
  onDelete,
  title = "รายการบิล",
  emptyText = "ยังไม่มีรายการบิลในช่วงเวลานี้",
  searchQuery,
}: {
  items: FeedItem[];
  canEdit?: boolean;
  onEdit?: (payload: TxEditPayload) => Promise<void>;
  onDelete?: (id: number) => void;
  title?: string;
  emptyText?: string;
  searchQuery?: string;
}) {
  const [filter, setFilter] = useState<TxFilter>("all");
  const [viewMode, setViewMode] = useState<TxViewMode>("grouped");
  const [q, setQ] = useState("");
  const [showNotesOnAll, setShowNotesOnAll] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  useEffect(() => {
    if (searchQuery === undefined) return;
    setQ(searchQuery);
    if (searchQuery.trim()) setCollapsed(false);
  }, [searchQuery]);
  // Density toggle: "compact" hides secondary badges/remarks for a faster scan
  const [density, setDensity] = useState<"comfy" | "compact">("comfy");
  // Only one bill shows its hidden action row at a time
  const [actionsKey, setActionsKey] = useState<string | null>(null);

  // Inline Editor State
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editAmt, setEditAmt] = useState("");
  const [editCat, setEditCat] = useState("");
  const [editMethod, setEditMethod] = useState("cash");
  const [editArea, setEditArea] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editPocket, setEditPocket] = useState<ExpensePocket>("counter_cash");
  const [editAdvancedBy, setEditAdvancedBy] = useState<string>("นอต");
  const [editAdvanceCleared, setEditAdvanceCleared] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const openEditor = (item: FeedItem) => {
    setEditingKey(item.key);
    setEditAmt(String(Math.round(item.amount)));
    setEditCat(item.category ?? (item.kind === "expense" ? EXPENSE_CATS[0] : "รายรับหน้าร้าน"));
    setEditMethod(item.method ?? "cash");
    setEditArea(item.area ?? "หน้าร้าน · เงินสด");
    setEditNote(item.note ?? "");
    setEditPocket(item.pocket ?? "counter_cash");
    setEditAdvancedBy(item.advancedBy ?? "นอต");
    setEditAdvanceCleared(Boolean(item.advanceCleared));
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
        pocket: item.kind === "expense" ? editPocket : undefined,
        advancedBy:
          item.kind === "expense"
            ? editPocket === "advance"
              ? editAdvancedBy.trim() || "นอต"
              : null
            : undefined,
        advanceCleared: item.kind === "expense" && editPocket === "advance" ? editAdvanceCleared : undefined,
      });
      setEditingKey(null);
    } catch {
      /* Parent onError already displayed the error toast */
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  // Pre-parse every item once & assign stable chronological per-day sequence number ("รายการที่ #1..#N")
  const parsedAll = useMemo<EnrichedRow[]>(() => {
    const byDayCount = new Map<string, FeedItem[]>();
    for (const it of items) {
      const dk = fmtDayKey(it.at);
      const arr = byDayCount.get(dk);
      if (arr) arr.push(it);
      else byDayCount.set(dk, [it]);
    }
    const seqByKey = new Map<string, number>();
    for (const [, dayItems] of byDayCount) {
      const asc = [...dayItems].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
      asc.forEach((it, idx) => {
        seqByKey.set(it.key, idx + 1);
      });
    }
    return items.map((item) => ({
      item,
      bill: parseStructuredBill(item),
      seqNo: seqByKey.get(item.key) ?? 1,
    }));
  }, [items]);

  const groupCounts = useMemo(() => {
    const counts: Record<BillHistoryGroupId, number> = {
      cash: 0,
      qr: 0,
      beverage: 0,
      expense: 0,
      shift: 0,
      stock_boil: 0,
    };
    for (const row of parsedAll) {
      counts[classifyBillHistoryRow(row.item, row.bill)] += 1;
    }
    return counts;
  }, [parsedAll]);

  const filtered = useMemo<EnrichedRow[]>(() => {
    const query = q.trim().toLowerCase();
    return parsedAll.filter(({ item, bill, seqNo }) => {
      if (filter !== "all" && classifyBillHistoryRow(item, bill) !== filter) return false;
      if (!query) return true;
      return `#${seqNo} ${item.label} ${item.sub} ${bill.actorName} ${bill.memberName ?? ""} ${item.amount}`
        .toLowerCase()
        .includes(query);
    });
  }, [parsedAll, filter, q]);

  const groupedByDay = useMemo(() => {
    const map = new Map<
      string,
      {
        dayKey: string;
        dayLabel: string;
        inSum: number;
        outSum: number;
        cashSum: number;
        transferSum: number;
        rows: EnrichedRow[];
      }
    >();
    for (const row of filtered) {
      const key = fmtDayKey(row.item.at);
      let g = map.get(key);
      if (!g) {
        g = {
          dayKey: key,
          dayLabel: fmtDayLabel(row.item.at),
          inSum: 0,
          outSum: 0,
          cashSum: 0,
          transferSum: 0,
          rows: [],
        };
        map.set(key, g);
      }
      if (row.item.kind === "income" && row.item.counted) {
        g.inSum += row.item.amount;
        if (row.bill.paymentGroup === "cash") g.cashSum += row.item.amount;
        if (row.bill.paymentGroup === "transfer") g.transferSum += row.item.amount;
      }
      if (row.item.kind === "expense") g.outSum += row.item.amount;
      g.rows.push(row);
    }
    return Array.from(map.values());
  }, [filtered]);

  const FILTERS: {
    id: TxFilter;
    label: string;
    count: number;
    color?: string;
    icon?: BadgeIconName;
  }[] = [
    { id: "all", label: "ทั้งหมด", count: parsedAll.length, color: "var(--jg-system-silver)" },
    ...BILL_HISTORY_GROUPS.map((group) => ({
      id: group.id as TxFilter,
      label: group.shortTitle,
      count: groupCounts[group.id],
      color: group.color,
      icon: group.icon,
    })),
  ];

  // TanStack Data Table Columns (compact & airy)
  const tableColumns = useMemo<ColumnDef<EnrichedRow>[]>(
    () => [
      {
        id: "seq",
        accessorKey: "seqNo",
        header: "รายการที่",
        size: 110,
        cell: ({ row }) => (
          <div>
            <span className="inline-flex items-center rounded-lg border border-[#FFC400]/40 bg-[#FFC400]/14 px-2 py-0.5 font-mono text-xs font-black text-[#FFC400]">
              #{row.original.seqNo}
            </span>
            <span className="mt-0.5 block font-sans tabular-nums text-[10.5px] text-[var(--fy-fg-m)]">
              {fmtClockShort(row.original.item.at)} น.
            </span>
          </div>
        ),
      },
      {
        id: "actor",
        accessorFn: (r) => r.bill.actorName,
        header: "ผู้ทำรายการ",
        size: 125,
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2.5 py-1 text-xs font-bold text-[var(--fy-fg)]">
            <UserCheck size={12} className="text-[#00E676]" />
            <span className="truncate">{row.original.bill.actorName}</span>
          </span>
        ),
      },
      {
        id: "channel",
        accessorFn: (r) => r.bill.paymentLabel,
        header: "ชำระเงิน",
        size: 115,
        cell: ({ row }) => {
          const th = getPaymentTheme(row.original.bill.paymentGroup);
          return (
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${th.pillCls}`}>
              {th.group === "cash" ? (
                <MoneyBagMiniIcon size={12} />
              ) : th.group === "transfer" ? (
                <Landmark size={12} />
              ) : (
                <Wallet size={12} />
              )}
              {row.original.bill.paymentLabel}
            </span>
          );
        },
      },
      {
        id: "items",
        accessorFn: (r) => r.bill.lines.map((l) => l.shortName).join(", "),
        header: "สินค้า",
        cell: ({ row }) => {
          const { bill } = row.original;
          if (bill.lines.length === 0) {
            return (
              <span className="text-xs font-semibold text-[var(--fy-fg)]">
                {bill.shortHeaderTitle}
                {bill.cleanRemark ? ` · ${bill.cleanRemark}` : ""}
              </span>
            );
          }
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              {bill.lines.map((ln, idx) => (
                <span
                  key={`${ln.shortName}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2 py-0.5 text-xs font-bold text-[var(--fy-fg)]"
                >
                  <span className="jg-mini-icon-pod grid size-5.5 shrink-0 place-items-center rounded-md border border-white/15 p-0.5">
                    <img
                      src={ln.iconSrc}
                      alt=""
                      width={18}
                      height={18}
                      loading="lazy"
                      decoding="async"
                      className="jg-mini-icon-img size-4 object-contain"
                    />
                  </span>
                  <span>{ln.shortName}</span>
                  <span className="font-mono text-[11px] text-[#FFC400]">×{ln.qty}</span>
                </span>
              ))}
            </div>
          );
        },
      },
      {
        id: "amount",
        accessorFn: (r) => r.item.amount,
        header: "จำนวนเงิน",
        size: 120,
        meta: { align: "right" },
        cell: ({ row }) => {
          const isInc = row.original.item.kind === "income";
          const th = getPaymentTheme(row.original.bill.paymentGroup);
          return (
            <span className={`inline-flex rounded-xl border px-2.5 py-1 font-sans text-sm font-black tabular-nums ${th.amountWellCls} ${th.amountTextCls}`}>
              {isInc ? "+" : "−"}฿{Math.round(row.original.item.amount).toLocaleString("th-TH")}
            </span>
          );
        },
      },
      {
        id: "actions",
        enableSorting: false,
        header: "จัดการ",
        size: 86,
        meta: { align: "right" },
        cell: ({ row }) => {
          const it = row.original.item;
          const editable = Boolean(onEdit && (it.id != null || it.orderCode));
          if (!editable) return <span className="text-[10px] text-[var(--fy-fg-m)]">—</span>;
          if (!canEdit) {
            return (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--fy-border)] px-2 py-0.5 text-[10px] text-[var(--fy-fg-m)]">
                <Lock size={10} /> ล็อก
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
              className="jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2.5 text-xs font-bold text-[var(--fy-fg)]"
            >
              <Pencil size={12} /> แก้
            </button>
          );
        },
      },
    ],
    [canEdit, onEdit],
  );

  return (
    <section
      className="fy-card jg-3d-banner p-3 sm:p-4"
      id="tx-history-section"
      data-smart-section={title}
    >
      {/* Top Bar: Compact Title + View Switcher + Collapse Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="jg-mini-icon-pod jg-3d-tile grid size-8.5 shrink-0 place-items-center rounded-xl border border-[#00E676]/40 bg-[#00E676]/14 text-[#00E676]">
            <ReceiptText size={16} />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="font-display text-sm font-extrabold tracking-tight text-[var(--fy-fg)] sm:text-base">
                {title}
              </h2>
              <span className="rounded-full border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2 py-0.5 font-mono text-[10px] font-extrabold tabular-nums text-[var(--fy-fg-m)]">
                {filtered.length}
              </span>
            </div>
            <p className="text-[10.5px] font-medium text-[var(--fy-fg-m)]">
              ลำดับบิล · ผู้ทำรายการ · แยกสีเงินสด/เงินโอน
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!collapsed && (
            <>
              <div
                className="inline-flex rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] p-0.5"
                role="tablist"
                aria-label="รูปแบบรายการบิล"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === "grouped"}
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setViewMode("grouped");
                  }}
                  id="tx-view-grouped"
                  className={`inline-flex min-h-7.5 items-center gap-1 rounded-lg px-2.5 text-[11px] font-extrabold transition ${
                    viewMode === "grouped"
                      ? "bg-[var(--jg-card-elevated)] text-[var(--jg-text-primary)]"
                      : "text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                  }`}
                >
                  จัดกลุ่มหัวข้อ
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === "timeline"}
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setViewMode("timeline");
                  }}
                  id="tx-view-timeline"
                  className={`inline-flex min-h-7.5 items-center gap-1 rounded-lg px-2.5 text-[11px] font-extrabold transition ${
                    viewMode === "timeline"
                      ? "bg-[var(--jg-card-elevated)] text-[var(--jg-text-primary)]"
                      : "text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                  }`}
                >
                  บิลการ์ด
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === "table"}
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setViewMode("table");
                  }}
                  id="tx-view-table"
                  className={`inline-flex min-h-7.5 items-center gap-1 rounded-lg px-2.5 text-[11px] font-extrabold transition ${
                    viewMode === "table"
                      ? "bg-[var(--jg-card-elevated)] text-[var(--jg-text-primary)]"
                      : "text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                  }`}
                >
                  ตารางรวม
                </button>
              </div>

              <button
                type="button"
                id="tx-density-toggle"
                aria-pressed={density === "compact"}
                title="สลับความหนาแน่นของบิลการ์ด"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setDensity((d) => (d === "compact" ? "comfy" : "compact"));
                }}
                className={`jg-press inline-flex min-h-8 items-center gap-1.5 rounded-xl border px-2 text-[11px] font-bold ${
                  density === "compact"
                    ? "border-[#00E5FF]/55 bg-[#0088FF]/15 text-[#00E5FF]"
                    : "border-[var(--fy-border)] bg-[var(--fy-surface-2)] text-[var(--fy-fg-m)]"
                }`}
              >
                <Rows3 size={13} className="shrink-0" />
                <span className="hidden sm:inline">{density === "compact" ? "กระชับ" : "ละเอียด"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setShowNotesOnAll((v) => !v);
                }}
                className={`jg-action-spring inline-flex min-h-8 items-center gap-1.5 rounded-xl border px-2 text-[11px] font-bold ${
                  showNotesOnAll
                    ? "border-[#FFC400]/55 bg-[#FFC400]/15 text-[#FFC400]"
                    : "border-[var(--fy-border)] bg-[var(--fy-surface-2)] text-[var(--fy-fg-m)]"
                }`}
                id="tx-toggle-banknotes"
                title="แสดงหรือซ่อนธนบัตรเงินสด"
              >
                <Banknote size={13} className="shrink-0" />
                <span className="hidden sm:inline">{showNotesOnAll ? "ซ่อนแบงก์" : "รูปแบงก์"}</span>
              </button>
            </>
          )}

          <button
            type="button"
            id="tx-toggle-collapse"
            aria-expanded={!collapsed}
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              setCollapsed((c) => !c);
            }}
            className="jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2.5 text-[11px] font-extrabold text-[var(--fy-fg-m)] hover:border-white/25 hover:text-[var(--fy-fg)]"
          >
            {collapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
            <span>{collapsed ? "กาง" : "ย่อ"}</span>
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {/* Compact Search + Distinct Color-Grouped Filter Chips */}
          <div className="mt-2.5 grid gap-2">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
                <BadgeIcon name="ui-search" size="xs" />
              </span>
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="ค้นหา รายการที่ #, รหัสบิล, ผู้ทำรายการ, ยอดเงิน..."
                aria-label="ค้นหารายการบิล"
                className="min-h-[38px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] pl-9 pr-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[#00E676] focus:outline-none sm:text-xs"
                id="tx-search"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {FILTERS.map((f) => {
                const on = filter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      unlockSfx();
                      playSfx("filter");
                      setFilter(f.id);
                    }}
                    id={`tx-filter-${f.id}`}
                    style={
                      on && f.color
                        ? {
                            borderColor: f.color,
                            color: f.color,
                            backgroundColor: `color-mix(in srgb, ${f.color} 14%, transparent)`,
                          }
                        : undefined
                    }
                    className={`jg-action-spring inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-extrabold ${
                      on
                        ? ""
                        : "border-[var(--fy-border)] bg-[var(--fy-surface-2)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                    }`}
                  >
                    {f.icon ? <BadgeIcon name={f.icon} size="xs" /> : <ReceiptText size={13} />}
                    <span>{f.label}</span>
                    <span
                      className={`rounded-full px-1.5 font-mono text-[10px] font-black tabular-nums ${
                        on ? "bg-black/20 text-current" : "bg-black/15 dark:bg-white/10"
                      }`}
                    >
                      {f.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode A: Sortable Data Table */}
          {viewMode === "table" ? (
            <div key={`table-${filter}`} className="jg-bill-view-panel mt-3">
              <JaguarDataTable
                id="tx-data-table"
                data={filtered}
                columns={tableColumns}
                getRowId={(r) => r.item.key}
                selectable
                emptyText={emptyText}
              />
            </div>
          ) : viewMode === "grouped" ? (
            <BillHistoryGroupedList
              key={`grouped-${filter}`}
              rows={filtered}
              canEdit={canEdit}
              emptyText={emptyText}
              onEditRow={(row) => {
                setViewMode("timeline");
                openEditor(row.item);
              }}
            />
          ) : groupedByDay.length === 0 ? (
            <div
              key={`timeline-empty-${filter}`}
              className="jg-bill-view-panel mt-3 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--fy-border)] bg-[var(--fy-surface-2)] py-8 text-center text-xs text-[var(--fy-fg-m)]"
            >
              <img
                src="/brand/mascot/3064.webp"
                alt="ยังไม่มีรายการบิล"
                className="h-16 w-16 object-contain opacity-90"
              />
              <span>{emptyText}</span>
            </div>
          ) : (
            /* Mode B: Compact Space-Action Hierarchical Bill Cards */
            <div key={`timeline-${filter}`} className="jg-bill-view-panel mt-3 grid gap-3">
              {groupedByDay.map((group) => (
                <div key={group.dayKey} className="grid gap-2.5">
                  {/* Day Summary Strip with Separated Cash vs Transfer Mini-Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-3 py-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-xs font-extrabold text-[var(--fy-fg)] sm:text-sm">
                        {group.dayLabel}
                      </span>
                      <span className="rounded-full border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 py-0.5 font-sans tabular-nums text-[10.5px] font-bold text-[var(--fy-fg-m)]">
                        {group.rows.length} รายการ
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 font-sans text-[11px] font-extrabold tabular-nums">
                      {group.cashSum > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-emerald-600 dark:text-[#00E676]">
                          <MoneyBagMiniIcon size={12} />
                          ฿{Math.round(group.cashSum).toLocaleString("th-TH")}
                        </span>
                      )}
                      {group.transferSum > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/12 px-2 py-0.5 text-sky-600 dark:text-[#38BDF8]">
                          <Landmark size={12} />
                          ฿{Math.round(group.transferSum).toLocaleString("th-TH")}
                        </span>
                      )}
                      {group.outSum > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/12 px-2 py-0.5 text-rose-600 dark:text-rose-300">
                          −฿{Math.round(group.outSum).toLocaleString("th-TH")}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Hierarchical Space-Action Bill Cards */}
                  <ul className="grid gap-2.5" id={`tx-day-${group.dayKey}`}>
                    {group.rows.map(({ item, bill, seqNo }) => {
                      const th = getPaymentTheme(bill.paymentGroup);
                      const isIncome = item.kind === "income";
                      const isEditing = editingKey === item.key;
                      const editable = Boolean(onEdit && (item.id != null || item.orderCode));

                      return (
                        <li
                          key={item.key}
                          data-group={th.group}
                          data-density={density}
                          className="jg-bill-row jg-bc p-2.5 pl-3.5"
                        >
                          <BillCrownWatermark />

                          {/* ── Row 1: gold "รายการที่ #" pill + English bill code + time ── */}
                          <div className="relative flex items-center justify-between gap-1.5">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="inline-flex shrink-0 items-center rounded-full border border-[#FFC400]/55 bg-[#FFC400]/14 px-2 py-px font-display text-[11px] font-bold tabular-nums text-[#FFC400]">
                                รายการที่ #{seqNo}
                              </span>
                              {bill.billCode && (
                                <span className="jg-code truncate text-[10.5px] font-bold text-[#a3b4ae]">
                                  {bill.billCode}
                                </span>
                              )}
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 font-sans text-[10.5px] font-semibold tabular-nums text-[#a3b4ae]">
                              <Clock size={10} />
                              {fmtClockShort(item.at)} น.
                            </span>
                          </div>

                          {/* ── Row 2: 3D crown/channel icon · customer · ผู้ทำรายการ | amount + method ── */}
                          <div className="relative mt-1.5 flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className="grid size-9 shrink-0 place-items-center rounded-xl border"
                                style={{
                                  borderColor: `color-mix(in srgb, var(--jg-bc-tone) 45%, transparent)`,
                                  background: `radial-gradient(circle at 30% 25%, color-mix(in srgb, var(--jg-bc-tone) 30%, transparent), rgb(5 8 22 / 0.6))`,
                                  color: "var(--jg-bc-tone)",
                                }}
                                aria-hidden="true"
                              >
                                {bill.memberName ? (
                                  <Crown size={17} className="text-[#FFC400] drop-shadow-[0_0_6px_rgba(255,196,0,0.6)]" />
                                ) : th.group === "cash" ? (
                                  <MoneyBagMiniIcon size={17} />
                                ) : th.group === "transfer" ? (
                                  <Landmark size={16} />
                                ) : (
                                  <Wallet size={16} />
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="flex min-w-0 items-center gap-1.5">
                                  <span className="truncate text-[13px] font-bold leading-tight text-[#f1f6f4]">
                                    {bill.memberName ?? (bill.billCode ? "ลูกค้าหน้าร้าน" : bill.shortHeaderTitle)}
                                  </span>
                                  {bill.vipTag && (
                                    <span className="inline-flex shrink-0 items-center rounded-full border border-[#FFC400]/55 bg-[#FFC400]/14 px-1.5 py-px text-[9.5px] font-black text-[#FFC400]">
                                      VIP {bill.vipTag}
                                    </span>
                                  )}
                                </p>
                                <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[10.5px] text-[#a3b4ae]">
                                  <UserCheck size={11} className="shrink-0 text-[#00E676]" />
                                  <span className="shrink-0">ผู้ทำรายการ</span>
                                  <b className="truncate font-bold text-[#f1f6f4]">{bill.actorName}</b>
                                </p>
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <span className="jg-num jg-bc-amount block text-[19px] font-extrabold leading-none tracking-tight">
                                {isIncome ? "+" : "−"}฿{Math.round(item.amount).toLocaleString("th-TH")}
                              </span>
                              <span
                                className="mt-1 inline-flex items-center rounded-full border px-1.5 py-px text-[10px] font-bold"
                                style={{
                                  borderColor: `color-mix(in srgb, var(--jg-bc-tone) 50%, transparent)`,
                                  backgroundColor: `color-mix(in srgb, var(--jg-bc-tone) 14%, transparent)`,
                                  color: "var(--jg-bc-tone)",
                                }}
                              >
                                {bill.paymentLabel}
                              </span>
                            </div>
                          </div>

                          {/* Secondary badges (hidden in compact density) */}
                          {(bill.paymentSubLabel ||
                            bill.priceOverrideNote ||
                            !item.counted ||
                            (item.kind === "expense" && (item.pocket === "advance" || item.pocket2 === "advance"))) && (
                            <div className="jg-bc-detail relative mt-1.5 flex flex-wrap items-center gap-1">
                              {item.kind === "expense" &&
                                (item.pocket === "advance" || item.pocket2 === "advance") && (
                                  <span
                                    className={`rounded-full border px-2 py-px text-[10px] font-extrabold ${advancePayerStyle(item.advancedBy).badgeCls}`}
                                  >
                                    สำรอง {item.advancedBy || ""} {item.advanceCleared ? "· คืนแล้ว" : "· รอคืน"}
                                  </span>
                                )}
                              {!item.counted && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-px text-[10px] font-bold text-[#A6FF00]">
                                  <CheckCircle2 size={10} /> ผูกบิล
                                </span>
                              )}
                              {bill.priceOverrideNote && (
                                <span className="rounded-full border border-[#FFC400]/40 bg-[#FFC400]/10 px-2 py-px font-sans text-[10px] font-bold tabular-nums text-[#FFC400]">
                                  {bill.priceOverrideNote}
                                </span>
                              )}
                              {bill.paymentSubLabel && (
                                <span className="min-w-0 truncate text-[10.5px] text-[#a3b4ae]">{bill.paymentSubLabel}</span>
                              )}
                            </div>
                          )}

                          {/* ── Ticket perforation + item lines with 28px icons ── */}
                          {bill.lines.length > 0 ? (
                            <>
                              <div className="jg-bc-perf -ml-3.5 -mr-2.5 my-1" aria-hidden="true" />
                              <ul className="relative grid gap-1" aria-label={`รายการสินค้า (${bill.lines.length})`}>
                                {bill.lines.map((ln, idx) => (
                                  <li
                                    key={`${ln.shortName}-${idx}`}
                                    className="flex items-center justify-between gap-2 text-xs"
                                  >
                                    <div className="flex min-w-0 items-center gap-2">
                                      <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-white/12 bg-white/5">
                                        <img
                                          src={ln.iconSrc}
                                          alt=""
                                          width={22}
                                          height={22}
                                          loading="lazy"
                                          decoding="async"
                                          className="jg-mini-icon-img size-5.5 shrink-0 object-contain"
                                        />
                                      </span>
                                      <span className="truncate font-semibold text-[#f1f6f4]">{ln.shortName}</span>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1.5 font-sans tabular-nums">
                                      {typeof ln.price === "number" && ln.price > 0 && (
                                        <span className="text-[11px] font-semibold text-[#a3b4ae]">
                                          ฿{(ln.price * ln.qty).toLocaleString("th-TH")}
                                        </span>
                                      )}
                                      <span className="jg-num inline-flex min-w-7 items-center justify-center rounded-md border border-white/12 bg-white/5 px-1.5 py-px text-[11px] font-bold text-[#f1f6f4]">
                                        ×{ln.qty}
                                      </span>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            </>
                          ) : (
                            !bill.billCode &&
                            bill.cleanRemark && (
                              <p className="jg-bc-detail relative mt-1.5 truncate text-[11px] text-[#a3b4ae]">
                                {bill.cleanRemark}
                              </p>
                            )
                          )}

                          {/* ── Bottom row: remark · banknotes · hidden actions (smooth reveal) ── */}
                          {(bill.cleanRemark && (bill.lines.length > 0 || bill.billCode)) ||
                          (showNotesOnAll && th.group === "cash" && item.amount >= 1) ||
                          (editable && canEdit) ? (
                            <div className="relative mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
                              <div className="min-w-0 flex-1">
                                {bill.cleanRemark && (bill.lines.length > 0 || bill.billCode) && (
                                  <span className="jg-bc-detail inline-flex max-w-full items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2 py-px text-[10.5px] font-semibold text-amber-200">
                                    <FileText size={10} className="shrink-0" />
                                    <span className="truncate">{bill.cleanRemark}</span>
                                  </span>
                                )}
                                {showNotesOnAll && th.group === "cash" && item.amount >= 1 && (
                                  <ThaiCashBreakdownStrip
                                    amount={item.amount}
                                    maxChips={5}
                                    size="xs"
                                    className="mt-1"
                                  />
                                )}
                              </div>

                              {editable && canEdit && (
                                <div className="flex shrink-0 items-center gap-1.5">
                                  {(actionsKey === item.key || isEditing) && (
                                    <div className="jg-bc-reveal flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          unlockSfx();
                                          playSfx("tap");
                                          if (isEditing) setEditingKey(null);
                                          else openEditor(item);
                                        }}
                                        id={`tx-edit-${item.key}`}
                                        aria-label={`แก้ไข รายการที่ #${seqNo}`}
                                        className="jg-press inline-flex min-h-8 items-center gap-1 rounded-xl border border-[#FFC400]/40 bg-[#FFC400]/10 px-2.5 py-0.5 text-[11px] font-extrabold text-[#FFC400]"
                                      >
                                        <Pencil size={11} />
                                        <span>{isEditing ? "ปิด" : "แก้ไข"}</span>
                                      </button>
                                      {item.id != null && onDelete && (
                                        <button
                                          type="button"
                                          aria-label="ลบรายการธุรกรรม"
                                          title="ลบรายการธุรกรรม"
                                          onClick={() => {
                                            unlockSfx();
                                            playSfx("tap");
                                            onDelete(item.id as number);
                                          }}
                                          className="jg-press inline-flex size-8 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/12 text-rose-400"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      )}
                                    </div>
                                  )}
                                  <button
                                    type="button"
                                    id={`tx-actions-${item.key}`}
                                    aria-expanded={actionsKey === item.key || isEditing}
                                    aria-label={`จัดการ รายการที่ #${seqNo}`}
                                    onClick={() => {
                                      unlockSfx();
                                      playSfx("tap");
                                      setActionsKey((k) => (k === item.key ? null : item.key));
                                    }}
                                    className="jg-press inline-flex size-8 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-[#a3b4ae]"
                                  >
                                    <MoreHorizontal size={15} />
                                  </button>
                                </div>
                              )}
                            </div>
                          ) : null}

                          {/* Inline Edit Drawer */}
                          {isEditing && canEdit && (
                            <form
                              onSubmit={(e) => void submitEdit(e, item)}
                              className="mt-2.5 grid gap-2 rounded-2xl border border-[#FFC400]/40 bg-[var(--fy-surface-2)] p-3"
                              id={`tx-edit-form-${item.key}`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-extrabold text-[var(--fy-fg)]">
                                  <Pencil size={13} className="text-[#FFC400]" />
                                  <span className="truncate">
                                    แก้ไข รายการที่ #{seqNo} {bill.billCode ? `(${bill.billCode})` : ""}
                                  </span>
                                </span>
                              </div>

                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                  จำนวนเงินจริง (฿)
                                  <input
                                    type="number"
                                    min={0}
                                    value={editAmt}
                                    onChange={(e) => setEditAmt(e.target.value)}
                                    required
                                    className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-black text-[var(--fy-fg)] sm:text-sm"
                                  />
                                </label>

                                {item.src === "order" ? (
                                  <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                    ช่องทางชำระเงิน
                                    <input
                                      type="text"
                                      value={editArea}
                                      onChange={(e) => setEditArea(e.target.value)}
                                      placeholder="เช่น เคาน์เตอร์ · เงินสด หรือ เคาน์เตอร์ · โอน/QR"
                                      className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base text-[var(--fy-fg)] sm:text-xs"
                                    />
                                  </label>
                                ) : (
                                  <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                    หมวดหมู่
                                    <select
                                      value={EXPENSE_CATS.includes(editCat) ? editCat : "__custom"}
                                      onChange={(e) => {
                                        if (e.target.value !== "__custom") setEditCat(e.target.value);
                                      }}
                                      className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base font-bold text-[var(--fy-fg)] sm:text-xs"
                                    >
                                      {EXPENSE_CATS.map((c) => (
                                        <option key={c} value={c}>
                                          {c}
                                        </option>
                                      ))}
                                      {!EXPENSE_CATS.includes(editCat) && (
                                        <option value="__custom">{editCat || "กำหนดเอง"}</option>
                                      )}
                                    </select>
                                  </label>
                                )}
                              </div>

                              {/* Pocket + Advance Payer (นอต / หนอน) Editor for Expenses */}
                              {item.kind === "expense" && item.id != null && (
                                <div className="grid gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-2.5">
                                  <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">กระเป๋าเงินที่ตัดจ่าย</span>
                                  <div className="grid grid-cols-3 gap-1.5">
                                    {EXPENSE_POCKETS.map((p) => (
                                      <button
                                        key={p.key}
                                        type="button"
                                        onClick={() => setEditPocket(p.key)}
                                        className={`min-h-[36px] rounded-lg border px-2 text-[11px] font-extrabold transition ${
                                          editPocket === p.key
                                            ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                                            : "border-[var(--fy-border)] bg-[var(--fy-surface-2)] text-[var(--fy-fg)]"
                                        }`}
                                      >
                                        {p.short}
                                      </button>
                                    ))}
                                  </div>

                                  {editPocket === "advance" && (
                                    <div className="grid gap-2 border-t border-[var(--fy-border)] pt-2">
                                      <span className="text-[11px] font-bold text-sky-400">
                                        ผู้สำรองจ่าย
                                      </span>
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {ADVANCE_PAYERS.map((payer) => (
                                          <button
                                            key={payer}
                                            type="button"
                                            onClick={() => setEditAdvancedBy(payer)}
                                            className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-extrabold transition ${
                                              editAdvancedBy === payer
                                                ? payer === "นอต"
                                                  ? "border-[#38BDF8] bg-[#38BDF8] text-[#050816]"
                                                  : "border-[#C084FC] bg-[#C084FC] text-[#050816]"
                                                : "border-[var(--fy-border)] bg-[var(--fy-surface-2)] text-[var(--fy-fg)]"
                                            }`}
                                          >
                                            สำรองโดย {payer}
                                          </button>
                                        ))}
                                        <input
                                          type="text"
                                          value={editAdvancedBy}
                                          onChange={(e) => setEditAdvancedBy(e.target.value)}
                                          placeholder="หรือระบุชื่ออื่น..."
                                          maxLength={40}
                                          className="min-h-[36px] min-w-[120px] flex-1 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2.5 text-base font-bold text-[var(--fy-fg)] sm:text-xs"
                                        />
                                      </div>
                                      <label className="inline-flex items-center gap-2 text-xs font-bold text-[var(--fy-fg-m)]">
                                        <input
                                          type="checkbox"
                                          checked={editAdvanceCleared}
                                          onChange={(e) => setEditAdvanceCleared(e.target.checked)}
                                          className="size-4 accent-[#A6FF00]"
                                        />
                                        ทำเครื่องหมายว่าเคลียร์คืนเงินแล้ว
                                      </label>
                                    </div>
                                  )}
                                </div>
                              )}

                              <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                หมายเหตุ
                                <input
                                  type="text"
                                  value={editNote}
                                  onChange={(e) => setEditNote(e.target.value)}
                                  maxLength={120}
                                  placeholder="ระบุเหตุผลที่แก้ไข..."
                                  className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base text-[var(--fy-fg)] sm:text-xs"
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
                                  className="fy-ghost-btn !min-h-[38px] !px-3.5 !text-xs"
                                >
                                  ยกเลิก
                                </button>
                                <button
                                  type="submit"
                                  disabled={saving}
                                  className="fy-pill-btn !min-h-[38px] !px-3.5 !text-xs"
                                >
                                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                  บันทึก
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
        </>
      )}
    </section>
  );
}
