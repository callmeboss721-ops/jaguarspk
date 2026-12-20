import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Trash2 } from "@/components/staff/StaffLucide3DBridge";
import { BatchBoilCard } from "@/components/batch-boil-card";
import { EcosystemFilterBar } from "@/components/ui/ecosystem-filter-bar";
import { EMPTY_POCKETS, ExpensePocketPicker } from "@/components/expense-pocket-picker";
import { BadgeIcon, type BadgeIconName } from "@/components/ui/badge-icon";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { useEcosystemFilter } from "@/lib/ecosystem-filter";
import { staffBoilPlan } from "@/lib/batch-api";
import { fetchStaffBatch, invalidateStaffGroups } from "@/lib/staff-query";
import { staffAddEntry } from "@/lib/ledger-api";
import type { BatchOverviewData, ExpensePocket, FlavorKey } from "@/lib/batch-constants";
import type { BoilPlanFlavorRow } from "@/lib/batch.server";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { announceVoice } from "@/lib/voice";
import { BOIL_TAB_COLORS, DOMAIN_STYLES } from "@/lib/domain-colors";

type Toast = { msg: string; error?: boolean } | null;
type BoilTab = "pot" | "cost_sheet";

type CostLine = {
  id: string;
  cat: string;
  label: string;
  qty: number;
  unitCost: number;
};

const COST_CATS: { id: string; label: string; ledgerCat: string; icon: BadgeIconName }[] = [
  { id: "leaf", label: "ใบสมุนไพร / แก๊ส", ledgerCat: "ใบสมุนไพร/แก๊ส", icon: "raw-leaf" },
  { id: "mixer", label: "มิกเซอร์ / ไซรัป", ledgerCat: "มิกเซอร์/ไซรัป", icon: "raw-mixer" },
  { id: "ice", label: "น้ำแข็ง", ledgerCat: "ค่าน้ำแข็ง", icon: "raw-ice" },
  { id: "pack", label: "ขวด / บรรจุภัณฑ์", ledgerCat: "ค่าของ/สต๊อก", icon: "raw-bottles" },
  { id: "delivery", label: "ค่าขนส่ง", ledgerCat: "ค่าขนส่ง", icon: "staff-delivery" },
  { id: "labor", label: "ค่าแรงงาน", ledgerCat: "ค่าแรงงาน", icon: "exp-labor" },
  { id: "misc", label: "ต้นทุนอื่นๆ", ledgerCat: "เบ็ดเตล็ด/อื่นๆ", icon: "exp-misc" },
];

const FLAVOR_ICON: Record<FlavorKey, BadgeIconName> = {
  red: "krt-red",
  silver: "krt-silver",
  kai: "krt-gold-fire",
};

const baht = (n: number) => `฿${Math.round(n).toLocaleString("th-TH")}`;

