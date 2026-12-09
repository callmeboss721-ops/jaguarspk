import { ArrowLeftRight, CheckCircle2, AlertTriangle } from "lucide-react";
import {
  EXPENSE_POCKETS,
  availableInPocket,
  computePocketSplit,
  pocketMeta,
  type ExpensePocket,
  type PocketBalances,
} from "@/lib/batch-constants";

const baht = (n: number) => `฿${Math.round(n).toLocaleString("th-TH")}`;

export const EMPTY_POCKETS: PocketBalances = {
  counterCash: { available: 0, todayCashIn: 0, openingFloat: 0, todaySpent: 0 },
  workingCapital: { available: 0, totalFunded: 0, totalSpent: 0 },
  advance: { pendingReimburse: 0, todayAdvance: 0, clearedTotal: 0 },
};

export function ExpensePocketPicker({
  amount,
  balances,
  pocket1,
  pocket2,
  customP1,
  onChange,
  compact = false,
}: {
  amount: number;
  balances: PocketBalances;
  pocket1: ExpensePocket;
  pocket2: ExpensePocket | null;
  customP1: string;
  onChange: (next: { pocket1: ExpensePocket; pocket2: ExpensePocket | null; customP1: string }) => void;
  compact?: boolean;
}) {
  const p1Parsed = customP1.trim() !== "" ? Number(customP1) : null;
  const split = computePocketSplit(amount, pocket1, pocket2, balances, p1Parsed);
  const avail1 = availableInPocket(pocket1, balances);
  const isSplitOn = pocket2 !== null;

  const suggestSplit = () => {
    const fallback2: ExpensePocket =
      pocket1 === "counter_cash"
        ? balances.workingCapital.available >= Math.max(0, amount - avail1)
          ? "working_capital"
          : "advance"
        : pocket1 === "working_capital"
          ? balances.counterCash.available >= Math.max(0, amount - avail1)
            ? "counter_cash"
            : "advance"
          : "counter_cash";
    const capP1 = Number.isFinite(avail1) ? Math.min(amount || 0, avail1) : Math.round((amount || 0) / 2);
    onChange({
      pocket1,
      pocket2: fallback2,
      customP1: capP1 > 0 ? String(capP1) : "",
    });
  };

  return (
    <div className={`grid gap-2.5 rounded-2xl border border-[var(--fy-border)] bg-[#060B08] ${compact ? "p-3" : "p-3.5"}`} id="expense-pocket-picker">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-[11px] font-extrabold text-white">
          2. เลือกส่วนเงินที่จ่าย (สัมพันธ์ตามยอดที่มีจริง)
        </span>
        <button
          type="button"
          id="toggle-dual-pocket"
          onClick={() => {
            if (isSplitOn) {
              onChange({ pocket1, pocket2: null, customP1: "" });
            } else {
              suggestSplit();
            }
          }}
          className={`inline-flex min-h-[30px] items-center gap-1 rounded-xl border px-2.5 py-0.5 text-[11px] font-extrabold transition ${
            isSplitOn
              ? "border-[#FFC400] bg-[#FFC400] text-[#050816]"
              : "border-[#FFC400]/35 bg-[#111D16] text-[#FFC400] hover:border-[#FFC400]/65"
          }`}
        >
          <ArrowLeftRight size={11} /> {isSplitOn ? "กำลังจ่ายผสม 2 ส่วน" : "จ่ายผสม 2 ส่วน"}
        </button>
      </div>

      {/* Pocket 1 Segmented Pills */}
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        {EXPENSE_POCKETS.map((p) => {
          const on = pocket1 === p.key;
          const avail = availableInPocket(p.key, balances);
          const availTxt = p.key === "advance" ? `ค้าง ${baht(balances.advance.pendingReimburse)}` : `มี ${baht(avail)}`;
          return (
            <button
              key={p.key}
              type="button"
              id={`pocket1-${p.key}`}
              onClick={() => {
                const nextP2 = pocket2 === p.key ? (p.key === "counter_cash" ? "working_capital" : "counter_cash") : pocket2;
                onChange({ pocket1: p.key, pocket2: nextP2, customP1: "" });
              }}
              className={`flex min-h-[40px] items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-left text-xs font-extrabold transition ${
                on
                  ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                  : "border-[var(--fy-border)] bg-[#111D16] text-white hover:border-[#00A651]/60"
              }`}
            >
              <span className="truncate">{p.short}</span>
              <span className={`shrink-0 font-mono text-[10px] tabular-nums ${on ? "font-black text-[#050816]" : "text-[#94A3B8]"}`}>
                {availTxt}
              </span>
            </button>
          );
        })}
      </div>

      {/* Dual-Pocket Split Controls */}
      {isSplitOn && (
        <div className="grid gap-2.5 rounded-xl border border-[#FFC400]/35 bg-[#0C1510] p-3 text-xs">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="grid gap-1 text-[11px] font-bold text-[#94A3B8]">
              <span>
                ส่วนที่ 1: {pocketMeta(pocket1).label} (สูงสุด {Number.isFinite(avail1) ? baht(split.maxPocket1) : baht(amount)})
              </span>
              <input
                type="number"
                min={0}
                max={split.maxPocket1}
                id="pocket1-split-amount"
                value={customP1 !== "" ? customP1 : String(split.pocket1Amount)}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === "") {
                    onChange({ pocket1, pocket2, customP1: "" });
                    return;
                  }
                  const n = Math.max(0, Math.min(split.maxPocket1, Number(raw) || 0));
                  onChange({ pocket1, pocket2, customP1: String(n) });
                }}
                className="min-h-10 rounded-lg border border-[var(--fy-border)] bg-[#060B08] px-2.5 font-mono text-base font-extrabold text-[#FFC400] focus:border-[#A6FF00] focus:outline-none sm:text-xs"
              />
            </label>

            <div className="grid gap-1 text-[11px] font-bold text-[#94A3B8]">
              <span>ส่วนที่ 2 (ยอดส่วนต่างอัตโนมัติ): <b className="font-mono text-[#FFC400]">{baht(split.pocket2Amount)}</b></span>
              <div className="flex flex-wrap gap-1.5">
                {EXPENSE_POCKETS.filter((p) => p.key !== pocket1).map((p) => {
                  const on = pocket2 === p.key;
                  const av = availableInPocket(p.key, balances);
                  return (
                    <button
                      key={p.key}
                      type="button"
                      id={`pocket2-${p.key}`}
                      onClick={() => onChange({ pocket1, pocket2: p.key, customP1 })}
                      className={`flex-1 rounded-lg border px-2.5 py-2 text-[11px] font-extrabold transition ${
                        on
                          ? "border-[#FFC400] bg-[#FFC400] text-[#050816]"
                          : "border-[var(--fy-border)] bg-[#111D16] text-white"
                      }`}
                    >
                      {p.short} {Number.isFinite(av) ? `(${baht(av)})` : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Correlated Balance Math Readout */}
      {amount > 0 && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${
            split.isValid
              ? "bg-emerald-500/12 text-emerald-800 dark:text-emerald-200"
              : "bg-rose-500/15 text-rose-700 dark:text-rose-200"
          }`}
        >
          <span className="inline-flex items-center gap-1">
            {split.isValid ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
            {split.isValid ? (
              split.pocket2 ? (
                <>
                  สัมพันธ์ยอดจ่าย {baht(amount)}: {pocketMeta(split.pocket1).short} {baht(split.pocket1Amount)} (เหลือ {pocketMeta(split.pocket1).key === "advance" ? `ค้าง ${baht(split.avail1After)}` : baht(split.avail1After)}) + {pocketMeta(split.pocket2).short} {baht(split.pocket2Amount)} (เหลือ {pocketMeta(split.pocket2).key === "advance" ? `ค้าง ${baht(split.avail2After)}` : baht(split.avail2After)})
                </>
              ) : (
                <>
                  หัก {pocketMeta(split.pocket1).label} {baht(split.pocket1Amount)} · คงเหลือหลังจ่าย {split.pocket1 === "advance" ? `ค้างคืน ${baht(split.avail1After)}` : baht(split.avail1After)}
                </>
              )
            ) : (
              <>
                ยอด{pocketMeta(split.pocket2 ?? split.pocket1).label}ไม่พอจ่าย (ขาดอีก {baht(split.shortfall)})
              </>
            )}
          </span>
          {!split.isValid && (
            <button
              type="button"
              onClick={suggestSplit}
              className="rounded-lg bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white hover:bg-rose-700"
            >
              แบ่งจ่ายผสม 2 ส่วนให้พอดี
            </button>
          )}
        </div>
      )}
    </div>
  );
}
