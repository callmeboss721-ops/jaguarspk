import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2 } from "@/components/staff/StaffLucide3DBridge";
import {
  staffAdjustPocket,
  staffQuickPocketsSnapshot,
  staffSaveFinanceConfig,
  staffSetExactPocketBalance,
  staffSetupInitialFinance,
  staffTransferBetweenPockets,
} from "@/lib/batch-api";
import type { ManagedPocket, PocketBalances } from "@/lib/batch-constants";
import type { BadgeIconName } from "@/lib/badge-icons";
import { BadgeIcon } from "@/components/ui/badge-icon";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { announceVoice } from "@/lib/voice";

export type FinanceControlTab = "safe" | "reserve" | "cashier" | "transfer" | "setup";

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

const TABS: { key: FinanceControlTab; label: string; icon: BadgeIconName }[] = [
  { key: "safe", label: "ตู้เซฟ", icon: "fin-safe-edit" },
  { key: "reserve", label: "สำรองทุน", icon: "fin-reserve" },
  { key: "cashier", label: "แคชเชียร์", icon: "fin-cashier" },
  { key: "transfer", label: "โยกเงิน", icon: "fin-transfer" },
  { key: "setup", label: "ตั้งต้นระบบ", icon: "fin-setup" },
];

const POCKET_NAMES: Record<ManagedPocket, { label: string; icon: BadgeIconName }> = {
  safe: { label: "ตู้เซฟเจ้าของ", icon: "fin-safe-edit" },
  working_capital: { label: "สำรองทุน / พักทุน", icon: "fin-reserve" },
  counter_cash: { label: "แคชเชียร์หน้าเก๊ะ", icon: "fin-cashier" },
};

