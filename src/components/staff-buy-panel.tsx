import { useCallback, useEffect, useMemo, useState } from "react";
import { EcosystemFilterBar } from "@/components/ui/ecosystem-filter-bar";
import { BadgeIcon, GreenYellowChips } from "@/components/ui/badge-icon";
import { getPosMiniIcon } from "@/lib/brand-assets";
import { useEcosystemFilter } from "@/lib/ecosystem-filter";
import {
  staffDeletePerk,
  staffRecordPerk,
  staffUpdatePerk,
  type PerkItem,
  type PerksListResult,
} from "@/lib/perks-api";
import { fetchStaffPerks, fetchStaffStock, getCachedStaffStock, invalidateStaffGroups } from "@/lib/staff-query";
import type { StockRow } from "@/lib/stock.server";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { announceVoice } from "@/lib/voice";
import type { BadgeIconName } from "@/lib/badge-icons";

type Toast = { msg: string; error?: boolean } | null;

const STAFF_BUY_CATS: { key: string; label: string; icon: BadgeIconName; gy?: boolean }[] = [
  { key: "all", label: "ทุกหมวด", icon: "ui-list" },
  { key: "bottle", label: "สมุนไพร 1L", icon: "krt-red" },
  { key: "promo_gy", label: "โปรเขียว-เหลือง", icon: "pro-cat-gy", gy: true },
  { key: "flower", label: "ดอกกัญชา", icon: "cnb-cat" },
  { key: "smoke", label: "บุหรี่", icon: "smk-vess-red" },
  { key: "extra", label: "ชุดคอมโบ", icon: "set-combo150" },
];