export function StaffBoilPanel({
  token,
  staffName,
  canEdit = true,
  onOpenLedger,
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  canEdit?: boolean;
  onOpenLedger?: () => void;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const eco = useEcosystemFilter();
  const [tab, setTab] = useState<BoilTab>("pot");
  const [ov, setOv] = useState<BatchOverviewData | null>(null);
  const [plan, setPlan] = useState<BoilPlanFlavorRow[]>([]);

  // General Cost Breakdown Sheet State
  const [lines, setLines] = useState<CostLine[]>([
    { id: "c1", cat: "leaf", label: "ใบสมุนไพร + แก๊สต้ม", qty: 1, unitCost: 220 },
    { id: "c2", cat: "mixer", label: "น้ำตาลสด / ไซรัป", qty: 4, unitCost: 25 },
    { id: "c3", cat: "pack", label: "ขวดเปล่า 1L + ฝา", qty: 30, unitCost: 4 },
  ]);
  const [newCat, setNewCat] = useState("ice");
  const [newLabel, setNewLabel] = useState("");
  const [newQty, setNewQty] = useState("1");
  const [newUnitCost, setNewUnitCost] = useState("50");
  const [yieldUnits, setYieldUnits] = useState("30");
  const [sheetPocket1, setSheetPocket1] = useState<ExpensePocket>("counter_cash");
  const [sheetPocket2, setSheetPocket2] = useState<ExpensePocket | null>(null);
  const [sheetCustomP1, setSheetCustomP1] = useState("");
  const [sheetAdvBy, setSheetAdvBy] = useState("นอต");
  const [sheetBusy, setSheetBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [data, pl] = await Promise.all([
        fetchStaffBatch(token),
        staffBoilPlan({
          data: {
            token,
            preset: eco.query.preset,
            from: eco.query.from,
            to: eco.query.to,
          },
        }).catch(() => null),
      ]);
      setOv(data);
      if (pl) setPlan(pl.flavors);
    } catch (e) {
      onError(e);
    }
  }, [token, eco.query.preset, eco.query.from, eco.query.to, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredBatches = (ov?.batches ?? []).filter((b) => {
    const d = b.at.slice(0, 10);
    return d >= eco.range.fromDate && d <= eco.range.toDate;
  });

  const totalBottles = filteredBatches.reduce((s, b) => s + b.bottlesYield, 0);
  const totalCost = filteredBatches.reduce((s, b) => s + b.totalCost, 0);
  const avgPerBottle = totalBottles > 0 ? Math.round((totalCost / totalBottles) * 100) / 100 : 0;
  const avgBoilMins =
    filteredBatches.length > 0
      ? Math.round(filteredBatches.reduce((s, b) => s + (b.boilMinutes || 45), 0) / filteredBatches.length)
      : 45;

  const sheetSummary = useMemo(() => {
    const total = lines.reduce((s, l) => s + Math.max(0, l.qty) * Math.max(0, l.unitCost), 0);
    const units = Math.max(1, Number(yieldUnits) || 1);
    const byCat = new Map<string, number>();
    for (const l of lines) {
      const sub = Math.max(0, l.qty) * Math.max(0, l.unitCost);
      byCat.set(l.cat, (byCat.get(l.cat) ?? 0) + sub);
    }
    return {
      total: Math.round(total * 100) / 100,
      perUnit: Math.round((total / units) * 100) / 100,
      byCat: Array.from(byCat.entries()).map(([catId, amount]) => ({
        cat: COST_CATS.find((c) => c.id === catId) ?? COST_CATS[COST_CATS.length - 1],
        amount: Math.round(amount * 100) / 100,
      })),
    };
  }, [lines, yieldUnits]);

  const addCostLine = () => {
    const cMeta = COST_CATS.find((c) => c.id === newCat) ?? COST_CATS[0];
    const qty = Math.max(0.1, Number(newQty) || 1);
    const unitCost = Math.max(0, Number(newUnitCost) || 0);
    if (unitCost <= 0) return;
    unlockSfx();
    playSfx("tap");
    setLines((prev) => [
      ...prev,
      {
        id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        cat: newCat,
        label: newLabel.trim() || cMeta.label,
        qty,
        unitCost,
      },
    ]);
    setNewLabel("");
  };

  const pushSheetToLedger = async () => {
    if (sheetBusy || sheetSummary.total <= 0) return;
    unlockSfx();
    setSheetBusy(true);
    try {
      const topCat = sheetSummary.byCat.sort((a, b) => b.amount - a.amount)[0]?.cat.ledgerCat ?? "ค่าของ/สต๊อก";
      const noteText = `คำนวณต้นทุน (${lines.length} รายการ · ทุน ฿${sheetSummary.perUnit}/หน่วย): ${lines
        .slice(0, 3)
        .map((l) => `${l.label} ฿${Math.round(l.qty * l.unitCost)}`)
        .join(", ")}`.slice(0, 120);
      await staffAddEntry({
        data: {
          token,
          kind: "expense",
          amount: sheetSummary.total,
          category: topCat,
          method: sheetPocket1 === "working_capital" ? "transfer" : "cash",
          note: noteText,
          staffLabel: staffName || undefined,
          pocket: sheetPocket1,
          pocketAmount: sheetCustomP1.trim() ? Number(sheetCustomP1) : undefined,
          pocket2: sheetPocket2,
          advancedBy: sheetPocket1 === "advance" || sheetPocket2 === "advance" ? sheetAdvBy.trim() || "นอต" : null,
        },
      });
      playSfx("cashier");
      announceVoice("expense_saved");
      setToast({ msg: `ส่งยอดต้นทุนรวม ${baht(sheetSummary.total)} เข้าบัญชีรายจ่ายเรียบร้อยแล้ว` });
      await load();
    } catch (e) {
      onError(e);
    } finally {
      setSheetBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" data-panel="boil">
      <EcosystemFilterBar showBranch showGranularity={false} />

      {/* Top Mode Switcher + Shortcut back to Ledger */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-[#0A120E] p-1">
          <button
            type="button"
            id="boil-tab-pot"
            onClick={() => {
              unlockSfx();
              playSfx("filter");
              setTab("pot");
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 text-xs font-extrabold transition active:scale-95 ${
              tab === "pot" ? BOIL_TAB_COLORS.pot.activeCls : BOIL_TAB_COLORS.pot.idleCls
            }`}
          >
            <img
              src={BRAND_ASSETS.ops_modern.herbal_boiler}
              alt=""
              aria-hidden="true"
              width={18}
              height={18}
              loading="lazy"
              decoding="async"
              className="size-4.5 shrink-0 object-contain"
            />
            <span>หม้อต้มน้ำสมุนไพร &amp; วางแผนผลิต</span>
          </button>
          <button
            type="button"
            id="boil-tab-cost-sheet"
            onClick={() => {
              unlockSfx();
              playSfx("filter");
              setTab("cost_sheet");
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 text-xs font-extrabold transition active:scale-95 ${
              tab === "cost_sheet" ? BOIL_TAB_COLORS.cost_sheet.activeCls : BOIL_TAB_COLORS.cost_sheet.idleCls
            }`}
          >
            <img
              src={BRAND_ASSETS.extra_ops.cost_calculator}
              alt=""
              aria-hidden="true"
              width={18}
              height={18}
              loading="lazy"
              decoding="async"
              className="size-4.5 shrink-0 object-contain"
            />
            <span>คำนวณต้นทุนแยกรายการ/หมวด</span>
          </button>
        </div>

        {onOpenLedger && (
          <button
            type="button"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              onOpenLedger();
            }}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-extrabold transition active:scale-95 ${DOMAIN_STYLES.finance.idleChipCls}`}
          >
            <img
              src={BRAND_ASSETS.ops_modern.expense_out}
              alt=""
              aria-hidden="true"
              width={16}
              height={16}
              loading="lazy"
              decoding="async"
              className="size-4 shrink-0 object-contain"
            />
            <span>ไปหน้าบัญชีรายจ่าย</span>
          </button>
        )}
      </div>

      {tab === "pot" ? (
        <>
          {/* 4-Card KPI Summary Strip with ic-temperature, ic-boil-timer, ic-bottle-yield, ic-cost-calculator */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="relative overflow-hidden rounded-2xl border border-orange-400/32 bg-[#17110A] p-3.5 sm:p-4">
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-orange-400/95 via-amber-400/80 to-orange-500/40" />
              <div className="flex items-center gap-2 text-xs font-bold text-orange-200">
                <img
                  src={BRAND_ASSETS.extra_ops.temperature}
                  alt=""
                  aria-hidden="true"
                  width={22}
                  height={22}
                  loading="lazy"
                  decoding="async"
                  className="size-5.5 shrink-0 object-contain"
                />
                <span>อุณหภูมิมาตรฐาน</span>
              </div>
              <p className="mt-1.5 font-mono text-xl font-black text-orange-300 sm:text-2xl">98–100°C</p>
              <p className="text-[11px] text-[#94A3B8]">เดือดสม่ำเสมอ · สกัดเข้ม</p>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-sky-400/32 bg-[#09151C] p-3.5 sm:p-4">
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-sky-400/95 via-cyan-300/80 to-sky-500/40" />
              <div className="flex items-center gap-2 text-xs font-bold text-sky-200">
                <img
                  src={BRAND_ASSETS.extra_ops.boil_timer}
                  alt=""
                  aria-hidden="true"
                  width={22}
                  height={22}
                  loading="lazy"
                  decoding="async"
                  className="size-5.5 shrink-0 object-contain"
                />
                <span>หม้อต้ม &amp; เวลาต้ม</span>
              </div>
              <p className="mt-1.5 font-sans tabular-nums text-xl font-black text-sky-300 sm:text-2xl">{filteredBatches.length} หม้อ</p>
              <p className="text-[11px] text-[#94A3B8]">เฉลี่ย {avgBoilMins} นาที/หม้อ</p>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-emerald-500/32 bg-[#0A1710] p-3.5 sm:p-4">
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-emerald-400/90 via-[#A6FF00]/80 to-emerald-500/40" />
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-200">
                <img
                  src={BRAND_ASSETS.extra_ops.bottle_yield}
                  alt=""
                  aria-hidden="true"
                  width={22}
                  height={22}
                  loading="lazy"
                  decoding="async"
                  className="size-5.5 shrink-0 object-contain"
                />
                <span>ผลผลิตขวดรวม</span>
              </div>
              <p className="mt-1.5 font-sans tabular-nums text-xl font-black text-[#A6FF00] sm:text-2xl">
                {totalBottles.toLocaleString("th-TH")} ขวด
              </p>
              <p className="text-[11px] text-[#94A3B8]">เฉลี่ย ฿{avgPerBottle.toLocaleString("th-TH")} / ขวด</p>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-[#FFC400]/35 bg-[#161409] p-3.5 sm:p-4">
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#FFC400]/95 via-amber-300/80 to-amber-500/40" />
              <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
                <img
                  src={BRAND_ASSETS.extra_ops.cost_calculator}
                  alt=""
                  aria-hidden="true"
                  width={22}
                  height={22}
                  loading="lazy"
                  decoding="async"
                  className="size-5.5 shrink-0 object-contain"
                />
                <span>ต้นทุนหม้อต้มรวม</span>
              </div>
              <p className="mt-1.5 font-sans tabular-nums text-xl font-black text-[#FFC400] sm:text-2xl">{baht(totalCost)}</p>
              <p className="text-[11px] text-[#94A3B8]">นำเข้าสต็อก &amp; ลงบัญชีอัตโนมัติ</p>
            </div>
          </div>

          {/* Production Planning Card (Sales in range vs Stock) */}
          {plan.length > 0 && (
            <section className="rounded-2xl border border-[#00A651]/30 bg-[#0C1510] p-4" id="boil-production-plan">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <div className="flex items-center gap-2">
                  <BadgeIcon name="ui-chart" size="sm" />
                  <div>
                    <h3 className="text-sm font-extrabold text-white">วางแผนการผลิตจากยอดขายจริง</h3>
                    <p className="text-[11px] text-[#94A3B8]">
                      เทียบยอดขายช่วง {eco.range.label} กับสต็อกคงเหลือปัจจุบัน แนะนำจำนวนที่ควรต้มเพิ่ม
                    </p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {plan.map((row) => {
                  const low = row.currentStock <= row.lowThreshold;
                  return (
                    <div
                      key={row.flavor}
                      className={`rounded-xl border p-3 ${
                        low ? "border-amber-400/50 bg-[#1B170B]" : "border-white/10 bg-[#07100B]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-extrabold text-white">
                          <BadgeIcon name={FLAVOR_ICON[row.flavor]} size="sm" />
                          {row.label}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            row.suggestedBottles > 0
                              ? "bg-[#FFC400]/20 text-[#FFC400]"
                              : "bg-[#00A651]/20 text-[#A6FF00]"
                          }`}
                        >
                          {row.suggestedBottles > 0 ? `ควรต้ม +${row.suggestedBottles} ขวด` : "สต็อกพอขาย"}
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-[11px]">
                        <div className="rounded-lg bg-[#0C1510] px-2 py-1.5">
                          <span className="block text-[#94A3B8]">ขายช่วงนี้</span>
                          <b className="font-sans tabular-nums text-white">{row.soldInRange} ขวด</b>
                        </div>
                        <div className="rounded-lg bg-[#0C1510] px-2 py-1.5">
                          <span className="block text-[#94A3B8]">คงเหลือ</span>
                          <b className={`font-sans tabular-nums ${low ? "text-amber-300" : "text-[#00A651]"}`}>
                            {row.currentStock} ขวด
                          </b>
                        </div>
                        <div className="rounded-lg bg-[#0C1510] px-2 py-1.5">
                          <span className="block text-[#94A3B8]">ทุนเฉลี่ย</span>
                          <b className="font-sans tabular-nums text-[#FFC400]">฿{row.avgCostPerBottle}</b>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Boil-Pot Calculator + History */}
          <BatchBoilCard
            token={token}
            staffName={staffName}
            canEdit={canEdit}
            balances={ov?.pockets}
            preloadedBatches={filteredBatches}
            skipInitialFetch
            onSaved={load}
            onError={onError}
            setToast={setToast}
          />
        </>
      ) : (
        /* General Itemized Cost Calculator Tab (แยกหมวด & ส่งลงบัญชีทันที) */
        <section className="grid gap-4 rounded-2xl border border-[#FFC400]/30 bg-[#0C1510] p-4" id="cost-sheet-calculator">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <BadgeIcon name="ui-ledger" size="md" />
              <div>
                <h3 className="text-sm font-extrabold text-white">คำนวณต้นทุนแยกรายการ &amp; แยกหมวด</h3>
                <p className="text-[11px] text-[#94A3B8]">
                  ใส่รายละเอียดต้นทุนแต่ละรายการ สรุปต้นทุนรวม/ต่อหน่วย และส่งลงบัญชีรายจ่ายได้ทันที
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="block text-[10px] text-[#94A3B8]">ต้นทุนรวมทั้งหมด</span>
              <span className="font-sans tabular-nums text-2xl font-black text-[#FFC400]">{baht(sheetSummary.total)}</span>
              <span className="block font-sans tabular-nums text-[11px] text-[#A6FF00]">
                เฉลี่ย ฿{sheetSummary.perUnit.toLocaleString("th-TH")} / หน่วย ({yieldUnits} หน่วย)
              </span>
            </div>
          </div>

          {/* Add Cost Item Row */}
          <div className="grid gap-2.5 rounded-2xl border border-white/10 bg-[#07100B] p-3">
            <span className="text-[11px] font-extrabold text-[#FFC400]">เลือกหมวดต้นทุน</span>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
              {COST_CATS.map((c) => {
                const on = newCat === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      unlockSfx();
                      playSfx("filter");
                      setNewCat(c.id);
                    }}
                    className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-extrabold transition ${
                      on
                        ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                        : "border-[#00A651]/25 bg-[#14231A] text-white hover:bg-[#1B3024]"
                    }`}
                  >
                    <BadgeIcon name={c.icon} size="xs" />
                    <span className="truncate">{c.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1.5fr_0.6fr_0.8fr_auto]">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="ชื่อรายการต้นทุน (เช่น ค่าใบ 2 กก. / ค่าน้ำแข็ง 3 กระสอบ)"
                className="min-h-[42px] rounded-xl border border-white/15 bg-[#0C1510] px-3 text-xs font-bold text-white"
              />
              <input
                type="number"
                min={0.1}
                step="any"
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
                placeholder="จำนวน"
                className="min-h-[42px] rounded-xl border border-white/15 bg-[#0C1510] px-3 font-sans tabular-nums text-xs font-bold text-white"
              />
              <input
                type="number"
                min={1}
                value={newUnitCost}
                onChange={(e) => setNewUnitCost(e.target.value)}
                placeholder="ราคา/หน่วย ฿"
                className="min-h-[42px] rounded-xl border border-white/15 bg-[#0C1510] px-3 font-sans tabular-nums text-xs font-bold text-[#FFC400]"
              />
              <button
                type="button"
                onClick={addCostLine}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#00A651] bg-[#00A651]/25 px-4 text-xs font-extrabold text-[#A6FF00] transition hover:bg-[#A6FF00] hover:text-[#050816]"
              >
                <Plus size={14} /> เพิ่มรายการ
              </button>
            </div>
          </div>

          {/* Lines Table + Category Summary */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.4fr_1fr]">
            <div className="grid content-start gap-2">
              {lines.map((l) => {
                const cMeta = COST_CATS.find((c) => c.id === l.cat) ?? COST_CATS[COST_CATS.length - 1];
                const sub = Math.round(l.qty * l.unitCost * 100) / 100;
                return (
                  <div
                    key={l.id}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-[#07100B] px-3 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <BadgeIcon name={cMeta.icon} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-extrabold text-white">{l.label}</p>
                        <p className="text-[11px] text-[#94A3B8]">
                          {cMeta.label} · {l.qty} × ฿{l.unitCost.toLocaleString("th-TH")}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-sans tabular-nums text-sm font-black text-[#FFC400]">{baht(sub)}</span>
                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((x) => x.id !== l.id))}
                        aria-label={`ลบ ${l.label}`}
                        className="rounded-lg border border-rose-500/35 bg-[#261013] p-1.5 text-rose-300 hover:bg-rose-600 hover:text-white"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
              {lines.length === 0 && (
                <p className="py-6 text-center text-xs text-[#94A3B8]">ยังไม่มีรายการต้นทุน — เพิ่มรายการด้านบนได้เลย</p>
              )}
            </div>

            <div className="grid content-start gap-3 rounded-2xl border border-white/10 bg-[#07100B] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-white">สรุปต้นทุนแยกตามหมวด</span>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#94A3B8]">
                  <span>หารจำนวนหน่วย:</span>
                  <input
                    type="number"
                    min={1}
                    value={yieldUnits}
                    onChange={(e) => setYieldUnits(e.target.value)}
                    className="w-16 rounded-lg border border-white/15 bg-[#0C1510] px-2 py-1 text-center font-mono text-xs font-black text-[#A6FF00]"
                  />
                </label>
              </div>
              <div className="grid gap-1.5">
                {sheetSummary.byCat.map((b) => (
                  <div key={b.cat.id} className="flex items-center justify-between rounded-xl bg-[#0C1510] px-2.5 py-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-bold text-white">
                      <BadgeIcon name={b.cat.icon} size="xs" />
                      {b.cat.label}
                    </span>
                    <b className="font-sans tabular-nums text-[#FFC400]">{baht(b.amount)}</b>
                  </div>
                ))}
              </div>

              {canEdit && sheetSummary.total > 0 && (
                <>
                  <ExpensePocketPicker
                    compact
                    amount={sheetSummary.total}
                    balances={ov?.pockets ?? EMPTY_POCKETS}
                    pocket1={sheetPocket1}
                    pocket2={sheetPocket2}
                    customP1={sheetCustomP1}
                    advancedBy={sheetAdvBy}
                    onAdvancedByChange={setSheetAdvBy}
                    onChange={(n) => {
                      setSheetPocket1(n.pocket1);
                      setSheetPocket2(n.pocket2);
                      setSheetCustomP1(n.customP1);
                    }}
                  />
                  <button
                    type="button"
                    id="cost-sheet-send-ledger"
                    disabled={sheetBusy}
                    onClick={() => void pushSheetToLedger()}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-[0.99] disabled:opacity-45"
                  >
                    {sheetBusy ? <Loader2 size={15} className="animate-spin" /> : <BadgeIcon name="ui-verify" size="xs" />}
                    <span>บันทึกลงบัญชีรายจ่ายทันที ({baht(sheetSummary.total)})</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
