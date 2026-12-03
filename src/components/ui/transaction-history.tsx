import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Bike,
  CheckCircle2,
  Clock,
  QrCode,
  ReceiptText,
  ScanLine,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import type { FeedItem } from "@/lib/ledger-api";
import { ThaiCashBreakdownStrip } from "@/components/ui/thai-cash";

export type TxFilter = "all" | "income" | "expense" | "cash" | "qr" | "slip";

function detectChannel(item: FeedItem): {
  kind: "cash" | "qr" | "slip" | "delivery" | "expense" | "telegram";
  label: string;
  badgeCls: string;
} {
  const s = `${item.label} ${item.sub}`.toLowerCase();
  if (item.kind === "expense") {
    return {
      kind: "expense",
      label: "รายจ่ายร้าน",
      badgeCls: "border-rose-400/40 bg-rose-500/15 text-rose-200",
    };
  }
  if (item.src === "slip") {
    return {
      kind: "slip",
      label: "สลิป OCR",
      badgeCls: "border-sky-400/40 bg-sky-500/15 text-sky-200",
    };
  }
  if (item.src === "telegram") {
    return {
      kind: "telegram",
      label: "Telegram Bot",
      badgeCls: "border-indigo-400/40 bg-indigo-500/15 text-indigo-200",
    };
  }
  if (s.includes("เงินสด")) {
    return {
      kind: "cash",
      label: "เงินสดหน้าร้าน",
      badgeCls: "border-emerald-400/45 bg-emerald-500/15 text-emerald-200",
    };
  }
  if (s.includes("qr") || s.includes("โอน")) {
    return {
      kind: "qr",
      label: "โอน / QR",
      badgeCls: "border-cyan-400/45 bg-cyan-500/15 text-cyan-200",
    };
  }
  return {
    kind: "delivery",
    label: "ออเดอร์เดลิเวอรี่",
    badgeCls: "border-amber-400/45 bg-amber-500/15 text-amber-200",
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
 * Rich, itemized Transaction History Timeline with:
 *  - Filter chips (ทั้งหมด / รายรับ / รายจ่าย / เงินสด / โอน-QR / สลิป OCR) + instant search
 *  - Day-grouped headers with daily net summary (+รับ / −จ่าย)
 *  - Channel icon + Thai Banknote denomination visual breakdown on every transaction
 *  - Expandable / detailed metadata (order code, audit discount note, slip bank, exact Bangkok timestamp)
 */
export function TransactionHistoryList({
  items,
  onDelete,
  title = "ประวัติธุรกรรมละเอียด (Transaction History)",
  emptyText = "ยังไม่มีรายการธุรกรรมในช่วงเวลานี้",
}: {
  items: FeedItem[];
  onDelete?: (id: number) => void;
  title?: string;
  emptyText?: string;
}) {
  const [filter, setFilter] = useState<TxFilter>("all");
  const [q, setQ] = useState("");
  const [showNotesOnAll, setShowNotesOnAll] = useState(true);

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

  const FILTERS: { id: TxFilter; label: string; count: number }[] = [
    { id: "all", label: "ทั้งหมด", count: counts.all },
    { id: "income", label: "รายรับ", count: counts.income },
    { id: "expense", label: "รายจ่าย", count: counts.expense },
    { id: "cash", label: "เงินสด", count: counts.cash },
    { id: "qr", label: "โอน/QR", count: counts.qr },
    { id: "slip", label: "สลิป OCR", count: counts.slip },
  ];

  return (
    <section
      className="rounded-3xl border border-emerald-400/25 bg-gradient-to-b from-[#0d1912] to-[#08100b] p-4 shadow-[0_14px_32px_rgb(0_0_0/0.55)]"
      id="tx-history-section"
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 font-display text-base font-extrabold text-white">
            <ReceiptText size={17} className="text-amber-300" />
            {title}
          </h3>
          <p className="text-[11px] text-[var(--fy-fg-m,#96a39b)]">
            แยกสีตามช่องทางชำระเงิน · แสดงธนบัตรไทยตามยอดจริงทุกบิล
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNotesOnAll((v) => !v)}
          className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
            showNotesOnAll
              ? "border-amber-400/50 bg-amber-400/15 text-amber-200"
              : "border-white/15 bg-white/5 text-[var(--fy-fg-m,#96a39b)]"
          }`}
          id="tx-toggle-banknotes"
        >
          💵 {showNotesOnAll ? "ซ่อนรูปแบงค์" : "แสดงรูปแบงค์"}
        </button>
      </div>

      {/* Search + Filter Chips */}
      <div className="mt-3 grid gap-2">
        <div className="relative">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m,#96a39b)]"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ค้นหารหัสออเดอร์ SPK-XXXX, ยอดเงิน, หมายเหตุ..."
            className="min-h-10 w-full rounded-xl border border-white/10 bg-black/40 pl-9 pr-3 text-xs text-white placeholder:text-white/40 focus:border-emerald-400/60 focus:outline-none"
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
                onClick={() => setFilter(f.id)}
                id={`tx-filter-${f.id}`}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition ${
                  on
                    ? "border-emerald-400/70 bg-emerald-500/25 text-emerald-100 shadow-sm"
                    : "border-white/10 bg-white/5 text-white/70 hover:text-white"
                }`}
              >
                <span>{f.label}</span>
                <span className="rounded-full bg-black/45 px-1.5 py-0.2 font-mono text-[10px] text-amber-300">
                  {f.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grouped Timeline */}
      {groupedByDay.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-white/10 py-10 text-center text-xs text-white/50">
          {emptyText}
        </div>
      ) : (
        <div className="mt-4 grid gap-4">
          {groupedByDay.map((group) => (
            <div key={group.dayKey} className="grid gap-2">
              {/* Sticky Day Summary Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-1.5 text-xs">
                <span className="font-display font-bold text-amber-200">{group.dayLabel}</span>
                <div className="flex items-center gap-3 font-mono text-[11px] font-bold">
                  <span className="text-emerald-300">+฿{Math.round(group.inSum).toLocaleString("th-TH")}</span>
                  {group.outSum > 0 && (
                    <span className="text-rose-300">−฿{Math.round(group.outSum).toLocaleString("th-TH")}</span>
                  )}
                  <span className="text-white/60">{group.rows.length} รายการ</span>
                </div>
              </div>

              {/* Transaction Cards */}
              <ul className="grid gap-2" id={`tx-day-${group.dayKey}`}>
                {group.rows.map((item) => {
                  const ch = detectChannel(item);
                  const isIncome = item.kind === "income";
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
                      className={`relative overflow-hidden rounded-2xl border p-3 transition ${
                        isIncome
                          ? "border-emerald-400/20 bg-[#102017]/90 hover:border-emerald-400/45"
                          : "border-rose-400/25 bg-[#221215]/85 hover:border-rose-400/50"
                      }`}
                    >
                      {/* Left color indicator stripe */}
                      <span
                        aria-hidden="true"
                        className={`absolute inset-y-0 left-0 w-1 ${
                          ch.kind === "cash"
                            ? "bg-emerald-400"
                            : ch.kind === "qr" || ch.kind === "slip"
                              ? "bg-cyan-400"
                              : ch.kind === "expense"
                                ? "bg-rose-400"
                                : "bg-amber-400"
                        }`}
                      />

                      <div className="flex items-start justify-between gap-2.5 pl-1.5">
                        {/* Channel Icon + Details */}
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          <div
                            className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border ${ch.badgeCls}`}
                          >
                            <ChannelIcon size={17} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate font-display text-sm font-extrabold text-white">
                                {item.label}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${ch.badgeCls}`}
                              >
                                {ch.label}
                              </span>
                              {!item.counted && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                                  <CheckCircle2 size={10} /> ผูกกับออเดอร์แล้ว
                                </span>
                              )}
                            </div>

                            {/* Sub details (items / discount audit / note) */}
                            <p className="mt-0.5 break-words text-xs text-white/75">{item.sub}</p>

                            {/* Timestamp */}
                            <p className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] text-white/50">
                              <Clock size={10} /> {fmtClock(item.at)} น.
                            </p>

                            {/* Thai Banknote Visual Breakdown */}
                            {showNotesOnAll && item.amount >= 1 && (
                              <ThaiCashBreakdownStrip amount={item.amount} maxChips={5} size="xs" className="mt-2" />
                            )}
                          </div>
                        </div>

                        {/* Right Amount + Optional Delete */}
                        <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
                          <span
                            className={`inline-flex items-center gap-0.5 font-mono text-base font-black sm:text-lg ${
                              isIncome ? "text-emerald-300" : "text-rose-300"
                            }`}
                          >
                            {isIncome ? <ArrowDownLeft size={14} /> : <ArrowUpRight size={14} />}
                            {isIncome ? "+" : "−"}฿{Math.round(item.amount).toLocaleString("th-TH")}
                          </span>

                          {item.id != null && onDelete && (
                            <button
                              type="button"
                              aria-label="ลบรายการธุรกรรม"
                              onClick={() => onDelete(item.id as number)}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-[10px] font-semibold text-white/60 transition hover:border-rose-400/50 hover:text-rose-300"
                            >
                              <Trash2 size={11} /> ลบ
                            </button>
                          )}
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
  );
}