export function StaffBuyPanel({
  token,
  staffName,
  canEdit = true,
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  canEdit?: boolean;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const eco = useEcosystemFilter();
  const [data, setData] = useState<PerksListResult | null>(null);
  const [stock, setStock] = useState<StockRow[]>(() => getCachedStaffStock()?.items ?? []);
  const [catFilter, setCatFilter] = useState("all");
  const [itemId, setItemId] = useState("red");
  const [qty, setQty] = useState("1");
  const [unitPriceInput, setUnitPriceInput] = useState("");
  const [totalPriceInput, setTotalPriceInput] = useState("");
  const [manualPriceMode, setManualPriceMode] = useState<"auto" | "unit" | "total">("auto");
  const [emp, setEmp] = useState("นอต");
  const [payMethod, setPayMethod] = useState<"cash" | "qr" | "deduct">("cash");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  // Inline edit state
  const [editId, setEditId] = useState<number | null>(null);
  const [editQty, setEditQty] = useState("1");
  const [editTotal, setEditTotal] = useState("0");
  const [editEmp, setEditEmp] = useState("");
  const [editPay, setEditPay] = useState<"cash" | "qr" | "deduct">("cash");
  const [editNote, setEditNote] = useState("");

  const load = useCallback(async (force = false) => {
    try {
      const [res, ov] = await Promise.all([
        fetchStaffPerks(
          token,
          {
            preset: eco.query.preset,
            from: eco.query.from,
            to: eco.query.to,
            granularity: eco.query.granularity,
            kind: "staff_buy",
            employee: eco.query.employee,
            category: eco.query.category,
          },
          force,
        ),
        stock.length && !force ? Promise.resolve(null) : fetchStaffStock(token, force),
      ]);
      setData(res);
      if (ov?.items?.length) setStock(ov.items);
    } catch (e) {
      onError(e);
    }
  }, [token, eco.query, stock.length, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredStock = useMemo(() => {
    if (catFilter === "all") return stock;
    return stock.filter((s) => s.cat === catFilter);
  }, [stock, catFilter]);

  const selectedItem = useMemo(
    () => stock.find((s) => s.id === itemId) ?? filteredStock[0] ?? stock[0] ?? null,
    [stock, filteredStock, itemId],
  );

  // Keep unit & total inputs synced when item or qty changes (unless user typed custom total)
  useEffect(() => {
    if (!selectedItem) return;
    const q = Math.max(1, Math.floor(Number(qty) || 1));
    const baseUnit = Math.max(0, Math.round(selectedItem.packCost * 100) / 100);
    if (manualPriceMode === "auto") {
      setUnitPriceInput(String(baseUnit));
      setTotalPriceInput(String(Math.round(baseUnit * q * 100) / 100));
    } else if (manualPriceMode === "unit") {
      const u = Math.max(0, Number(unitPriceInput) || 0);
      setTotalPriceInput(String(Math.round(u * q * 100) / 100));
    } else if (manualPriceMode === "total") {
      const t = Math.max(0, Number(totalPriceInput) || 0);
      setUnitPriceInput(String(Math.round((t / q) * 100) / 100));
    }
  }, [selectedItem, qty, manualPriceMode, unitPriceInput, totalPriceInput]);

  const selectProduct = (nextId: string) => {
    setItemId(nextId);
    const found = stock.find((s) => s.id === nextId);
    if (found) {
      const q = Math.max(1, Math.floor(Number(qty) || 1));
      const baseUnit = Math.max(0, Math.round(found.packCost * 100) / 100);
      setManualPriceMode("auto");
      setUnitPriceInput(String(baseUnit));
      setTotalPriceInput(String(Math.round(baseUnit * q * 100) / 100));
    }
  };

  const handleUnitPriceChange = (val: string) => {
    setManualPriceMode("unit");
    setUnitPriceInput(val);
    const q = Math.max(1, Math.floor(Number(qty) || 1));
    const u = Math.max(0, Number(val) || 0);
    setTotalPriceInput(String(Math.round(u * q * 100) / 100));
  };

  const handleTotalPriceChange = (val: string) => {
    setManualPriceMode("total");
    setTotalPriceInput(val);
    const q = Math.max(1, Math.floor(Number(qty) || 1));
    const t = Math.max(0, Number(val) || 0);
    setUnitPriceInput(String(Math.round((t / q) * 100) / 100));
  };

  const resetToStandardCost = () => {
    if (!selectedItem) return;
    const q = Math.max(1, Math.floor(Number(qty) || 1));
    const baseUnit = Math.max(0, Math.round(selectedItem.packCost * 100) / 100);
    setManualPriceMode("auto");
    setUnitPriceInput(String(baseUnit));
    setTotalPriceInput(String(Math.round(baseUnit * q * 100) / 100));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !selectedItem) return;
    const q = Math.max(1, Math.floor(Number(qty) || 0));
    const parsedTotal =
      totalPriceInput.trim() !== "" && Number.isFinite(Number(totalPriceInput))
        ? Math.max(0, Number(totalPriceInput))
        : null;
    const parsedUnit =
      unitPriceInput.trim() !== "" && Number.isFinite(Number(unitPriceInput))
        ? Math.max(0, Number(unitPriceInput))
        : null;

    setBusy(true);
    try {
      unlockSfx();
      const res = await staffRecordPerk({
        data: {
          token,
          kind: "staff_buy",
          itemId: selectedItem.id,
          qty: q,
          employeeName: emp.trim() || staffName,
          payMethod,
          customTotalCost: parsedTotal,
          customUnitCost: parsedUnit,
          note: note.trim() || null,
          staffLabel: staffName,
        },
      });
      playSfx(payMethod === "cash" ? "cash" : "qr");
      announceVoice("pos_staff_buy");
      setToast({
        msg: `บันทึกพนงซื้อราคาทุนแล้ว (${selectedItem.name} ×${q}) · ยอด ฿${Math.round(res.totalCost).toLocaleString("th-TH")}`,
      });
      setQty("1");
      setManualPriceMode("auto");
      setNote("");
      await Promise.all([
        invalidateStaffGroups(["perks", "stock", "salesAnalysis", "ledger", "pockets", "dashboard"]),
        load(true),
      ]);
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (r: PerkItem) => {
    setEditId(r.id);
    setEditQty(String(r.qty));
    setEditTotal(String(Math.round(r.totalCost * 100) / 100));
    setEditEmp(r.employeeName);
    setEditPay(r.payMethod ?? "cash");
    setEditNote(r.note ?? "");
  };

  const saveEdit = async (id: number) => {
    if (busy) return;
    setBusy(true);
    try {
      unlockSfx();
      await staffUpdatePerk({
        data: {
          token,
          id,
          qty: Math.max(1, Math.floor(Number(editQty) || 1)),
          totalCost: Math.max(0, Number(editTotal) || 0),
          employeeName: editEmp.trim() || staffName,
          payMethod: editPay,
          note: editNote.trim() || null,
          staffLabel: staffName,
        },
      });
      playSfx("save");
      announceVoice("record_saved");
      setToast({ msg: "อัปเดตยอดพนงซื้อราคาทุนและซิงก์บัญชีแล้ว" });
      setEditId(null);
      await Promise.all([
        invalidateStaffGroups(["perks", "stock", "salesAnalysis", "ledger", "pockets", "dashboard"]),
        load(true),
      ]);
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    if (!canEdit) return;
    try {
      unlockSfx();
      await staffDeletePerk({ data: { token, id } });
      playSfx("tap");
      announceVoice("tx_cancelled");
      setToast({ msg: "ลบรายการและคืนสต็อกแล้ว" });
      await Promise.all([
        invalidateStaffGroups(["perks", "stock", "salesAnalysis", "ledger", "pockets", "dashboard"]),
        load(true),
      ]);
    } catch (err) {
      onError(err);
    }
  };

  const employees = data?.employees ?? ["นอต", "หนอน"];
  const totalBuy = data?.totalsByKind.staff_buy.cost ?? 0;
  const cashTotal = (data?.rows ?? [])
    .filter((r) => r.payMethod === "cash")
    .reduce((s, r) => s + r.paidAmount, 0);
  const qrTotal = (data?.rows ?? [])
    .filter((r) => r.payMethod === "qr")
    .reduce((s, r) => s + r.paidAmount, 0);

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" data-panel="staffbuy">
      <EcosystemFilterBar employees={employees} showEmployee showCategory showBranch />

      <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <BadgeIcon name="staff-cashbox" size="md" />
            <div>
              <h3 className="text-base font-black text-[var(--fy-fg)]">พนงซื้อราคาทุน (กำหนดจำนวน & ยอดเงินเองได้)</h3>
              <p className="text-xs text-[var(--fy-fg-m)]">
                เลือกสินค้า กรอกจำนวน และพิมพ์ราคาทุนหรือยอดเงินที่จ่ายจริงได้ทันที — ตัดสต็อกและซิงก์เงินสด/เงินโอนเข้าบัญชีอัตโนมัติ
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 py-2">
            <div className="text-right">
              <span className="flex items-center justify-end gap-1 text-[11px] font-bold text-[var(--fy-fg-m)]">
                <BadgeIcon name="fin-cashier" size="2xs" />
                <span>เงินสดเข้าเก๊ะ</span>
              </span>
              <p className="font-sans text-base font-black tabular-nums text-[var(--jg-pos-emerald)]">
                ฿{Math.round(cashTotal).toLocaleString("th-TH")}
              </p>
            </div>
            <div className="h-7 w-px bg-emerald-600/15" />
            <div className="text-right">
              <span className="flex items-center justify-end gap-1 text-[11px] font-bold text-[var(--fy-fg-m)]">
                <BadgeIcon name="fin-reserve" size="2xs" />
                <span>เงินโอนเข้าพักทุน</span>
              </span>
              <p className="font-sans text-base font-black tabular-nums text-[var(--jg-qr-blue)]">
                ฿{Math.round(qrTotal).toLocaleString("th-TH")}
              </p>
            </div>
            <div className="h-7 w-px bg-emerald-600/15" />
            <div className="text-right">
              <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">ยอดรวมทั้งหมด</span>
              <p className="font-sans text-lg font-black tabular-nums text-[var(--jg-amber-tea)]">
                ฿{Math.round(totalBuy).toLocaleString("th-TH")}
              </p>
            </div>
          </div>
        </div>

        {/* Category Filter Strip with Mini Icons */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          {STAFF_BUY_CATS.map((c) => {
            const active = catFilter === c.key;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setCatFilter(c.key);
                  const nextList = c.key === "all" ? stock : stock.filter((s) => s.cat === c.key);
                  if (nextList.length > 0 && !nextList.some((s) => s.id === itemId)) {
                    selectProduct(nextList[0].id);
                  }
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 text-xs font-extrabold transition active:scale-95 ${
                  active
                    ? "border-[var(--jg-pos-emerald)] bg-[var(--jg-pos-emerald)] text-[var(--fy-fg)] shadow-xs"
                    : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] hover:border-emerald-500/40"
                }`}
              >
                <BadgeIcon name={c.icon} size="2xs" />
                <span>{c.label}</span>
                {c.gy && <GreenYellowChips size="xs" />}
              </button>
            );
          })}
        </div>

        {/* 1-tap staff selector */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold text-[var(--fy-fg-m)]">พนักงานผู้ซื้อ:</span>
          {["นอต", "หนอน"].map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setEmp(name);
              }}
              className={`min-h-[36px] rounded-full border px-3.5 text-xs font-extrabold transition active:scale-95 ${
                emp === name
                  ? name === "นอต"
                    ? "border-sky-600 bg-sky-600 text-white"
                    : "border-purple-600 bg-purple-600 text-white"
                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] hover:border-slate-400"
              }`}
            >
              {name}
            </button>
          ))}
          <input
            type="text"
            list="staffbuy-emp-list"
            value={emp}
            onChange={(e) => setEmp(e.target.value)}
            placeholder="หรือพิมพ์ชื่อพนักงาน..."
            className="min-h-[38px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base sm:text-xs font-bold text-[var(--fy-fg)]"
          />
          <datalist id="staffbuy-emp-list">
            {employees.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>

        {/* 1-tap Mini-Icon Product Quick Strip */}
        {filteredStock.length > 0 && (
          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {filteredStock.map((s) => {
              const on = (selectedItem?.id ?? itemId) === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    selectProduct(s.id);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left transition active:scale-95 ${
                    on
                      ? "border-[var(--jg-pos-emerald)] bg-[var(--fy-surface-2)] text-[var(--fy-fg)] ring-1 ring-[#00A651]/35"
                      : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] hover:border-emerald-500/40"
                  }`}
                >
                  <img
                    src={getPosMiniIcon(s.id, s.cat)}
                    alt=""
                    width={32}
                    height={32}
                    loading="lazy"
                    decoding="async"
                    className="size-7 shrink-0 rounded-lg object-contain"
                  />
                  <span className="max-w-[96px] truncate text-[11px] font-extrabold">{s.name}</span>
                </button>
              );
            })}
          </div>
        )}

        <form onSubmit={submit} className="mt-3 grid grid-cols-1 gap-3 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3.5 sm:grid-cols-2 lg:grid-cols-12">
          {/* 1. Product Select */}
          <label className="flex flex-col gap-1 lg:col-span-3">
            <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--fy-fg-m)]">
              {selectedItem && (
                <img
                  src={getPosMiniIcon(selectedItem.id, selectedItem.cat)}
                  alt=""
                  width={20}
                  height={20}
                  decoding="async"
                  className="size-5 shrink-0 rounded-md object-contain"
                />
              )}
              <span>รายการสินค้า</span>
            </span>
            <select
              value={selectedItem?.id ?? itemId}
              onChange={(e) => selectProduct(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base sm:text-xs font-bold text-[var(--fy-fg)]"
            >
              {filteredStock.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (ทุนตั้งต้น ฿{Math.round(s.packCost)}/{s.packGrams > 1 ? "แพ็ก" : s.unit})
                </option>
              ))}
            </select>
          </label>

          {/* 2. Quantity Input + Quick Pills */}
          <div className="flex flex-col gap-1 lg:col-span-2">
            <span className="flex items-center justify-between text-[11px] font-extrabold text-[var(--fy-fg-m)]">
              <span>จำนวน ({selectedItem?.packGrams && selectedItem.packGrams > 1 ? "แพ็ก" : selectedItem?.unit ?? "ชิ้น"})</span>
              <span className="flex gap-1">
                {[1, 2, 3, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setQty(String(n))}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                      Number(qty) === n ? "bg-[var(--jg-pos-emerald)] text-white" : "bg-[var(--fy-card)] text-[var(--fy-fg-m)] border border-[var(--fy-border)]"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </span>
            </span>
            <input
              type="number"
              min={1}
              max={500}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder="จำนวน"
              aria-label="จำนวนที่ซื้อ"
              className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base sm:text-sm font-black text-[var(--fy-fg)]"
            />
          </div>

          {/* 3. Custom Unit Cost Input */}
          <label className="flex flex-col gap-1 lg:col-span-2">
            <span className="flex items-center justify-between text-[11px] font-extrabold text-[var(--fy-fg-m)]">
              <span>ราคาทุน/หน่วย (฿)</span>
              {manualPriceMode !== "auto" && (
                <button
                  type="button"
                  onClick={resetToStandardCost}
                  className="text-[10px] font-bold text-[var(--jg-pos-emerald)] underline"
                >
                  ใช้ทุนตั้งต้น
                </button>
              )}
            </span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={unitPriceInput}
              onChange={(e) => handleUnitPriceChange(e.target.value)}
              placeholder="กรอกราคาต่อหน่วย"
              aria-label="ราคาต่อหน่วย"
              className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base sm:text-sm font-black text-[var(--fy-fg)]"
            />
          </label>

          {/* 4. Custom Total Amount Paid Input */}
          <label className="flex flex-col gap-1 lg:col-span-2">
            <span className="text-[11px] font-extrabold text-[var(--jg-amber-tea)]">
              ยอดเงินรวมที่จ่ายจริง (฿) *กรอกเองได้
            </span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={totalPriceInput}
              onChange={(e) => handleTotalPriceChange(e.target.value)}
              placeholder="กรอกยอดเงินรวม (฿)"
              aria-label="ยอดเงินรวมที่จ่ายจริง"
              data-testid="staffbuy-custom-total"
              className="min-h-[44px] rounded-xl border-2 border-amber-500/60 bg-[var(--fy-muted)] px-3 font-mono text-base sm:text-sm font-black text-[var(--fy-fg)]"
            />
          </label>

          {/* 5. Payment Method (Cash vs Transfer vs Deduct) */}
          <label className="flex flex-col gap-1 lg:col-span-3">
            <span className="text-[11px] font-extrabold text-[var(--fy-fg-m)]">วิธีชำระเงิน</span>
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as "cash" | "qr" | "deduct")}
              className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base sm:text-xs font-bold text-[var(--fy-fg)]"
            >
              <option value="cash">เงินสด (เข้าเก๊ะแคชเชียร์)</option>
              <option value="qr">เงินโอน / QR (เข้าสำรองทุน)</option>
              <option value="deduct">หักบัญชี / เบิกพนักงาน</option>
            </select>
          </label>

          {/* 6. Note & Submit */}
          <div className="lg:col-span-8">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="หมายเหตุเพิ่มเติม (เช่น ซื้อกลับบ้าน / ราคาพิเศษพนักงาน)"
              className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base sm:text-xs font-bold text-[var(--fy-fg)]"
            />
          </div>

          <div className="lg:col-span-4">
            <button
              type="submit"
              disabled={busy || !selectedItem}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--jg-pos-emerald)] bg-[var(--jg-pos-emerald)] px-4 text-xs font-black text-[var(--fy-fg)] shadow-xs transition hover:brightness-105 active:scale-95 disabled:opacity-50"
            >
              <BadgeIcon name="ui-plus" size="xs" />
              <span>
                {busy
                  ? "กำลังบันทึก..."
                  : `บันทึกซื้อราคาทุน (฿${Math.round(Number(totalPriceInput) || 0).toLocaleString("th-TH")})`}
              </span>
            </button>
          </div>
        </form>
      </div>

      <section className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h4 className="flex items-center gap-2 text-sm font-black text-[var(--fy-fg)]">
            <BadgeIcon name="ui-ledger" size="xs" />
            <span>ประวัติพนงซื้อราคาทุน ({data?.rows.length ?? 0} รายการ)</span>
          </h4>
        </div>
        <div className="grid gap-2">
          {(data?.rows ?? []).map((r) => {
            const isEditing = editId === r.id;
            return (
              <div
                key={r.id}
                className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 py-2.5"
              >
                {!isEditing ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <img
                        src={getPosMiniIcon(r.itemId, r.cat)}
                        alt=""
                        width={36}
                        height={36}
                        loading="lazy"
                        decoding="async"
                        className="size-9 shrink-0 rounded-lg object-contain"
                      />
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate text-xs font-black text-[var(--fy-fg)]">
                          <span>{r.itemName} ×{r.qty}</span>
                          {r.cat === "promo_gy" && <GreenYellowChips size="xs" />}
                          <span className="rounded-full bg-[var(--fy-card)] px-2 py-0.5 font-sans tabular-nums text-[10px] font-bold text-[var(--fy-fg-m)] border border-[var(--fy-border)]">
                            ฿{Math.round(r.unitCost * 100) / 100}/หน่วย
                          </span>
                        </p>
                        <p className="truncate text-[11px] font-semibold text-[var(--fy-fg-m)]">
                          โดย {r.employeeName} · {r.payMethod === "cash" ? "เงินสดเข้าเก๊ะ" : r.payMethod === "qr" ? "เงินโอนเข้าสำรองทุน" : "หักบัญชี"}
                          {r.note ? ` · ${r.note}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {r.payMethod === "cash" && <BadgeIcon name="fin-cashier" size="xs" />}
                      {r.payMethod === "qr" && <BadgeIcon name="fin-reserve" size="xs" />}
                      <span className="font-sans text-sm font-black tabular-nums text-[var(--jg-pos-emerald)]">
                        ฿{Math.round(r.totalCost).toLocaleString("th-TH")}
                      </span>
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(r)}
                            aria-label="แก้ไขรายการ"
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] active:scale-95"
                          >
                            <BadgeIcon name="ui-edit" size="xs" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void remove(r.id)}
                            aria-label="ลบรายการ"
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-300 bg-[var(--fy-muted)] active:scale-95"
                          >
                            <BadgeIcon name="ui-trash-red" size="xs" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-6">
                    <input
                      type="number"
                      min={1}
                      value={editQty}
                      onChange={(e) => setEditQty(e.target.value)}
                      aria-label="แก้ไขจำนวน"
                      className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 text-base sm:text-xs font-bold text-[var(--fy-fg)]"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={editTotal}
                      onChange={(e) => setEditTotal(e.target.value)}
                      aria-label="แก้ไขยอดเงินรวม"
                      className="min-h-[40px] rounded-xl border-2 border-amber-500 bg-[var(--fy-muted)] px-2.5 font-sans tabular-nums text-base sm:text-xs font-black text-[var(--fy-fg)]"
                    />
                    <input
                      type="text"
                      value={editEmp}
                      onChange={(e) => setEditEmp(e.target.value)}
                      placeholder="พนักงาน"
                      className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 text-base sm:text-xs font-bold text-[var(--fy-fg)]"
                    />
                    <select
                      value={editPay}
                      onChange={(e) => setEditPay(e.target.value as "cash" | "qr" | "deduct")}
                      className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 text-base sm:text-xs font-bold text-[var(--fy-fg)]"
                    >
                      <option value="cash">เงินสด</option>
                      <option value="qr">เงินโอน</option>
                      <option value="deduct">หักบัญชี</option>
                    </select>
                    <input
                      type="text"
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder="หมายเหตุ"
                      className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 text-base sm:text-xs font-bold text-[var(--fy-fg)]"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void saveEdit(r.id)}
                        className="min-h-[40px] flex-1 rounded-xl bg-[var(--jg-pos-emerald)] px-3 text-xs font-black text-white"
                      >
                        บันทึก
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditId(null)}
                        className="min-h-[40px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-xs font-bold text-[var(--fy-fg-m)]"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {(!data || data.rows.length === 0) && (
            <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
              <img src="/brand/mascot/3064.webp" alt="ยังไม่มีรายการ" className="h-16 w-16 object-contain" />
              <p className="text-xs font-semibold text-[var(--fy-fg-m)]">ยังไม่มีรายการพนงซื้อราคาทุนในช่วงเวลาที่เลือก</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