export function FinanceControlModal({
  open,
  initialTab = "safe",
  onClose,
  token,
  isOwner = true,
  staffName = "พนักงานหน้าร้าน",
  pockets: initialPockets,
  onUpdated,
  setToast,
}: {
  open: boolean;
  initialTab?: FinanceControlTab;
  onClose: () => void;
  token: string;
  isOwner?: boolean;
  staffName?: string;
  pockets?: PocketBalances | null;
  onUpdated?: (p: PocketBalances) => void;
  setToast?: (t: { msg: string; error?: boolean } | null) => void;
}) {
  const [tab, setTab] = useState<FinanceControlTab>(initialTab);
  const [pockets, setPockets] = useState<PocketBalances | null>(initialPockets ?? null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Single-pocket action states
  const [mode, setMode] = useState<"exact" | "in" | "out">("exact");
  const [amountStr, setAmountStr] = useState("");
  const [noteStr, setNoteStr] = useState("");

  // Config inputs
  const [defaultFloatStr, setDefaultFloatStr] = useState("200");
  const [reserveTargetStr, setReserveTargetStr] = useState("3000");
  const [transferDateStr, setTransferDateStr] = useState("");
  const [staffPerm, setStaffPerm] = useState(true);

  // Inter-pocket transfer states
  const [fromPocket, setFromPocket] = useState<ManagedPocket>("counter_cash");
  const [toPocket, setToPocket] = useState<ManagedPocket>("safe");
  const [transferAmtStr, setTransferAmtStr] = useState("");
  const [transferNote, setTransferNote] = useState("");

  // 1-Click Initial System Setup states
  const [setupSafeStr, setSetupSafeStr] = useState("");
  const [setupReserveStr, setSetupReserveStr] = useState("");
  const [setupCashierStr, setSetupCashierStr] = useState("");
  const [setupFloatStr, setSetupFloatStr] = useState("200");
  const [setupTargetStr, setSetupTargetStr] = useState("3000");
  const [resetTransferNow, setResetTransferNow] = useState(false);

  const syncFromPockets = useCallback((p: PocketBalances, activeTab: FinanceControlTab) => {
    setPockets(p);
    if (p.config) {
      setDefaultFloatStr(String(p.config.defaultOpeningFloat));
      setReserveTargetStr(String(p.config.reserveTarget));
      setStaffPerm(p.config.staffCanManageFinance);
      setSetupFloatStr(String(p.config.defaultOpeningFloat));
      setSetupTargetStr(String(p.config.reserveTarget));
    }
    setSetupSafeStr(String(Math.round(p.safe?.available ?? 0)));
    setSetupReserveStr(String(Math.round(p.workingCapital.available)));
    setSetupCashierStr(String(Math.round(p.counterCash.available)));

    if (activeTab === "safe") {
      setAmountStr(String(Math.round(p.safe?.available ?? 0)));
    } else if (activeTab === "reserve") {
      setAmountStr(String(Math.round(p.workingCapital.available)));
    } else if (activeTab === "cashier") {
      setAmountStr(String(Math.round(p.counterCash.available)));
    }
  }, []);

  const onUpdatedRef = useRef(onUpdated);
  onUpdatedRef.current = onUpdated;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const load = useCallback(async (targetTab: FinanceControlTab) => {
    if (!token) return;
    setLoading(true);
    setErr(null);
    try {
      const res = await staffQuickPocketsSnapshot({ data: { token, preset: "7d" } });
      syncFromPockets(res.pockets, targetTab);
      onUpdatedRef.current?.(res.pockets);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "โหลดข้อมูลการเงินไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [token, syncFromPockets]);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setMode("exact");
    setNoteStr("");
    void load(initialTab);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, initialTab, load]);

  const switchTab = (next: FinanceControlTab) => {
    unlockSfx();
    playSfx("tap");
    setTab(next);
    setMode("exact");
    setErr(null);
    setNoteStr("");
    if (pockets) {
      if (next === "safe") setAmountStr(String(Math.round(pockets.safe?.available ?? 0)));
      else if (next === "reserve") setAmountStr(String(Math.round(pockets.workingCapital.available)));
      else if (next === "cashier") setAmountStr(String(Math.round(pockets.counterCash.available)));
    }
  };

  if (!open || typeof document === "undefined") return null;

  const activeManagedPocket: ManagedPocket =
    tab === "safe" ? "safe" : tab === "reserve" ? "working_capital" : "counter_cash";

  const currentAvail =
    activeManagedPocket === "safe"
      ? pockets?.safe?.available ?? 0
      : activeManagedPocket === "working_capital"
        ? pockets?.workingCapital.available ?? 0
        : pockets?.counterCash.available ?? 0;

  const submitSinglePocket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !token) return;
    const val = Number(amountStr);
    if (!Number.isFinite(val) || val < 0 || (mode !== "exact" && val <= 0)) {
      setErr(mode === "exact" ? "กรุณากรอกยอดเงินตั้งแต่ ฿0 ขึ้นไป" : "กรุณากรอกจำนวนเงินมากกว่า ฿0");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      unlockSfx();
      let nextPockets: PocketBalances;
      if (mode === "exact") {
        nextPockets = await staffSetExactPocketBalance({
          data: {
            token,
            pocket: activeManagedPocket,
            targetAmount: val,
            note: noteStr.trim() || null,
            staffLabel: staffName,
          },
        });
      } else {
        nextPockets = await staffAdjustPocket({
          data: {
            token,
            pocket: activeManagedPocket,
            delta: mode === "in" ? val : -val,
            note:
              noteStr.trim() ||
              (mode === "in"
                ? `นำเงินเข้า${POCKET_NAMES[activeManagedPocket].label}`
                : `เบิกถอนจาก${POCKET_NAMES[activeManagedPocket].label}`),
            staffLabel: staffName,
          },
        });
      }
      playSfx("save");
      announceVoice(
        activeManagedPocket === "safe"
          ? mode === "out"
            ? "vault_withdraw"
            : "vault_deposit"
          : activeManagedPocket === "working_capital"
            ? "capital_saved"
            : "record_saved",
      );
      syncFromPockets(nextPockets, tab);
      onUpdated?.(nextPockets);
      if (mode !== "exact") setAmountStr("");
      setNoteStr("");
      setToast?.({
        msg: `อัปเดตยอด${POCKET_NAMES[activeManagedPocket].label}เรียบร้อยแล้ว`,
      });
    } catch (er) {
      setErr(er instanceof Error ? er.message : "บันทึกไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  const submitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !token) return;
    const amt = Number(transferAmtStr);
    if (!Number.isFinite(amt) || amt <= 0) {
      setErr("กรุณากรอกจำนวนเงินที่ต้องการโยกมากกว่า ฿0");
      return;
    }
    if (fromPocket === toPocket) {
      setErr("กรุณาเลือกกองเงินต้นทางและปลายทางให้ต่างกัน");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      unlockSfx();
      const nextPockets = await staffTransferBetweenPockets({
        data: {
          token,
          fromPocket,
          toPocket,
          amount: amt,
          note: transferNote.trim() || null,
          staffLabel: staffName,
        },
      });
      playSfx("cash");
      announceVoice(
        toPocket === "safe"
          ? "vault_deposit"
          : fromPocket === "safe"
            ? "vault_withdraw"
            : "capital_saved",
      );
      syncFromPockets(nextPockets, "transfer");
      onUpdated?.(nextPockets);
      setTransferAmtStr("");
      setTransferNote("");
      setToast?.({
        msg: `โยกเงิน ${baht(amt)} จาก${POCKET_NAMES[fromPocket].label} → ${POCKET_NAMES[toPocket].label} สำเร็จ`,
      });
    } catch (er) {
      setErr(er instanceof Error ? er.message : "โยกเงินไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  const submitSaveRule = async (payload: {
    defaultOpeningFloat?: number;
    reserveTarget?: number;
    transferSince?: string;
    staffCanManageFinance?: boolean;
  }) => {
    if (busy || !token) return;
    setBusy(true);
    setErr(null);
    try {
      unlockSfx();
      const res = await staffSaveFinanceConfig({
        data: { token, ...payload },
      });
      playSfx("save");
      announceVoice("record_saved");
      syncFromPockets(res.pockets, tab);
      onUpdated?.(res.pockets);
      setToast?.({ msg: "บันทึกค่าตั้งต้นระบบการเงินแล้ว" });
    } catch (er) {
      setErr(er instanceof Error ? er.message : "บันทึกค่าตั้งต้นไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  const submitFullSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !token) return;
    setBusy(true);
    setErr(null);
    try {
      unlockSfx();
      const nextPockets = await staffSetupInitialFinance({
        data: {
          token,
          safeBalance: setupSafeStr.trim() !== "" ? Number(setupSafeStr) : null,
          reserveBalance: setupReserveStr.trim() !== "" ? Number(setupReserveStr) : null,
          cashierBalance: setupCashierStr.trim() !== "" ? Number(setupCashierStr) : null,
          defaultOpeningFloat: Number(setupFloatStr) || 200,
          reserveTarget: Number(setupTargetStr) || 3000,
          resetTransferSinceNow: resetTransferNow,
          note: "ตั้งต้นระบบการเงินครบวงจร",
          staffLabel: staffName,
        },
      });
      if (isOwner && pockets?.config && staffPerm !== pockets.config.staffCanManageFinance) {
        await staffSaveFinanceConfig({
          data: { token, staffCanManageFinance: staffPerm },
        });
      }
      playSfx("save");
      announceVoice("record_saved");
      syncFromPockets(nextPockets, "setup");
      onUpdated?.(nextPockets);
      setResetTransferNow(false);
      setToast?.({ msg: "ตั้งต้นระบบการเงินทั้ง เซฟ · สำรองทุน · แคชเชียร์ เรียบร้อยแล้ว" });
    } catch (er) {
      setErr(er instanceof Error ? er.message : "ตั้งต้นระบบไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      className="fy-dark jspk-dark-portal fixed inset-0 z-50 flex items-end justify-center bg-[var(--jg-canvas)]/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="ศูนย์ควบคุมการเงิน เซฟ สำรองทุน และแคชเชียร์"
      id="finance-control-modal"
    >
      <div
        className="jspk-dark-surface flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[var(--jg-border)] bg-[var(--jg-card)] text-[var(--jg-text-primary)] shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--jg-border)] bg-[var(--jg-canvas)] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <BadgeIcon name="fin-setup" size="md" />
            <div>
              <h2 className="text-sm font-black text-[var(--jg-text-primary)]">
                จัดการการเงินครบวงจร (เซฟ · สำรองทุน · แคชเชียร์)
              </h2>
              <p className="text-[11px] font-medium text-[var(--fy-fg-m)]">
                แก้ไขยอดจริง ตั้งต้นระบบ เติม–ถอน และโยกเงินระหว่างกองได้เองทันทีในหลังบ้าน
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void load(tab)}
              disabled={loading}
              aria-label="รีเฟรชยอดการเงิน"
              className="jg-medallion-btn"
            >
              <BadgeIcon name="ui-refresh" size="sm" className={loading ? "animate-spin" : ""} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างจัดการการเงิน"
              className="jg-medallion-btn"
            >
              <BadgeIcon name="ui-close" size="sm" />
            </button>
          </div>
        </div>

        {/* Live 3-Pocket Summary Strip */}
        {pockets && (
          <div className="grid grid-cols-3 gap-2 border-b border-[var(--jg-pos-emerald)] bg-[var(--fy-card)] px-4 py-2.5">
            <button
              type="button"
              onClick={() => switchTab("safe")}
              className={`rounded-xl border px-2.5 py-2 text-left transition ${
                tab === "safe"
                  ? "border-[var(--jg-safe-gold)] bg-[var(--jg-safe-gold-muted)]-50/90"
                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] hover:border-[var(--jg-safe-gold)]"
              }`}
            >
              <span className="flex items-center gap-1 text-[10px] font-extrabold text-[var(--jg-safe-gold)]">
                <BadgeIcon name="fin-safe-edit" size="2xs" />
                <span>เงินในเซฟ</span>
              </span>
              <b className="mt-0.5 block font-sans tabular-nums text-sm font-black text-[var(--jg-safe-gold)] sm:text-base" data-testid="modal-safe-balance">
                {baht(pockets.safe?.available ?? 0)}
              </b>
            </button>

            <button
              type="button"
              onClick={() => switchTab("reserve")}
              className={`rounded-xl border px-2.5 py-2 text-left transition ${
                tab === "reserve"
                  ? "border-[var(--jg-pos-emerald)] bg-[var(--fy-surface-2)]"
                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] hover:border-[var(--jg-pos-emerald)]"
              }`}
            >
              <span className="flex items-center gap-1 text-[10px] font-extrabold text-[var(--jg-pos-emerald)]">
                <BadgeIcon name="fin-reserve" size="2xs" />
                <span>สำรองทุน / โอน</span>
              </span>
              <b className="mt-0.5 block font-sans tabular-nums text-sm font-black text-[var(--jg-pos-emerald)] sm:text-base" data-testid="modal-reserve-balance">
                {baht(pockets.workingCapital.available)}
              </b>
            </button>

            <button
              type="button"
              onClick={() => switchTab("cashier")}
              className={`rounded-xl border px-2.5 py-2 text-left transition ${
                tab === "cashier"
                  ? "border-[var(--jg-qr-blue)] bg-[var(--jg-qr-blue-muted)]-50"
                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] hover:border-[var(--jg-qr-blue)]"
              }`}
            >
              <span className="flex items-center gap-1 text-[10px] font-extrabold text-[var(--jg-qr-blue)]">
                <BadgeIcon name="fin-cashier" size="2xs" />
                <span>แคชเชียร์หน้าเก๊ะ</span>
              </span>
              <b className="mt-0.5 block font-sans tabular-nums text-sm font-black text-[var(--jg-qr-blue)] sm:text-base" data-testid="modal-cashier-balance">
                {baht(pockets.counterCash.available)}
              </b>
            </button>
          </div>
        )}

        {/* 5 Action Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-[var(--fy-border)] bg-[var(--fy-muted)] px-4 py-2">
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => switchTab(t.key)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 text-xs font-extrabold transition active:scale-95 ${
                  active
                    ? "border-[var(--jg-pos-emerald)] bg-[var(--jg-pos-emerald)] text-[var(--fy-fg)] shadow-xs"
                    : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)] hover:border-[var(--jg-pos-emerald)]"
                }`}
              >
                <BadgeIcon name={t.icon} size="2xs" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="grid gap-3.5 overflow-y-auto p-4">
          {err && (
            <div className="rounded-xl border border-[var(--jg-danger-coral)] bg-[var(--jg-danger-coral-muted)]-50 px-3.5 py-2.5 text-xs font-bold text-[var(--jg-danger-coral)]">
              {err}
            </div>
          )}

          {loading && !pockets ? (
            <div className="flex items-center justify-center py-10 text-[var(--fy-fg-m)]">
              <Loader2 className="animate-spin" />
            </div>
          ) : (tab === "safe" || tab === "reserve" || tab === "cashier") && pockets ? (
            <>
              <form onSubmit={submitSinglePocket} className="grid gap-3 rounded-2xl border border-[var(--jg-pos-emerald)] bg-[var(--fy-muted)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BadgeIcon name={POCKET_NAMES[activeManagedPocket].icon} size="sm" />
                    <div>
                      <h3 className="text-sm font-black text-[var(--fy-fg)]">
                        {POCKET_NAMES[activeManagedPocket].label}
                      </h3>
                      <p className="text-xs font-semibold text-[var(--fy-fg-m)]">
                        ยอดคงเหลือในระบบตอนนี้:{" "}
                        <b className="font-sans tabular-nums text-[var(--jg-pos-emerald)]">{baht(currentAvail)}</b>
                      </p>
                    </div>
                  </div>
                </div>

                {/* 3 Modes: แก้ไขยอดตรงตามจริง / + เติมเงินเข้า / - เบิกถอนออก */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("exact");
                      setAmountStr(String(Math.round(currentAvail)));
                    }}
                    className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-black transition ${
                      mode === "exact"
                        ? "border-[var(--jg-pos-emerald)] bg-[var(--jg-pos-emerald)] text-[var(--fy-fg)]"
                        : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
                    }`}
                  >
                    <BadgeIcon name="fin-safe-edit" size="2xs" />
                    <span>ตั้ง/แก้ยอดจริง</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("in");
                      setAmountStr("");
                    }}
                    className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-black transition ${
                      mode === "in"
                        ? "border-[var(--jg-pos-emerald)] bg-[var(--jg-pos-emerald)] text-white"
                        : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
                    }`}
                  >
                    <BadgeIcon name="fin-safe-in" size="2xs" />
                    <span>+ เติมเงินเข้า</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("out");
                      setAmountStr("");
                    }}
                    className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-black transition ${
                      mode === "out"
                        ? "border-[var(--jg-danger-coral)] bg-[var(--jg-danger-coral-muted)]-600 text-white"
                        : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
                    }`}
                  >
                    <BadgeIcon name="fin-safe-out" size="2xs" />
                    <span>− เบิกถอนออก</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="grid gap-1">
                    <span className="text-xs font-extrabold text-[var(--fy-fg-m)]">
                      {mode === "exact"
                        ? `ยอดเงินจริงที่ต้องการตั้งใน${POCKET_NAMES[activeManagedPocket].label} (฿)`
                        : mode === "in"
                          ? "จำนวนเงินที่ต้องการเติมเข้า (฿)"
                          : "จำนวนเงินที่ต้องการเบิกถอนออก (฿)"}
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={amountStr}
                      onChange={(e) => setAmountStr(e.target.value)}
                      placeholder="กรอกจำนวนเงิน (฿)"
                      data-testid="finance-amount-input"
                      className="min-h-[46px] rounded-xl border-2 border-[var(--jg-pos-emerald)] bg-[var(--fy-card)] px-3.5 font-mono text-base font-black text-[var(--fy-fg)]"
                    />
                  </label>
                  <label className="grid gap-1">
                    <span className="text-xs font-extrabold text-[var(--fy-fg-m)]">หมายเหตุบันทึกประวัติ</span>
                    <input
                      type="text"
                      value={noteStr}
                      onChange={(e) => setNoteStr(e.target.value)}
                      placeholder="เช่น นับเซฟจริง / เติมเงินทอน / ดึงเงินสดฝากธนาคาร"
                      className="min-h-[46px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3.5 text-base sm:text-xs font-bold text-[var(--fy-fg)]"
                    />
                  </label>
                </div>

                {/* Quick Amount Chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">เลือกเร็ว:</span>
                  {[200, 500, 1000, 2000, 5000, 10000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAmountStr(String(v))}
                      className="rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 py-1 font-sans tabular-nums text-xs font-bold text-[var(--fy-fg-m)] hover:border-[var(--jg-pos-emerald)]"
                    >
                      ฿{v.toLocaleString("th-TH")}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  data-testid="finance-save-btn"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--jg-pos-emerald)] bg-[var(--jg-pos-emerald)] px-4 text-sm font-black text-[var(--fy-fg)] shadow-xs transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
                >
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <BadgeIcon name="ui-verify" size="xs" />}
                  <span>
                    {mode === "exact"
                      ? `บันทึกยอดจริง${POCKET_NAMES[activeManagedPocket].label}`
                      : mode === "in"
                        ? `ยืนยันเติมเงินเข้า${POCKET_NAMES[activeManagedPocket].label}`
                        : `ยืนยันเบิกถอนจาก${POCKET_NAMES[activeManagedPocket].label}`}
                  </span>
                </button>
              </form>

              {/* Extra Per-Pocket Self-Service Settings */}
              {tab === "cashier" && (
                <div className="grid gap-2.5 rounded-2xl border border-[var(--jg-qr-blue)] bg-[var(--jg-qr-blue-muted)]-50/60 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-black text-[var(--jg-qr-blue)]">เงินทอนตั้งต้นมาตรฐานประจำกะ</h4>
                      <p className="text-[11px] text-[var(--fy-fg-m)]">
                        ระบบจะใช้ค่านี้เป็นยอดเงินทอนตั้งต้นมาตรฐานตอนกดตัดยอดปิดกะรอบถัดไป
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {[200, 500, 1000].map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => {
                            setDefaultFloatStr(String(f));
                            void submitSaveRule({ defaultOpeningFloat: f });
                          }}
                          className={`min-h-[34px] rounded-lg border px-2.5 font-sans tabular-nums text-xs font-black ${
                            Number(defaultFloatStr) === f
                              ? "border-[var(--jg-qr-blue)] bg-[var(--jg-qr-blue-muted)]-600 text-white"
                              : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
                          }`}
                        >
                          ฿{f}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={defaultFloatStr}
                      onChange={(e) => setDefaultFloatStr(e.target.value)}
                      className="min-h-[40px] flex-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-sans tabular-nums text-base sm:text-xs font-black text-[var(--fy-fg)]"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void submitSaveRule({ defaultOpeningFloat: Number(defaultFloatStr) || 0 })}
                      className="min-h-[40px] rounded-xl bg-[var(--jg-qr-blue-muted)]-600 px-3.5 text-xs font-black text-white"
                    >
                      บันทึกค่าเงินทอน
                    </button>
                  </div>
                </div>
              )}

              {tab === "reserve" && (
                <div className="grid gap-2.5 rounded-2xl border border-[var(--jg-pos-emerald)] bg-[var(--jg-pos-emerald-muted)]-50/50 p-3.5">
                  <h4 className="text-xs font-black text-[var(--jg-pos-emerald)]">
                    ตั้งค่าสำรองทุน &amp; เวลาเริ่มนับยอดโอนลูกค้า
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        value={reserveTargetStr}
                        onChange={(e) => setReserveTargetStr(e.target.value)}
                        placeholder="เป้าหมายสำรองทุน (฿)"
                        className="min-h-[40px] flex-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-sans tabular-nums text-base sm:text-xs font-black text-[var(--fy-fg)]"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void submitSaveRule({ reserveTarget: Number(reserveTargetStr) || 0 })}
                        className="min-h-[40px] rounded-xl bg-[var(--jg-pos-emerald)] px-3 text-xs font-black text-white"
                      >
                        ตั้งเป้าสำรองทุน
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="date"
                        value={transferDateStr}
                        onChange={(e) => setTransferDateStr(e.target.value)}
                        className="min-h-[40px] flex-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 text-base sm:text-xs font-bold text-[var(--fy-fg)]"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void submitSaveRule({
                            transferSince: transferDateStr || new Date().toISOString(),
                          })
                        }
                        className="min-h-[40px] rounded-xl border border-[var(--jg-pos-emerald)] bg-[var(--fy-card)] px-3 text-xs font-black text-[var(--jg-pos-emerald)]"
                      >
                        {transferDateStr ? "ตั้งวันเริ่มนับ" : "เริ่มนับโอนตอนนี้"}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : tab === "transfer" && pockets ? (
            <form onSubmit={submitTransfer} className="grid gap-3 rounded-2xl border border-[var(--jg-pos-emerald)] bg-[var(--fy-muted)] p-4">
              <div className="flex items-center gap-2">
                <BadgeIcon name="fin-transfer" size="sm" />
                <div>
                  <h3 className="text-sm font-black text-[var(--fy-fg)]">โยกเงินระหว่าง แคชเชียร์ ↔ สำรองทุน ↔ ตู้เซฟ</h3>
                  <p className="text-xs text-[var(--fy-fg-m)]">
                    ตัดยอดจากกองต้นทางและบวกเข้ากองปลายทางพร้อมบันทึกประวัติให้อัตโนมัติทันที
                  </p>
                </div>
              </div>

              {/* 1-Tap Quick Route Presets */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { from: "counter_cash" as ManagedPocket, to: "safe" as ManagedPocket, label: "แคชเชียร์ → เข้าเซฟ" },
                  { from: "working_capital" as ManagedPocket, to: "safe" as ManagedPocket, label: "สำรองทุน → เข้าเซฟ" },
                  { from: "safe" as ManagedPocket, to: "counter_cash" as ManagedPocket, label: "เซฟ → เติมเงินทอนเก๊ะ" },
                  { from: "safe" as ManagedPocket, to: "working_capital" as ManagedPocket, label: "เซฟ → เติมสำรองทุน" },
                ].map((p) => (
                  <button
                    key={`${p.from}-${p.to}`}
                    type="button"
                    onClick={() => {
                      setFromPocket(p.from);
                      setToPocket(p.to);
                    }}
                    className={`rounded-full border px-3 py-1.5 text-xs font-extrabold transition ${
                      fromPocket === p.from && toPocket === p.to
                        ? "border-[var(--jg-pos-emerald)] bg-[var(--jg-pos-emerald)] text-[var(--fy-fg)]"
                        : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="grid gap-1">
                  <span className="text-xs font-extrabold text-[var(--fy-fg-m)]">โยกออกจาก (ต้นทาง)</span>
                  <select
                    value={fromPocket}
                    onChange={(e) => setFromPocket(e.target.value as ManagedPocket)}
                    className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base sm:text-xs font-bold text-[var(--fy-fg)]"
                  >
                    <option value="counter_cash">แคชเชียร์หน้าเก๊ะ ({baht(pockets.counterCash.available)})</option>
                    <option value="working_capital">สำรองทุน / พักทุน ({baht(pockets.workingCapital.available)})</option>
                    <option value="safe">ตู้เซฟเจ้าของ ({baht(pockets.safe?.available ?? 0)})</option>
                  </select>
                </label>

                <label className="grid gap-1">
                  <span className="text-xs font-extrabold text-[var(--fy-fg-m)]">เข้ากอง (ปลายทาง)</span>
                  <select
                    value={toPocket}
                    onChange={(e) => setToPocket(e.target.value as ManagedPocket)}
                    className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base sm:text-xs font-bold text-[var(--fy-fg)]"
                  >
                    <option value="safe">ตู้เซฟเจ้าของ ({baht(pockets.safe?.available ?? 0)})</option>
                    <option value="working_capital">สำรองทุน / พักทุน ({baht(pockets.workingCapital.available)})</option>
                    <option value="counter_cash">แคชเชียร์หน้าเก๊ะ ({baht(pockets.counterCash.available)})</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="number"
                  min={1}
                  value={transferAmtStr}
                  onChange={(e) => setTransferAmtStr(e.target.value)}
                  placeholder="จำนวนเงินที่โยก (฿)"
                  className="min-h-[46px] rounded-xl border-2 border-[var(--jg-pos-emerald)] bg-[var(--fy-card)] px-3.5 font-sans tabular-nums text-base font-black text-[var(--fy-fg)]"
                />
                <input
                  type="text"
                  value={transferNote}
                  onChange={(e) => setTransferNote(e.target.value)}
                  placeholder="หมายเหตุ (เช่น ดึงเงินสดระหว่างวันเข้าเซฟ)"
                  className="min-h-[46px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3.5 text-base sm:text-xs font-bold text-[var(--fy-fg)]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--jg-pos-emerald)] bg-[var(--jg-pos-emerald)] px-4 text-sm font-black text-[var(--fy-fg)] transition hover:brightness-105"
              >
                {busy ? <Loader2 size={16} className="animate-spin" /> : <BadgeIcon name="fin-transfer" size="xs" />}
                <span>ยืนยันโยกเงินระหว่างกอง</span>
              </button>
            </form>
          ) : tab === "setup" ? (
            <form onSubmit={submitFullSetup} className="grid gap-3 rounded-2xl border border-[var(--jg-pos-emerald)] bg-[var(--fy-muted)] p-4">
              <div className="flex items-center gap-2">
                <BadgeIcon name="fin-setup" size="sm" />
                <div>
                  <h3 className="text-sm font-black text-[var(--fy-fg)]">ตั้งต้นระบบการเงินทั้ง 3 กองในคลิกเดียว</h3>
                  <p className="text-xs text-[var(--fy-fg-m)]">
                    กำหนดยอดเงินจริงในเซฟ ยอดสำรองทุน และเงินสดในเก๊ะแคชเชียร์ได้เองทุกเมื่อ ไม่ต้องพึ่งโปรแกรมเมอร์
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <label className="grid min-w-0 gap-1 rounded-xl border border-[var(--jg-safe-gold)] bg-[var(--fy-card)] p-2.5">
                  <span className="flex items-center gap-1 text-[11px] font-extrabold text-[var(--jg-safe-gold)]">
                    <BadgeIcon name="fin-safe-edit" size="2xs" />
                    <span>1. ยอดเงินในเซฟ (฿)</span>
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={setupSafeStr}
                    onChange={(e) => setSetupSafeStr(e.target.value)}
                    className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 font-mono text-base font-black text-[var(--fy-fg)]"
                  />
                </label>

                <label className="grid min-w-0 gap-1 rounded-xl border border-[var(--jg-pos-emerald)] bg-[var(--fy-card)] p-2.5">
                  <span className="flex items-center gap-1 text-[11px] font-extrabold text-[var(--jg-pos-emerald)]">
                    <BadgeIcon name="fin-reserve" size="2xs" />
                    <span>2. ยอดสำรองทุน (฿)</span>
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={setupReserveStr}
                    onChange={(e) => setSetupReserveStr(e.target.value)}
                    className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 font-mono text-base font-black text-[var(--fy-fg)]"
                  />
                </label>

                <label className="grid min-w-0 gap-1 rounded-xl border border-[var(--jg-qr-blue)] bg-[var(--fy-card)] p-2.5">
                  <span className="flex items-center gap-1 text-[11px] font-extrabold text-[var(--jg-qr-blue)]">
                    <BadgeIcon name="fin-cashier" size="2xs" />
                    <span>3. เงินสดแคชเชียร์ (฿)</span>
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={setupCashierStr}
                    onChange={(e) => setSetupCashierStr(e.target.value)}
                    className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 font-mono text-base font-black text-[var(--fy-fg)]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="grid gap-1">
                  <span className="text-xs font-extrabold text-[var(--fy-fg-m)]">เงินทอนตั้งต้นมาตรฐานต่อกะ (฿)</span>
                  <input
                    type="number"
                    min={0}
                    value={setupFloatStr}
                    onChange={(e) => setSetupFloatStr(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base sm:text-xs font-black text-[var(--fy-fg)]"
                  />
                </label>
                <label className="grid gap-1">
                  <span className="text-xs font-extrabold text-[var(--fy-fg-m)]">เป้าหมายสำรองทุนหมุนเวียน (฿)</span>
                  <input
                    type="number"
                    min={0}
                    value={setupTargetStr}
                    onChange={(e) => setSetupTargetStr(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base sm:text-xs font-black text-[var(--fy-fg)]"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 py-2 text-xs font-bold text-[var(--fy-fg-m)]">
                <input
                  type="checkbox"
                  checked={resetTransferNow}
                  onChange={(e) => setResetTransferNow(e.target.checked)}
                  className="h-4 w-4 accent-[#00A651]"
                />
                <span>เริ่มนับยอดโอนลูกค้าใหม่ตั้งแต่วินาทีนี้เป็นต้นไป (เหมาะสำหรับวันเริ่มตั้งระบบใหม่)</span>
              </label>

              {isOwner && (
                <label className="flex items-center gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 py-2 text-xs font-bold text-[var(--fy-fg-m)]">
                  <input
                    type="checkbox"
                    checked={staffPerm}
                    onChange={(e) => setStaffPerm(e.target.checked)}
                    className="h-4 w-4 accent-[#00A651]"
                  />
                  <span>อนุญาตให้พนักงานที่ดูแลหน้าร้านปรับยอดเซฟ / สำรองทุน / แคชเชียร์จากหลังบ้านได้</span>
                </label>
              )}

              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--jg-pos-emerald)] bg-[var(--jg-pos-emerald)] px-4 text-sm font-black text-[var(--fy-fg)] shadow-xs transition hover:brightness-105"
              >
                {busy ? <Loader2 size={16} className="animate-spin" /> : <BadgeIcon name="fin-setup" size="xs" />}
                <span>บันทึกตั้งต้นระบบการเงินทั้งหมด</span>
              </button>
            </form>
          ) : null}

          {/* Recent Financial Adjustments Audit Log */}
          {pockets?.recentAdjustments && pockets.recentAdjustments.length > 0 && (
            <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-3.5">
              <h4 className="mb-2 text-xs font-black text-[var(--fy-fg)]">
                ประวัติการปรับยอด เซฟ · สำรองทุน · แคชเชียร์ ล่าสุด
              </h4>
              <ul className="grid max-h-40 gap-1.5 overflow-y-auto pr-1">
                {pockets.recentAdjustments.slice(0, 8).map((a) => {
                  const pMeta =
                    a.pocket === "safe"
                      ? POCKET_NAMES.safe
                      : a.pocket === "working_capital"
                        ? POCKET_NAMES.working_capital
                        : POCKET_NAMES.counter_cash;
                  return (
                    <li
                      key={a.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 py-1.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <BadgeIcon name={pMeta.icon} size="2xs" />
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[var(--fy-fg)]">{a.note || pMeta.label}</p>
                          <p className="truncate text-[10px] text-[var(--fy-fg-m)]">
                            {pMeta.label} · {a.staffLabel || "หน้าร้าน"} · {fmtTime(a.at)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-sans tabular-nums text-xs font-black ${
                          a.delta >= 0 ? "text-[var(--jg-pos-emerald)]" : "text-[var(--jg-danger-coral)]"
                        }`}
                      >
                        {a.delta >= 0 ? "+" : "−"}
                        {baht(Math.abs(a.delta))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
