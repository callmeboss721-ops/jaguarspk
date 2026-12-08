import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  CopyCheck,
  Flame,
  Loader2,
  PackageCheck,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  FLAVOR_META,
  computePocketSplit,
  type BoilBatchItem,
  type ExpensePocket,
  type FlavorKey,
  type PocketBalances,
} from "@/lib/batch-constants";
import {
  staffBatchOverview,
  staffDeleteBoilBatch,
  staffRecordBoilBatch,
} from "@/lib/batch-api";
import { EMPTY_POCKETS, ExpensePocketPicker } from "@/components/expense-pocket-picker";
import { playSfx } from "@/lib/sfx";

type Toast = { msg: string; error?: boolean } | null;
const baht = (n: number) => `฿${Math.round(n).toLocaleString("th-TH")}`;

function fmtTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("th-TH", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
  } catch {
    return iso.slice(5, 16);
  }
}

export function BatchBoilCard({
  token,
  staffName,
  canEdit = true,
  balances,
  preloadedBatches,
  skipInitialFetch = false,
  onSaved,
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  canEdit?: boolean;
  balances?: PocketBalances;
  preloadedBatches?: BoilBatchItem[];
  skipInitialFetch?: boolean;
  onSaved?: () => void;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const [flavor, setFlavor] = useState<FlavorKey>("red");
  const [palmQty, setPalmQty] = useState(4);
  const [dingQty, setDingQty] = useState(1);
  const [syrupQty, setSyrupQty] = useState(1);
  const [syrupUnitCost, setSyrupUnitCost] = useState(60);
  const [iceSackQty, setIceSackQty] = useState(2);
  const [leafOtherCost, setLeafOtherCost] = useState(0);
  const [bottlesYield, setBottlesYield] = useState(30);
  const [boilMinutes, setBoilMinutes] = useState(45);
  const [addToStock, setAddToStock] = useState(true);
  const [logExpense, setLogExpense] = useState(false);
  const [pocket1, setPocket1] = useState<ExpensePocket>("counter_cash");
  const [pocket2, setPocket2] = useState<ExpensePocket | null>(null);
  const [customP1, setCustomP1] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [batches, setBatches] = useState<BoilBatchItem[]>(() => preloadedBatches ?? []);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (preloadedBatches !== undefined) {
      setBatches(preloadedBatches);
    }
  }, [preloadedBatches]);

  // Built-in live stopwatch for tracking boil minutes while cooking
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const ov = await staffBatchOverview({ data: { token } });
      setBatches(ov.batches);
    } catch {
      /* ignore silent background load errors */
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (skipInitialFetch) return;
    void load();
  }, [load, skipInitialFetch]);

  const calc = useMemo(() => {
    const palmCost = palmQty * 25;
    const dingCost = dingQty * 85;
    const syrupCost = syrupQty * syrupUnitCost;
    const iceCost = iceSackQty * 50;
    const totalCost = Math.round((palmCost + dingCost + syrupCost + iceCost + leafOtherCost) * 100) / 100;
    const y = Math.max(1, bottlesYield);
    const costPerBottle = Math.round((totalCost / y) * 100) / 100;
    const retailPrice = FLAVOR_META[flavor].price;
    const profitPerBottle = Math.round((retailPrice - costPerBottle) * 100) / 100;
    const totalRevenuePot = y * retailPrice;
    const totalProfitPot = Math.round((totalRevenuePot - totalCost) * 100) / 100;
    const breakEvenBottles = Math.min(y, Math.max(1, Math.ceil(totalCost / Math.max(1, retailPrice))));
    const freeProfitBottles = Math.max(0, y - breakEvenBottles);
    const bottlesPerHour = Math.round((y / Math.max(1, boilMinutes)) * 60);
    const grade =
      costPerBottle <= 13
        ? { label: "ทุนประหยัดเยี่ยม", cls: "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-200" }
        : costPerBottle <= 20
          ? { label: "ทุนมาตรฐาน", cls: "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-200" }
          : { label: "ทุนสูง ระวังกำไรบาง", cls: "border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-200" };
    return {
      palmCost,
      dingCost,
      syrupCost,
      iceCost,
      totalCost,
      costPerBottle,
      profitPerBottle,
      totalRevenuePot,
      totalProfitPot,
      breakEvenBottles,
      freeProfitBottles,
      bottlesPerHour,
      grade,
    };
  }, [palmQty, dingQty, syrupQty, syrupUnitCost, iceSackQty, leafOtherCost, bottlesYield, boilMinutes, flavor]);

  const effectiveBalances = balances ?? EMPTY_POCKETS;
  const pocketSplit = useMemo(
    () =>
      computePocketSplit(
        calc.totalCost,
        pocket1,
        pocket2,
        effectiveBalances,
        customP1.trim() !== "" ? Number(customP1) : null,
      ),
    [calc.totalCost, pocket1, pocket2, effectiveBalances, customP1],
  );

  const cloneLastBatch = () => {
    const prev = batches.find((b) => b.flavor === flavor) ?? batches[0];
    if (!prev) return;
    setFlavor(prev.flavor);
    setPalmQty(prev.palmSugarQty);
    setDingQty(prev.dingfongQty);
    setSyrupQty(prev.syrupQty);
    setSyrupUnitCost(prev.syrupUnitCost);
    setIceSackQty(prev.iceSackQty);
    setLeafOtherCost(prev.leafOtherCost);
    setBottlesYield(prev.bottlesYield);
    setBoilMinutes(prev.boilMinutes);
    playSfx("tap");
    setToast({ msg: `ดึงสูตรจากหม้อ ${prev.batchCode} มาตั้งค่าให้แล้ว` });
  };

  const handleSave = async () => {
    if (busy) return;
    if (logExpense && calc.totalCost > 0 && !pocketSplit.isValid) {
      setToast({ msg: "ยอดเงินในกระเป๋าที่เลือกไม่พอจ่าย กรุณาเลือกจ่ายผสม 2 ส่วน หรือใช้ สำรองจ่าย", error: true });
      return;
    }
    setBusy(true);
    try {
      const res = await staffRecordBoilBatch({
        data: {
          token,
          flavor,
          palmSugarQty: palmQty,
          dingfongQty: dingQty,
          syrupFlavor: flavor,
          syrupQty,
          syrupUnitCost,
          iceSackQty,
          leafOtherCost,
          bottlesYield,
          boilMinutes,
          addToStock,
          logExpense,
          pocket: logExpense ? pocketSplit.pocket1 : undefined,
          pocketAmount: logExpense ? pocketSplit.pocket1Amount : undefined,
          pocket2: logExpense ? pocketSplit.pocket2 : undefined,
          pocket2Amount: logExpense ? pocketSplit.pocket2Amount : undefined,
          note: note.trim() || undefined,
          staffLabel: staffName || undefined,
        },
      });
      playSfx("cashier");
      setToast({
        msg: `บันทึกหม้อ ${res.batchCode} (${FLAVOR_META[res.flavor].label} ${res.bottlesYield} ขวด · ต้นทุน ฿${res.costPerBottle}/ขวด · ต้ม ${res.boilMinutes} นาที)${addToStock ? " + เติมสต๊อกแล้ว" : ""}`,
      });
      setNote("");
      await load();
      onSaved?.();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  const applyTimerMinutes = () => {
    const mins = Math.max(1, Math.round(elapsedSec / 60));
    setBoilMinutes(mins);
    setTimerRunning(false);
    setToast({ msg: `นำเวลาต้มจริง ${mins} นาที ใส่ในหม้อแล้ว` });
  };

  const timerDisplay = [Math.floor(elapsedSec / 3600), Math.floor((elapsedSec % 3600) / 60), elapsedSec % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");

  const meta = FLAVOR_META[flavor];

  return (
    <section className="fy-card grid gap-4 p-4 sm:p-5" id="boil-batch-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 font-display text-base font-extrabold text-[var(--fy-fg)]">
            <Flame size={17} className="text-orange-500" /> คำนวณต้นทุนหม้อต้ม & มิกเซอร์ (Syrup แดง / เงิน / ไก่)
          </h2>
          <p className="text-xs text-[var(--fy-fg-m)]">
            บันทึกว่าหม้อนี้ใช้น้ำตาลสด (25฿) · ติ่งฟง (85฿) · น้ำแข็ง (50฿/กระสอบ) · ไซรัป 3 รสชาติ กี่บาท ได้กี่ขวด ต้มกี่นาที
          </p>
        </div>

        {/* Built-in Boil Stopwatch */}
        <div className="flex items-center gap-1.5 rounded-full border border-orange-500/35 bg-orange-500/10 px-3 py-1 text-xs">
          <Clock size={14} className="text-orange-500" />
          <span className="font-mono font-bold text-[var(--fy-fg)]">{timerDisplay}</span>
          <button
            type="button"
            onClick={() => setTimerRunning((v) => !v)}
            className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-full bg-orange-500 px-2.5 text-[11px] font-bold text-white"
            aria-label={timerRunning ? "หยุดจับเวลาต้มชั่วคราว" : "เริ่มจับเวลาต้ม"}
            title={timerRunning ? "หยุดชั่วคราว" : "เริ่มจับเวลาต้ม"}
          >
            {timerRunning ? <Pause size={12} /> : <Play size={12} />}
          </button>
          {elapsedSec > 0 && (
            <>
              <button
                type="button"
                onClick={applyTimerMinutes}
                className="inline-flex min-h-[32px] items-center rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
              >
                ใช้เวลา
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setElapsedSec(0);
                }}
                className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-full text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                aria-label="รีเซ็ตเวลา"
              >
                <RotateCcw size={12} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Flavor Selector: Syrup ❤️ / 🤍 / 🐔 */}
      <div className="grid grid-cols-3 gap-2">
        {(["red", "silver", "kai"] as FlavorKey[]).map((k) => {
          const fm = FLAVOR_META[k];
          const on = flavor === k;
          return (
            <button
              key={k}
              type="button"
              id={`boil-flavor-${k}`}
              onClick={() => setFlavor(k)}
              className={`flex flex-col items-center justify-center rounded-2xl border px-2 py-2.5 text-center transition ${
                on
                  ? "border-emerald-500 bg-emerald-500/15 text-[var(--fy-fg)] shadow-xs ring-1 ring-emerald-500/50"
                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] hover:bg-[var(--fy-card)]"
              }`}
            >
              <span className="font-display text-xs font-extrabold">{fm.label}</span>
              <span className="mt-0.5 text-[10px] opacity-80">{fm.syrupLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Mixer & Ice Steppers */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>น้ำตาลสด (25฿×ขวด)</span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400">{baht(calc.palmCost)}</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              aria-label="ลดจำนวนขวดน้ำตาลสด"
              onClick={() => setPalmQty((v) => Math.max(0, v - 1))}
              className="fy-ghost-btn !min-h-[38px] !min-w-[38px] !px-0"
            >
              -
            </button>
            <input
              type="number"
              min={0}
              aria-label="จำนวนขวดน้ำตาลสด"
              value={palmQty}
              onChange={(e) => setPalmQty(Math.max(0, Number(e.target.value) || 0))}
              className="min-h-[38px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 text-center font-mono text-sm font-extrabold"
            />
            <button
              type="button"
              aria-label="เพิ่มจำนวนขวดน้ำตาลสด"
              onClick={() => setPalmQty((v) => v + 1)}
              className="fy-ghost-btn !min-h-[38px] !min-w-[38px] !px-0"
            >
              +
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>ติ่งฟง (85฿×ขวด)</span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400">{baht(calc.dingCost)}</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              aria-label="ลดจำนวนขวดติ่งฟง"
              onClick={() => setDingQty((v) => Math.max(0, v - 1))}
              className="fy-ghost-btn !min-h-[38px] !min-w-[38px] !px-0"
            >
              -
            </button>
            <input
              type="number"
              min={0}
              aria-label="จำนวนขวดติ่งฟง"
              value={dingQty}
              onChange={(e) => setDingQty(Math.max(0, Number(e.target.value) || 0))}
              className="min-h-[38px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 text-center font-mono text-sm font-extrabold"
            />
            <button
              type="button"
              aria-label="เพิ่มจำนวนขวดติ่งฟง"
              onClick={() => setDingQty((v) => v + 1)}
              className="fy-ghost-btn !min-h-[38px] !min-w-[38px] !px-0"
            >
              +
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>{meta.syrupLabel}</span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400">{baht(calc.syrupCost)}</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              aria-label="ลดจำนวนขวดไซรัป"
              onClick={() => setSyrupQty((v) => Math.max(0, v - 1))}
              className="fy-ghost-btn !min-h-[38px] !min-w-[38px] !px-0"
            >
              -
            </button>
            <input
              type="number"
              min={0}
              aria-label="จำนวนขวดไซรัป"
              value={syrupQty}
              onChange={(e) => setSyrupQty(Math.max(0, Number(e.target.value) || 0))}
              className="min-h-[38px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-1.5 text-center font-mono text-sm font-extrabold"
              title="จำนวนขวดไซรัป"
            />
            <button
              type="button"
              aria-label="เพิ่มจำนวนขวดไซรัป"
              onClick={() => setSyrupQty((v) => v + 1)}
              className="fy-ghost-btn !min-h-[38px] !min-w-[38px] !px-0"
            >
              +
            </button>
          </div>
          <label className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--fy-fg-m)]">
            <span>ราคา/ขวด (฿)</span>
            <input
              type="number"
              min={0}
              value={syrupUnitCost}
              onChange={(e) => setSyrupUnitCost(Math.max(0, Number(e.target.value) || 0))}
              className="min-h-[32px] w-20 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 py-0.5 text-right font-mono text-xs font-bold"
            />
          </label>
        </div>

        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>น้ำแข็ง (50฿×กระสอบ)</span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400">{baht(calc.iceCost)}</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              aria-label="ลดจำนวนกระสอบน้ำแข็ง"
              onClick={() => setIceSackQty((v) => Math.max(0, v - 1))}
              className="fy-ghost-btn !min-h-[38px] !min-w-[38px] !px-0"
            >
              -
            </button>
            <input
              type="number"
              min={0}
              aria-label="จำนวนกระสอบน้ำแข็ง"
              value={iceSackQty}
              onChange={(e) => setIceSackQty(Math.max(0, Number(e.target.value) || 0))}
              className="min-h-[38px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 text-center font-mono text-sm font-extrabold"
            />
            <button
              type="button"
              aria-label="เพิ่มจำนวนกระสอบน้ำแข็ง"
              onClick={() => setIceSackQty((v) => v + 1)}
              className="fy-ghost-btn !min-h-[38px] !min-w-[38px] !px-0"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* Yield (ได้กี่ขวด), Boil Time (ต้มกี่นาที), Other cost (ใบ/แก๊ส/ขวด) */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3">
          <label htmlFor="boil-bottles-yield" className="text-xs font-bold text-[var(--fy-fg)]">ได้ทั้งหมดกี่ขวด</label>
          <input
            type="number"
            min={1}
            id="boil-bottles-yield"
            value={bottlesYield}
            onChange={(e) => setBottlesYield(Math.max(1, Number(e.target.value) || 1))}
            className="mt-1.5 min-h-10 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-extrabold"
          />
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {[20, 25, 30, 40, 50].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setBottlesYield(n)}
                className={`min-h-[32px] rounded-full px-2.5 font-mono text-[11px] font-bold ${bottlesYield === n ? "bg-emerald-500 text-zinc-950" : "border border-[var(--fy-border)] bg-[var(--fy-card)]"}`}
              >
                {n} ขวด
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3">
          <label htmlFor="boil-minutes" className="text-xs font-bold text-[var(--fy-fg)]">ต้มกี่นาที</label>
          <input
            type="number"
            min={1}
            id="boil-minutes"
            value={boilMinutes}
            onChange={(e) => setBoilMinutes(Math.max(1, Number(e.target.value) || 1))}
            className="mt-1.5 min-h-10 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-extrabold"
          />
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {[30, 45, 60, 90, 120].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setBoilMinutes(n)}
                className={`min-h-[32px] rounded-full px-2.5 font-mono text-[11px] font-bold ${boilMinutes === n ? "bg-orange-500 text-white" : "border border-[var(--fy-border)] bg-[var(--fy-card)]"}`}
              >
                {n} นาที
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3">
          <label htmlFor="boil-other-cost" className="text-xs font-bold text-[var(--fy-fg)]">ค่าใบ / แก๊ส / ขวดเปล่า (฿)</label>
          <input
            type="number"
            min={0}
            id="boil-other-cost"
            value={leafOtherCost}
            onChange={(e) => setLeafOtherCost(Math.max(0, Number(e.target.value) || 0))}
            className="mt-1.5 min-h-10 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-extrabold"
          />
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {[0, 100, 150, 200, 300].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setLeafOtherCost(n)}
                className={`min-h-[32px] rounded-full px-2.5 font-mono text-[11px] font-bold ${leafOtherCost === n ? "bg-emerald-500 text-zinc-950" : "border border-[var(--fy-border)] bg-[var(--fy-card)]"}`}
              >
                ฿{n}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Batch Calculation KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3">
          <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">ต้นทุนหม้อนี้รวม</p>
          <p className="mt-0.5 font-mono text-xl font-black text-amber-700 dark:text-amber-200">{baht(calc.totalCost)}</p>
        </div>
        <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3">
          <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">เฉลี่ยต้นทุน/ขวด</p>
          <p className="mt-0.5 font-mono text-xl font-black text-emerald-700 dark:text-emerald-200">฿{calc.costPerBottle}</p>
        </div>
        <div className="rounded-2xl border border-sky-500/35 bg-sky-500/10 p-3">
          <p className="text-[11px] font-bold text-sky-800 dark:text-sky-300">กำไร/ขวด (ขาย 50฿)</p>
          <p className="mt-0.5 font-mono text-xl font-black text-sky-700 dark:text-sky-200">+฿{calc.profitPerBottle}</p>
        </div>
        <div className="rounded-2xl border border-purple-500/35 bg-purple-500/10 p-3">
          <p className="text-[11px] font-bold text-purple-800 dark:text-purple-300">กำไรคาดการณ์หม้อนี้</p>
          <p className="mt-0.5 font-mono text-xl font-black text-purple-700 dark:text-purple-200">+{baht(calc.totalProfitPot)}</p>
        </div>
      </div>

      {/* Smart Boil Insights Bar (Break-Even, Efficiency Grade, Speed & Clone Last Pot) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${calc.grade.cls}`}>
            <Sparkles size={11} /> {calc.grade.label}
          </span>
          <span className="font-bold text-[var(--fy-fg)]">
            จุดคุ้มทุน: ขายแค่ <b className="text-emerald-600 dark:text-emerald-300">{calc.breakEvenBottles} ขวด</b> คืนทุน · ที่เหลืออีก{" "}
            <b className="text-amber-700 dark:text-amber-300">{calc.freeProfitBottles} ขวด = กำไรล้วน</b>
          </span>
          <span className="text-[11px] text-[var(--fy-fg-m)]">· อัตราต้ม {calc.bottlesPerHour} ขวด/ชม.</span>
        </div>
        {batches.length > 0 && (
          <button
            type="button"
            id="boil-clone-btn"
            onClick={cloneLastBatch}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-3 text-[11px] font-bold text-amber-800 hover:bg-amber-500/25 dark:text-amber-200"
          >
            <CopyCheck size={12} /> ดึงสูตรจากหม้อล่าสุด
          </button>
        )}
      </div>

      {/* Save Options + Expense Pocket Selector + Action */}
      <div className="grid gap-3 border-t border-[var(--fy-border)] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold">
              <input type="checkbox" checked={addToStock} onChange={(e) => setAddToStock(e.target.checked)} className="accent-emerald-600" />
              <span><PackageCheck size={14} className="inline text-emerald-600" /> เติมเข้าสต๊อก +{bottlesYield} ขวด (อัปเดตทุน ฿{Math.round(calc.costPerBottle)}/ขวด)</span>
            </label>
            {canEdit && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold">
                <input type="checkbox" checked={logExpense} onChange={(e) => setLogExpense(e.target.checked)} className="accent-rose-600" />
                <span>ลงบัญชีรายจ่าย {baht(calc.totalCost)}</span>
              </label>
            )}
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="หมายเหตุหม้อนี้ (ถ้ามี)"
              aria-label="หมายเหตุหม้อต้ม"
              maxLength={100}
              className="min-h-10 flex-1 rounded-full border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 text-xs sm:w-48"
            />
            <button
              type="button"
              id="boil-save-btn"
              disabled={busy}
              onClick={() => void handleSave()}
              className="fy-pill-btn !min-h-10 shrink-0 disabled:opacity-45"
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
              บันทึกหม้อต้มนี้
            </button>
          </div>
        </div>

        {canEdit && logExpense && calc.totalCost > 0 && (
          <ExpensePocketPicker
            compact
            amount={calc.totalCost}
            balances={effectiveBalances}
            pocket1={pocket1}
            pocket2={pocket2}
            customP1={customP1}
            onChange={(next) => {
              setPocket1(next.pocket1);
              setPocket2(next.pocket2);
              setCustomP1(next.customP1);
            }}
          />
        )}
      </div>

      {/* Recent Boil Batches History */}
      {batches.length > 0 && (
        <div className="border-t border-[var(--fy-border)] pt-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-extrabold text-[var(--fy-fg-m)]">ประวัติหม้อต้มล่าสุด ({batches.length})</p>
            {loading && <Loader2 size={13} className="animate-spin text-[var(--fy-fg-m)]" />}
          </div>
          <div className="grid gap-1.5">
            {batches.slice(0, 6).map((b) => {
              const fm = FLAVOR_META[b.flavor];
              return (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 py-2 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${fm.badgeCls}`}>
                      {fm.label}
                    </span>
                    <span className="font-mono font-bold text-[var(--fy-fg)]">{b.batchCode}</span>
                    <span className="text-[var(--fy-fg-m)]">
                      ได้ <b className="text-[var(--fy-fg)]">{b.bottlesYield} ขวด</b> · ต้ม <b className="text-[var(--fy-fg)]">{b.boilMinutes} นาที</b>
                    </span>
                    <span className="text-[11px] text-[var(--fy-fg-m)]">{fmtTime(b.at)}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="font-mono font-extrabold text-amber-700 dark:text-amber-300">ทุนหม้อ {baht(b.totalCost)}</span>
                      <span className="ml-2 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        (฿{b.costPerBottle}/ขวด)
                      </span>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm(`ลบประวัติหม้อ ${b.batchCode}?`)) return;
                          try {
                            await staffDeleteBoilBatch({ data: { token, id: b.id } });
                            await load();
                          } catch (e) {
                            onError(e);
                          }
                        }}
                        className="rounded-lg p-1 text-rose-500 hover:bg-rose-500/10"
                        title="ลบประวัติหม้อ"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
