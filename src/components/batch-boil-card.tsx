import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock,
  CopyCheck,
  Loader2,
  Pause,
  Play,
  RotateCcw,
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
import { BadgeIcon, type BadgeIconName } from "@/components/ui/badge-icon";
import { playSfx } from "@/lib/sfx";

const FLAVOR_ICON: Record<FlavorKey, BadgeIconName> = {
  red: "krt-red",
  silver: "krt-silver",
  kai: "krt-gold-fire",
};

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
  const [logExpense, setLogExpense] = useState(true);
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
    const useSplit = logExpense && calc.totalCost > 0 && pocketSplit.isValid;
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
          pocket: useSplit ? pocketSplit.pocket1 : logExpense ? "advance" : undefined,
          pocketAmount: useSplit ? pocketSplit.pocket1Amount : logExpense ? Math.round(calc.totalCost) : undefined,
          pocket2: useSplit ? pocketSplit.pocket2 : undefined,
          pocket2Amount: useSplit ? pocketSplit.pocket2Amount : undefined,
          note: note.trim() || undefined,
          staffLabel: staffName || undefined,
        },
      });
      playSfx("cashier");
      setToast({
        msg: `บันทึกหม้อ ${res.batchCode} (${FLAVOR_META[res.flavor].label} +${res.bottlesYield} ขวด · ต้นทุน ฿${res.costPerBottle}/ขวด)${addToStock ? " นำเข้าคลัง & ลงบัญชีแล้ว" : ""}`,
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
  const grossMarginPct = Math.max(0, Math.round(((meta.price - calc.costPerBottle) / Math.max(1, meta.price)) * 100));

  return (
    <section className="fy-card grid gap-4 p-4 sm:p-5" id="boil-batch-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BadgeIcon name="pot-boil" size="lg" />
          <div>
            <h2 className="font-display text-base font-extrabold text-[var(--fy-fg)]">
              คำนวณต้นทุนหม้อต้ม &amp; มิกเซอร์ (Syrup แดง / เงิน / ไก่)
            </h2>
            <p className="text-xs text-[var(--fy-fg-m)]">
              น้ำตาลสด (25฿) · ติ่งฟง (85฿) · น้ำแข็ง (50฿/กระสอบ) · คำนวณต้นทุนต่อขวด + นำเข้าคลัง + ลงบัญชีอัตโนมัติ
            </p>
          </div>
        </div>

        {/* Built-in Boil Stopwatch */}
        <div className="flex items-center gap-1.5 rounded-full border border-[#FFC400]/30 bg-[#111D16] px-3 py-1 text-xs text-white">
          <Clock size={14} className="text-[#FFC400]" />
          <span className="font-mono font-bold">{timerDisplay}</span>
          <button
            type="button"
            onClick={() => setTimerRunning((v) => !v)}
            className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-full bg-[#FFC400] px-2.5 text-[11px] font-extrabold text-[#050816]"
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
                className="inline-flex min-h-[32px] items-center rounded-full border border-[#A6FF00] bg-[#A6FF00] px-2.5 text-[11px] font-extrabold text-[#050816]"
              >
                ใช้เวลา
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setElapsedSec(0);
                }}
                className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-full text-[#94A3B8] hover:text-white"
                aria-label="รีเซ็ตเวลา"
              >
                <RotateCcw size={12} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* 3 Formula Segmented Selector (krt-red, krt-silver, krt-gold-fire) */}
      <div className="grid grid-cols-3 gap-2.5">
        {(["red", "silver", "kai"] as FlavorKey[]).map((k) => {
          const fm = FLAVOR_META[k];
          const on = flavor === k;
          return (
            <button
              key={k}
              type="button"
              id={`boil-flavor-${k}`}
              onClick={() => setFlavor(k)}
              className={`flex min-h-[64px] items-center justify-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition active:scale-[0.98] ${
                on
                  ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                  : "border-[var(--fy-border)] bg-[#111D16] text-white hover:border-[#00A651]/45"
              }`}
            >
              <BadgeIcon name={FLAVOR_ICON[k]} size="md" />
              <div className="min-w-0">
                <span className="block truncate font-display text-xs font-extrabold sm:text-sm">{fm.label}</span>
                <span className={`block truncate text-[10px] font-semibold ${on ? "text-[#050816]/80" : "text-[#94A3B8]"}`}>
                  {fm.syrupLabel}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Ingredient Steppers with uniform gap & 3D BadgeIcons */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5">
              <BadgeIcon name="raw-syrup" size="xs" />
              <span>น้ำตาลสด (25฿)</span>
            </span>
            <span className="font-mono text-[#00A651]">{baht(calc.palmCost)}</span>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5">
            <button
              type="button"
              aria-label="ลดจำนวนขวดน้ำตาลสด"
              onClick={() => setPalmQty((v) => Math.max(0, v - 1))}
              className="jg-clean-btn !min-h-[40px] !min-w-[40px] !px-0 font-mono text-base"
            >
              -
            </button>
            <input
              type="number"
              min={0}
              aria-label="จำนวนขวดน้ำตาลสด"
              value={palmQty}
              onChange={(e) => setPalmQty(Math.max(0, Number(e.target.value) || 0))}
              className="min-h-[40px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 text-center font-mono text-base font-extrabold"
            />
            <button
              type="button"
              aria-label="เพิ่มจำนวนขวดน้ำตาลสด"
              onClick={() => setPalmQty((v) => v + 1)}
              className="jg-clean-btn !min-h-[40px] !min-w-[40px] !px-0 font-mono text-base"
            >
              +
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5">
              <BadgeIcon name="raw-syrup" size="xs" />
              <span>ติ่งฟง (85฿)</span>
            </span>
            <span className="font-mono text-[#00A651]">{baht(calc.dingCost)}</span>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5">
            <button
              type="button"
              aria-label="ลดจำนวนขวดติ่งฟง"
              onClick={() => setDingQty((v) => Math.max(0, v - 1))}
              className="jg-clean-btn !min-h-[40px] !min-w-[40px] !px-0 font-mono text-base"
            >
              -
            </button>
            <input
              type="number"
              min={0}
              aria-label="จำนวนขวดติ่งฟง"
              value={dingQty}
              onChange={(e) => setDingQty(Math.max(0, Number(e.target.value) || 0))}
              className="min-h-[40px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 text-center font-mono text-base font-extrabold"
            />
            <button
              type="button"
              aria-label="เพิ่มจำนวนขวดติ่งฟง"
              onClick={() => setDingQty((v) => v + 1)}
              className="jg-clean-btn !min-h-[40px] !min-w-[40px] !px-0 font-mono text-base"
            >
              +
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5">
              <BadgeIcon name="raw-syrup" size="xs" />
              <span>{meta.syrupLabel}</span>
            </span>
            <span className="font-mono text-[#00A651]">{baht(calc.syrupCost)}</span>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5">
            <button
              type="button"
              aria-label="ลดจำนวนขวดไซรัป"
              onClick={() => setSyrupQty((v) => Math.max(0, v - 1))}
              className="jg-clean-btn !min-h-[40px] !min-w-[40px] !px-0 font-mono text-base"
            >
              -
            </button>
            <input
              type="number"
              min={0}
              aria-label="จำนวนขวดไซรัป"
              value={syrupQty}
              onChange={(e) => setSyrupQty(Math.max(0, Number(e.target.value) || 0))}
              className="min-h-[40px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-1.5 text-center font-mono text-base font-extrabold"
              title="จำนวนขวดไซรัป"
            />
            <button
              type="button"
              aria-label="เพิ่มจำนวนขวดไซรัป"
              onClick={() => setSyrupQty((v) => v + 1)}
              className="jg-clean-btn !min-h-[40px] !min-w-[40px] !px-0 font-mono text-base"
            >
              +
            </button>
          </div>
          <label className="mt-2 flex items-center justify-between text-[11px] text-[var(--fy-fg-m)]">
            <span>ราคา/ขวด (฿)</span>
            <input
              type="number"
              min={0}
              value={syrupUnitCost}
              onChange={(e) => setSyrupUnitCost(Math.max(0, Number(e.target.value) || 0))}
              className="min-h-[34px] w-20 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 py-0.5 text-right font-mono text-sm font-bold"
            />
          </label>
        </div>

        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5">
              <BadgeIcon name="raw-ice" size="xs" />
              <span>น้ำแข็ง (50฿/กระสอบ)</span>
            </span>
            <span className="font-mono text-[#00A651]">{baht(calc.iceCost)}</span>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5">
            <button
              type="button"
              aria-label="ลดจำนวนกระสอบน้ำแข็ง"
              onClick={() => setIceSackQty((v) => Math.max(0, v - 1))}
              className="jg-clean-btn !min-h-[40px] !min-w-[40px] !px-0 font-mono text-base"
            >
              -
            </button>
            <input
              type="number"
              min={0}
              aria-label="จำนวนกระสอบน้ำแข็ง"
              value={iceSackQty}
              onChange={(e) => setIceSackQty(Math.max(0, Number(e.target.value) || 0))}
              className="min-h-[40px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 text-center font-mono text-base font-extrabold"
            />
            <button
              type="button"
              aria-label="เพิ่มจำนวนกระสอบน้ำแข็ง"
              onClick={() => setIceSackQty((v) => v + 1)}
              className="jg-clean-btn !min-h-[40px] !min-w-[40px] !px-0 font-mono text-base"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* Yield (raw-bottles), Boil Time, Leaf/Gas/Bottles (raw-leaf) with high-contrast Segmented Pills */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3.5">
          <label htmlFor="boil-bottles-yield" className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--fy-fg)]">
            <BadgeIcon name="raw-bottles" size="xs" />
            <span>ได้ทั้งหมดกี่ขวด</span>
          </label>
          <input
            type="number"
            min={1}
            id="boil-bottles-yield"
            value={bottlesYield}
            onChange={(e) => setBottlesYield(Math.max(1, Number(e.target.value) || 1))}
            className="mt-2 min-h-[42px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-extrabold"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[20, 25, 30, 40, 50].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setBottlesYield(n)}
                className={`min-h-[34px] rounded-full px-3 font-mono text-[11px] font-extrabold transition ${
                  bottlesYield === n
                    ? "bg-[#A6FF00] text-[#050816]"
                    : "border border-[var(--fy-border)] bg-[#111D16] text-[#94A3B8] hover:text-white"
                }`}
              >
                {n} ขวด
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3.5">
          <label htmlFor="boil-minutes" className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--fy-fg)]">
            <BadgeIcon name="pot-boil" size="xs" />
            <span>ต้มกี่นาที</span>
          </label>
          <input
            type="number"
            min={1}
            id="boil-minutes"
            value={boilMinutes}
            onChange={(e) => setBoilMinutes(Math.max(1, Number(e.target.value) || 1))}
            className="mt-2 min-h-[42px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-extrabold"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[30, 45, 60, 90, 120].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setBoilMinutes(n)}
                className={`min-h-[34px] rounded-full px-3 font-mono text-[11px] font-extrabold transition ${
                  boilMinutes === n
                    ? "bg-[#FFC400] text-[#050816]"
                    : "border border-[var(--fy-border)] bg-[#111D16] text-[#94A3B8] hover:text-white"
                }`}
              >
                {n} นาที
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3.5">
          <label htmlFor="boil-other-cost" className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--fy-fg)]">
            <BadgeIcon name="raw-leaf" size="xs" />
            <span>ค่าใบ / แก๊ส / ขวดเปล่า (฿)</span>
          </label>
          <input
            type="number"
            min={0}
            id="boil-other-cost"
            value={leafOtherCost}
            onChange={(e) => setLeafOtherCost(Math.max(0, Number(e.target.value) || 0))}
            className="mt-2 min-h-[42px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-extrabold"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[0, 100, 150, 200, 300].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setLeafOtherCost(n)}
                className={`min-h-[34px] rounded-full px-3 font-mono text-[11px] font-extrabold transition ${
                  leafOtherCost === n
                    ? "bg-[#A6FF00] text-[#050816]"
                    : "border border-[var(--fy-border)] bg-[#111D16] text-[#94A3B8] hover:text-white"
                }`}
              >
                ฿{n}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Batch Calculation 2-Column Symmetric KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#FFC400]/25 bg-[#111D16] p-3.5">
          <p className="text-[11px] font-bold text-[#94A3B8]">ต้นทุนหม้อนี้รวม</p>
          <p className="mt-1 font-mono text-xl font-black text-white">{baht(calc.totalCost)}</p>
        </div>
        <div className="rounded-2xl border border-[#00A651]/35 bg-[#111D16] p-3.5">
          <p className="text-[11px] font-bold text-[#94A3B8]">ต้นทุนจริงต่อขวด</p>
          <p className="mt-1 font-mono text-xl font-black text-[#00A651]">฿{calc.costPerBottle}</p>
        </div>
        <div className="rounded-2xl border border-[#38BDF8]/30 bg-[#111D16] p-3.5">
          <p className="text-[11px] font-bold text-[#94A3B8]">กำไร/ขวด (ขาย 50฿)</p>
          <p className="mt-1 font-mono text-xl font-black text-[#38BDF8]">+฿{calc.profitPerBottle} ({grossMarginPct}%)</p>
        </div>
        <div className="rounded-2xl border border-[#FFC400]/35 bg-[#111D16] p-3.5">
          <p className="text-[11px] font-bold text-[#94A3B8]">กำไรคาดการณ์หม้อนี้</p>
          <p className="mt-1 font-mono text-xl font-black text-[#FFC400]">+{baht(calc.totalProfitPot)}</p>
        </div>
      </div>

      {/* Break-Even & Clone Last Pot */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#00A651]/25 bg-[#111D16] px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${calc.grade.cls}`}>
            {calc.grade.label}
          </span>
          <span className="font-bold text-white">
            จุดคุ้มทุน: ขายแค่ <b className="text-[#A6FF00]">{calc.breakEvenBottles} ขวด</b> คืนทุน · ที่เหลืออีก{" "}
            <b className="text-[#FFC400]">{calc.freeProfitBottles} ขวด = กำไรล้วน</b>
          </span>
          <span className="text-[11px] text-[#94A3B8]">· อัตราต้ม {calc.bottlesPerHour} ขวด/ชม.</span>
        </div>
        {batches.length > 0 && (
          <button
            type="button"
            id="boil-clone-btn"
            onClick={cloneLastBatch}
            className="jg-clean-btn !min-h-[36px] !px-3 !text-[11px]"
          >
            <CopyCheck size={12} /> ดึงสูตรจากหม้อล่าสุด
          </button>
        )}
      </div>

      {/* Save Options + Expense Pocket Selector + 1-Click Auto Stock & Ledger Sync CTA */}
      <div className="grid gap-3 border-t border-[var(--fy-border)] pt-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-white">
              <input type="checkbox" checked={addToStock} onChange={(e) => setAddToStock(e.target.checked)} className="accent-[#00A651]" />
              <span>อัปเดตทุน ฿{Math.round(calc.costPerBottle)}/ขวด &amp; เติมเข้าคลัง +{bottlesYield} ขวด</span>
            </label>
            {canEdit && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-white">
                <input type="checkbox" checked={logExpense} onChange={(e) => setLogExpense(e.target.checked)} className="accent-[#FFC400]" />
                <span>บันทึกรายจ่ายค่าวัตถุดิบลง Ledger {baht(calc.totalCost)} อัตโนมัติ</span>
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
              className="min-h-[44px] flex-1 rounded-full border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 text-base sm:w-48 sm:text-xs"
            />
            <button
              type="button"
              id="boil-save-btn"
              disabled={busy}
              onClick={() => void handleSave()}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border border-[#A6FF00] bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95 disabled:opacity-45"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <BadgeIcon name="pot-boil" size="xs" />}
              <span>บันทึกหม้อต้ม &amp; นำเข้าสต็อก (+{bottlesYield} ขวด)</span>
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
        <div className="border-t border-[var(--fy-border)] pt-3.5">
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
                    <BadgeIcon name={FLAVOR_ICON[b.flavor]} size="xs" />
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
                      <span className="font-mono font-extrabold text-[#FFC400]">ทุนหม้อ {baht(b.totalCost)}</span>
                      <span className="ml-2 font-mono text-[11px] font-bold text-[#00A651]">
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
                        className="jg-medallion-btn !min-h-[36px] !min-w-[36px]"
                        title="ลบประวัติหม้อ"
                        aria-label={`ลบประวัติหม้อ ${b.batchCode}`}
                      >
                        <BadgeIcon name="ui-trash-red" size="xs" />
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
