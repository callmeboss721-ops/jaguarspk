import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, Banknote, Building2, Camera, CheckCircle2, CreditCard, Download, Loader2, Lock, PieChart as PieIcon, Plus, ScanLine, Sparkles, Trash2, TrendingUp, UserCheck, X } from "lucide-react";
import {
  EXPENSE_CATS,
  staffAddEntry,
  staffConfirmSlipMatch,
  staffDeleteEntry,
  staffLedgerSummary,
  staffSuggestSlipMatches,
  staffUpdateEntry,
  type LedgerSummary,
  type Range,
  type SlipOrderMatch,
  type SlipProductMatch,
} from "@/lib/ledger-api";
import { staffUpdateOrder } from "@/lib/ops-api";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { ocrSlip, type SlipInfo } from "@/lib/slip-ocr";
import { MIXER_PRESETS, computePocketSplit, type BatchOverviewData, type ExpensePocket, type MixerPresetKey, type SaleReceiptData } from "@/lib/batch-constants";
import { staffAdjustPocket, staffBatchOverview, staffClearAdvance, staffDeleteWithdrawal, staffQuickMixerExpense, staffRecordWithdrawal } from "@/lib/batch-api";
import { EMPTY_POCKETS, ExpensePocketPicker } from "@/components/expense-pocket-picker";
import { BatchBoilCard } from "@/components/batch-boil-card";
import { TransactionHistoryList, type TxEditPayload } from "@/components/ui/transaction-history";
import { ThaiCashBreakdownStrip } from "@/components/ui/thai-cash";
import { JaguarDonutChart } from "@/components/ui/jaguar-donut-chart";
import {
  BrandPngButton,
  BrandStatusBadge,
} from "@/components/ui/brand-locked-assets";
import { BadgeIcon } from "@/components/ui/badge-icon";

type Toast = { msg: string; error?: boolean } | null;
const baht = (n: number) => `฿${Math.round(n).toLocaleString("th-TH")}`;
const RANGES: { id: Range; label: string }[] = [
  { id: "today", label: "วันนี้" },
  { id: "7d", label: "7 วัน" },
  { id: "30d", label: "30 วัน" },
];
const POLL_MS = 15_000;

function downloadLedgerCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const str = String(v ?? "");
    return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = "\uFEFF" + [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function tm(iso: string) {
  try {
    return new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short", timeZone: "Asia/Bangkok" }).format(new Date(iso));
  } catch {
    return iso.slice(5, 16);
  }
}

export function StaffLedgerPanel({
  token,
  staffName,
  canEdit = true,
  onRequestOwnerUnlock,
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  canEdit?: boolean;
  onRequestOwnerUnlock?: () => void;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const [range, setRange] = useState<Range>("today");
  const [s, setS] = useState<LedgerSummary | null>(null);
  const [flash, setFlash] = useState(0);
  const lastVersion = useRef("");
  const inFlightRef = useRef(false);
  const reqSeqRef = useRef(0);
  const ocrInputRef = useRef<HTMLInputElement | null>(null);
  const [live, setLive] = useState(true);

  // expense form
  const [exAmt, setExAmt] = useState("");
  const [exCat, setExCat] = useState<string>(EXPENSE_CATS[0]);
  const [exNote, setExNote] = useState("");
  const [busy, setBusy] = useState(false);
  const submitLockRef = useRef(false);

  // slip + smart product matching + completed sale receipt
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrPct, setOcrPct] = useState(0);
  const [slip, setSlip] = useState<SlipInfo | null>(null);
  const [slipAmt, setSlipAmt] = useState("");
  const [slipRef, setSlipRef] = useState("");
  const [matches, setMatches] = useState<SlipOrderMatch[]>([]);
  const [prodMatches, setProdMatches] = useState<SlipProductMatch[]>([]);
  const [linkOrder, setLinkOrder] = useState<string>("");
  const [linkProduct, setLinkProduct] = useState<string>("");
  const [completedReceipt, setCompletedReceipt] = useState<SaleReceiptData | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  // expense pocket selection (1 or 2 pockets correlated with ยอดที่มี)
  const [exPocket1, setExPocket1] = useState<ExpensePocket>("counter_cash");
  const [exPocket2, setExPocket2] = useState<ExpensePocket | null>(null);
  const [exCustomP1, setExCustomP1] = useState("");
  const [topupPocket, setTopupPocket] = useState<"counter_cash" | "working_capital" | null>(null);
  const [topupAmt, setTopupAmt] = useState("");
  const [topupNote, setTopupNote] = useState("");

  // mixer presets & staff withdrawals (`เมนูพนักงานเบิก / ชื่อ x`)
  const [activeMixer, setActiveMixer] = useState<MixerPresetKey | null>(null);
  const [batchOv, setBatchOv] = useState<BatchOverviewData | null>(null);
  const [drawName, setDrawName] = useState("");
  const [drawAmt, setDrawAmt] = useState("");
  const [drawNote, setDrawNote] = useState("");
  const [drawPocket1, setDrawPocket1] = useState<ExpensePocket>("counter_cash");
  const [drawPocket2, setDrawPocket2] = useState<ExpensePocket | null>(null);
  const [drawCustomP1, setDrawCustomP1] = useState("");

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const load = useCallback(
    async (quiet = false) => {
      if (quiet && inFlightRef.current) return;
      const seq = ++reqSeqRef.current;
      inFlightRef.current = true;
      try {
        const [d, ov] = await Promise.all([
          staffLedgerSummary({ data: { token, range } }),
          staffBatchOverview({ data: { token } }).catch(() => null),
        ]);
        if (seq !== reqSeqRef.current) return;
        setLive(true);
        if (d.version !== lastVersion.current) {
          if (lastVersion.current) setFlash((f) => f + 1);
          lastVersion.current = d.version;
        }
        setS(d);
        if (ov) setBatchOv(ov);
      } catch (e) {
        if (seq !== reqSeqRef.current) return;
        setLive(false);
        if (!quiet) onError(e);
      } finally {
        if (seq === reqSeqRef.current) inFlightRef.current = false;
      }
    },
    [token, range, onError],
  );

  useEffect(() => {
    lastVersion.current = "";
    void load();
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(true);
    }, POLL_MS);
    const onVis = () => {
      if (document.visibilityState === "visible") void load(true);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  // Auto-suggest matching orders & products whenever slip amount changes
  useEffect(() => {
    const amt = Number(slipAmt);
    if (!slip || !(amt > 0) || !canEdit) {
      setMatches([]);
      setProdMatches([]);
      return;
    }
    const id = window.setTimeout(() => {
      void staffSuggestSlipMatches({ data: { token, amount: amt } })
        .then((res) => {
          setMatches(res.orders);
          setProdMatches(res.products);
        })
        .catch(() => {
          setMatches([]);
          setProdMatches([]);
        });
    }, 180);
    return () => window.clearTimeout(id);
  }, [slip, slipAmt, token, canEdit]);

  const pockets = s?.pockets ?? EMPTY_POCKETS;

  const submitTopup = async () => {
    if (!topupPocket || submitLockRef.current) return;
    const amt = Number(topupAmt);
    if (!(amt > 0)) return;
    submitLockRef.current = true;
    unlockSfx();
    setBusy(true);
    try {
      await staffAdjustPocket({
        data: {
          token,
          pocket: topupPocket,
          delta: amt,
          note: topupNote.trim() || (topupPocket === "counter_cash" ? "เติมเงินทอนหน้าเคาน์เตอร์" : "เติมเงินพักทุนหมุนเวียน"),
          staffLabel: staffName || undefined,
        },
      });
      playSfx("save");
      setToast({
        msg: `เติม${topupPocket === "counter_cash" ? "สดหน้าเคาน์เตอร์" : "เงินพักทุน"} +${baht(amt)} แล้ว`,
      });
      setTopupPocket(null);
      setTopupAmt("");
      setTopupNote("");
      await load(true);
    } catch (e) {
      playSfx("error");
      onError(e);
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  };

  const clearAdvanceFrom = async (payFromPocket: "counter_cash" | "working_capital") => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    unlockSfx();
    setBusy(true);
    try {
      const r = await staffClearAdvance({
        data: { token, payFromPocket, staffLabel: staffName || undefined },
      });
      playSfx("save");
      setToast({
        msg: `เคลียร์คืนยอดสำรองจ่าย ${baht(r.cleared)} จาก${payFromPocket === "counter_cash" ? "สดหน้าเคาน์เตอร์" : "เงินพักทุน"} แล้ว`,
      });
      await load(true);
    } catch (e) {
      playSfx("error");
      onError(e);
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  };

  const addExpense = async () => {
    if (submitLockRef.current) return;
    const amt = Number(exAmt);
    const split = computePocketSplit(amt, exPocket1, exPocket2, pockets, exCustomP1.trim() !== "" ? Number(exCustomP1) : null);
    if (!split.isValid) {
      playSfx("error");
      setToast({ msg: `ยอดเงินในส่วนที่เลือกไม่พอจ่าย (ขาด ${baht(split.shortfall)}) กรุณาเลือกจ่ายผสม 2 ส่วน หรือใช้ สำรองจ่าย`, error: true });
      return;
    }
    submitLockRef.current = true;
    unlockSfx();
    setBusy(true);
    try {
      await staffAddEntry({
        data: {
          token,
          kind: "expense",
          amount: amt,
          category: exCat,
          note: exNote,
          staffLabel: staffName || undefined,
          pocket: split.pocket1,
          pocketAmount: split.pocket1Amount,
          pocket2: split.pocket2,
          pocket2Amount: split.pocket2Amount,
        },
      });
      setExAmt("");
      setExNote("");
      setExCustomP1("");
      setExPocket2(null);
      playSfx("save");
      setToast({ msg: "บันทึกรายจ่ายและหักยอดตามส่วนที่เลือกแล้ว" });
      await load(true);
    } catch (e) {
      playSfx("error");
      onError(e);
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  };

  const quickMixer = async (presetKey: MixerPresetKey, qty: number) => {
    if (submitLockRef.current) return;
    const mp = MIXER_PRESETS.find((x) => x.key === presetKey);
    const amt = (mp?.unitPrice ?? 0) * qty;
    const split = computePocketSplit(amt, exPocket1, exPocket2, pockets, exCustomP1.trim() !== "" ? Number(exCustomP1) : null);
    if (!split.isValid) {
      setExAmt(String(amt));
      setExNote(mp ? `${mp.label} ${mp.unitPrice}฿×${qty}${mp.unit}` : "");
      playSfx("error");
      setToast({ msg: `ยอดในกระเป๋าที่เลือกไม่พอ (ขาด ${baht(split.shortfall)}) — กรุณาเลือกจ่ายผสม 2 ส่วนด้านล่าง`, error: true });
      return;
    }
    submitLockRef.current = true;
    unlockSfx();
    setBusy(true);
    try {
      const r = await staffQuickMixerExpense({
        data: {
          token,
          presetKey,
          qty,
          staffLabel: staffName || undefined,
          pocket: split.pocket1,
          pocketAmount: split.pocket1Amount,
          pocket2: split.pocket2,
          pocket2Amount: split.pocket2Amount,
        },
      });
      playSfx("save");
      setToast({ msg: `บันทึก ${r.desc} (${baht(r.amount)} · ${r.pocketLabel}) แล้ว` });
      setActiveMixer(null);
      await load(true);
    } catch (e) {
      playSfx("error");
      onError(e);
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  };

  const submitWithdrawal = async () => {
    if (submitLockRef.current) return;
    const emp = drawName.trim();
    const amt = Number(drawAmt);
    if (!emp) {
      playSfx("error");
      setToast({ msg: "กรุณาระบุชื่อพนักงานที่เบิก", error: true });
      return;
    }
    if (!(amt > 0)) {
      playSfx("error");
      setToast({ msg: "กรุณาระบุยอดเงินเบิก", error: true });
      return;
    }
    const split = computePocketSplit(amt, drawPocket1, drawPocket2, pockets, drawCustomP1.trim() !== "" ? Number(drawCustomP1) : null);
    if (!split.isValid) {
      playSfx("error");
      setToast({ msg: `ยอดเงินในส่วนที่เลือกไม่พอเบิก (ขาด ${baht(split.shortfall)}) กรุณาเลือกจ่ายผสม 2 ส่วน หรือ สำรองจ่าย`, error: true });
      return;
    }
    submitLockRef.current = true;
    unlockSfx();
    setBusy(true);
    try {
      const res = await staffRecordWithdrawal({
        data: {
          token,
          employeeName: emp,
          amount: amt,
          note: drawNote.trim() || undefined,
          staffLabel: staffName || undefined,
          pocket: split.pocket1,
          pocketAmount: split.pocket1Amount,
          pocket2: split.pocket2,
          pocket2Amount: split.pocket2Amount,
        },
      });
      playSfx("save");
      setToast({
        msg: `บันทึก "${emp}" เบิก ${baht(amt)} (${res.pocketLabel}) แล้ว · เดือนนี้รวม ${baht(res.monthTotal)}`,
      });
      setDrawAmt("");
      setDrawNote("");
      setDrawCustomP1("");
      setDrawPocket2(null);
      await load(true);
    } catch (e) {
      playSfx("error");
      onError(e);
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    unlockSfx();
    playSfx("tap");
    setSlip(null);
    setMatches([]);
    setProdMatches([]);
    setLinkOrder("");
    setLinkProduct("");
    setCompletedReceipt(null);
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setOcrBusy(true);
    setOcrPct(0);
    try {
      const info = await ocrSlip(file, setOcrPct);
      setSlip(info);
      setSlipAmt(info.amount != null ? String(info.amount) : "");
      setSlipRef(info.ref ?? "");
      if (info.amount) {
        playSfx("stamp");
        const res = await staffSuggestSlipMatches({ data: { token, amount: info.amount } }).catch(() => ({ orders: [], products: [] }));
        setMatches(res.orders);
        setProdMatches(res.products);
      } else {
        playSfx("error");
        setToast({ msg: "อ่านยอดไม่ชัด กรุณากรอกยอดเพื่อแนะนำสินค้าที่ตรงกัน", error: true });
      }
    } catch (e) {
      playSfx("error");
      setToast({ msg: `อ่านสลิปไม่สำเร็จ: ${e instanceof Error ? e.message : "ลองถ่ายใหม่"}`, error: true });
      setSlip({ amount: null, ref: null, bank: null, dateIso: null, raw: "" });
    } finally {
      setOcrBusy(false);
    }
  };

  const confirmSlip = async (overrideOrder?: string, overrideProduct?: string) => {
    if (!slip || submitLockRef.current) return;
    submitLockRef.current = true;
    unlockSfx();
    const ord = overrideOrder ?? linkOrder;
    const prod = overrideProduct ?? linkProduct;
    setBusy(true);
    try {
      if (ord || prod) {
        const res = await staffConfirmSlipMatch({
          data: {
            token,
            amount: Number(slipAmt),
            orderCode: ord || undefined,
            productCode: !ord && prod ? prod : undefined,
            staffLabel: staffName || "เจ้าของร้าน",
            slip: { ref: slipRef || null, bank: slip.bank, at: slip.dateIso },
          },
        });
        setCompletedReceipt(res.receipt);
        playSfx("cashier");
        setToast({ msg: `ยืนยันออเดอร์ ${res.receipt.orderCode} (+${baht(res.receipt.incomeAmount)}) เสร็จสิ้น!` });
      } else {
        await staffAddEntry({
          data: {
            token,
            kind: "income",
            amount: Number(slipAmt),
            method: "transfer",
            category: "ลูกค้าโอน",
            staffLabel: staffName || undefined,
            slip: { ref: slipRef || null, bank: slip.bank, at: slip.dateIso },
          },
        });
        playSfx("cashier");
        setToast({ msg: "บันทึกรายรับจากสลิปแล้ว" });
      }
      setSlip(null);
      setPreview(null);
      setMatches([]);
      setProdMatches([]);
      setLinkOrder("");
      setLinkProduct("");
      await load(true);
    } catch (e) {
      onError(e);
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  };

  const clearSlip = () => {
    unlockSfx();
    playSfx("tap");
    setSlip(null);
    setMatches([]);
    setProdMatches([]);
    setLinkOrder("");
    setLinkProduct("");
    setSlipAmt("");
    setSlipRef("");
    setPreview(null);
  };

  const exportLedgerCsv = () => {
    const feed = s?.feed ?? [];
    if (feed.length === 0) return;
    unlockSfx();
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
    downloadLedgerCsv(
      `jaguarspk-ledger-${range}-${day}.csv`,
      ["วันเวลา", "ประเภท", "รายการ/หมวดหมู่", "จำนวนเงิน (บาท)", "แหล่งที่มา", "รายละเอียด", "รหัสอ้างอิง"],
      feed.map((row) => [
        row.at,
        row.kind === "income" ? "รายรับ" : "รายจ่าย",
        row.label,
        row.amount,
        row.src,
        row.sub,
        row.key,
      ]),
    );
    playSfx("export");
    setToast({ msg: `ส่งออกบัญชี ${feed.length} รายการเรียบร้อย` });
  };

  const maxBar = Math.max(1, ...(s?.days.map((d) => Math.max(d.income, d.expense)) ?? [1]));

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" data-panel="ledger">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex shrink-0 gap-1.5">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setRange(r.id);
              }}
              className={`min-h-[42px] rounded-xl border px-3.5 text-xs font-extrabold whitespace-nowrap transition ${
                range === r.id
                  ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                  : "border-[var(--fy-border)] bg-[#111D16] text-[#94A3B8] hover:text-white"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            id="ledger-export-csv"
            disabled={!s?.feed?.length}
            aria-label="ส่งออกบัญชีรายรับรายจ่าย CSV"
            onClick={exportLedgerCsv}
            className="jg-clean-btn !min-h-[42px] px-3.5 !text-xs disabled:opacity-45"
          >
            <BadgeIcon name="ui-export" size="xs" />
            <span>ส่งออก CSV</span>
          </button>
          <span className={`led-live whitespace-nowrap ${live ? "" : "is-off"}`}>
            <i />
            {live ? "สด · อัปเดตอัตโนมัติ" : "ขาดการเชื่อมต่อ"}
          </span>
        </div>
      </div>

      <div key={flash} className="led-kpis">
        <div className="led-kpi is-in"><BadgeIcon name="ui-ledger" size="xs" /><span>รายรับ</span><b className="!text-[#00A651]">{baht(s?.income ?? 0)}</b><small>{s?.orderCount ?? 0} ออเดอร์</small></div>
        <div className="led-kpi is-out"><ArrowUpCircle size={18} /><span>รายจ่าย</span><b>{baht(s?.expense ?? 0)}</b><small>{s?.expenseByCat[0] ? `สูงสุด ${s.expenseByCat[0].cat}` : "—"}</small></div>
        <div className={`led-kpi is-net ${(s?.net ?? 0) < 0 ? "is-neg" : ""}`}><TrendingUp size={18} /><span>คงเหลือสุทธิ</span><b className={(s?.net ?? 0) >= 0 ? "!text-[#FFC400]" : ""}>{baht(s?.net ?? 0)}</b><small>เงินสด {baht(s?.incomeByMethod.cash ?? 0)} · โอน {baht(s?.incomeByMethod.qr ?? 0)}</small></div>
      </div>

      {/* ── 3-Pocket Live Wallet Bar (`สดหน้าเคาน์เตอร์` / `เงินพักทุน` / `สำรองจ่าย`) ── */}
      <section className="fy-card grid gap-3 p-4" id="expense-pockets-bar">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-extrabold text-white">
            กระเป๋าเงินรายจ่าย 3 ส่วน (สัมพันธ์ตามยอดที่มีจริง)
          </p>
          <span className="text-[11px] font-bold text-[#94A3B8]">
            เลือกจ่ายจากกระเป๋าเดียว หรือจ่ายผสม 2 ส่วนในบิลเดียวกัน
          </span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {/* Pocket 1: สดหน้าเคาน์เตอร์ */}
          <div className="rounded-2xl border border-[#00A651]/35 bg-[#0D1F10] p-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#A6FF00]">
                <Banknote size={14} /> สดหน้าเคาน์เตอร์
              </span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setTopupPocket(topupPocket === "counter_cash" ? null : "counter_cash");
                    setTopupAmt("500");
                  }}
                  className="inline-flex items-center gap-0.5 rounded-lg border border-[#00A651]/50 bg-[#00A651]/20 px-2 py-0.5 text-[10px] font-bold text-[#A6FF00]"
                >
                  <Plus size={10} /> เงินทอน/เติมเก๊ะ
                </button>
              )}
            </div>
            <p className="mt-1 font-mono text-2xl font-black tabular-nums text-[#00A651]">
              {baht(pockets.counterCash.available)}
            </p>
            <p className="mt-0.5 text-[11px] tabular-nums text-[#94A3B8]">
              รับสด {baht(pockets.counterCash.todayCashIn)} · เงินทอน {baht(pockets.counterCash.openingFloat)} · ใช้ไป {baht(pockets.counterCash.todaySpent)}
            </p>
          </div>

          {/* Pocket 2: เงินพักทุน */}
          <div className="rounded-2xl border border-[#FFC400]/30 bg-[#060B08] p-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#FFC400]">
                <Building2 size={14} /> เงินพักทุน
              </span>
              {canEdit && (
                <button
                  type="button"
                  id="topup-working-capital-btn"
                  onClick={() => {
                    setTopupPocket(topupPocket === "working_capital" ? null : "working_capital");
                    setTopupAmt("1000");
                  }}
                  className="inline-flex items-center gap-0.5 rounded-lg border border-[#FFC400]/40 bg-[#FFC400]/12 px-2 py-0.5 text-[10px] font-bold text-[#FFC400]"
                >
                  <Plus size={10} /> เติมเงินพักทุน
                </button>
              )}
            </div>
            <p className="mt-1 font-mono text-2xl font-black tabular-nums text-[#FFC400]">
              {baht(pockets.workingCapital.available)}
            </p>
            <p className="mt-0.5 text-[11px] tabular-nums text-[#94A3B8]">
              เติมไว้รวม {baht(pockets.workingCapital.totalFunded)} · ใช้ไป {baht(pockets.workingCapital.totalSpent)}
            </p>
          </div>

          {/* Pocket 3: สำรองจ่าย */}
          <div className="rounded-2xl border border-[#38BDF8]/30 bg-[#060B08] p-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#38BDF8]">
                <CreditCard size={14} /> สำรองจ่าย (รอคืน)
              </span>
              {canEdit && pockets.advance.pendingReimburse > 0 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={busy || pockets.counterCash.available < pockets.advance.pendingReimburse}
                    onClick={() => void clearAdvanceFrom("counter_cash")}
                    className="rounded-lg bg-[#00A651] px-1.5 py-0.5 text-[10px] font-bold text-white disabled:opacity-35"
                    title="เคลียร์คืนจากสดหน้าเคาน์เตอร์"
                  >
                    คืนจากสด
                  </button>
                  <button
                    type="button"
                    disabled={busy || pockets.workingCapital.available < pockets.advance.pendingReimburse}
                    onClick={() => void clearAdvanceFrom("working_capital")}
                    className="rounded-lg bg-[#FFC400] px-1.5 py-0.5 text-[10px] font-bold text-[#050816] disabled:opacity-35"
                    title="เคลียร์คืนจากเงินพักทุน"
                  >
                    คืนจากพักทุน
                  </button>
                </div>
              )}
            </div>
            <p className="mt-1 font-mono text-2xl font-black tabular-nums text-[#38BDF8]">
              {baht(pockets.advance.pendingReimburse)}
            </p>
            <p className="mt-0.5 text-[11px] tabular-nums text-[#94A3B8]">
              วันนี้สำรอง {baht(pockets.advance.todayAdvance)} · เคลียร์คืนแล้ว {baht(pockets.advance.clearedTotal)}
            </p>
          </div>
        </div>

        {/* Inline Top-Up Drawer for เงินพักทุน / เงินทอนหน้าเคาน์เตอร์ */}
        {canEdit && topupPocket && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitTopup();
            }}
            className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#00A651]/35 bg-[#060B08] p-3 text-xs"
          >
            <span className="font-extrabold text-white">
              {topupPocket === "counter_cash" ? "เติมเงินทอน/เก๊ะสดหน้าเคาน์เตอร์" : "เติมเงินพักทุนหมุนเวียน"}:
            </span>
            <input
              type="number"
              min={1}
              value={topupAmt}
              onChange={(e) => setTopupAmt(e.target.value)}
              placeholder="ยอด ฿"
              className="min-h-10 w-28 rounded-xl border border-[var(--fy-border)] bg-[#0C1510] px-2.5 font-mono text-base font-bold text-[#FFC400] sm:text-xs"
              required
            />
            {[500, 1000, 2000, 5000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setTopupAmt(String(v))}
                className={`rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-bold transition ${
                  topupAmt === String(v)
                    ? "border-[#FFC400] bg-[#FFC400] text-[#050816]"
                    : "border-[var(--fy-border)] bg-[#111D16] text-white"
                }`}
              >
                ฿{v.toLocaleString()}
              </button>
            ))}
            <input
              type="text"
              value={topupNote}
              onChange={(e) => setTopupNote(e.target.value)}
              placeholder="หมายเหตุ"
              className="min-h-10 flex-1 rounded-xl border border-[var(--fy-border)] bg-[#0C1510] px-2.5 text-base text-white sm:w-40 sm:text-xs"
            />
            <button
              type="submit"
              disabled={busy || !(Number(topupAmt) > 0)}
              className="inline-flex min-h-10 items-center rounded-xl bg-[#A6FF00] px-3.5 text-xs font-extrabold text-[#050816]"
            >
              ยืนยันเติมยอด
            </button>
            <button type="button" onClick={() => setTopupPocket(null)} className="jg-clean-btn !min-h-10 px-3 !text-xs">
              ยกเลิก
            </button>
          </form>
        )}
      </section>

      {!canEdit ? (
        <div
          className="fy-card flex flex-wrap items-center justify-between gap-2 border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200"
          id="ledger-readonly-banner"
        >
          <span className="inline-flex items-center gap-1.5 font-extrabold">
            <Lock size={14} /> โหมดพนักงาน: ดูสรุปบัญชีและรายการธุรกรรมได้ครบทุกจุด
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[var(--fy-fg-m)]">เพิ่ม/แก้ไขบัญชีเฉพาะเจ้าของร้าน</span>
            {onRequestOwnerUnlock && (
              <BrandPngButton
                id="ledger-enable-write-btn"
                asset="enable-write"
                size="xs"
                ariaLabel="ปลดล็อกสิทธิ์เจ้าของร้าน (ENABLE WRITE)"
                onClick={onRequestOwnerUnlock}
              />
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-2">
          {/* Slip Income Calculation + Smart Product Matching + Completed Receipt Card */}
          <section className="led-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3>
                <ScanLine size={16} className="text-emerald-600 dark:text-emerald-400" /> สแกนสลิป & แนะนำจับคู่สินค้า
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <BrandPngButton
                  id="ledger-ocr-slip-btn"
                  asset="ocr-slip"
                  size="xs"
                  loading={ocrBusy}
                  ariaLabel="เลือกรูปสลิปเพื่อตรวจสลิป OCR"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    ocrInputRef.current?.click();
                  }}
                />
                {!slip && (
                  <button
                    type="button"
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      setSlip({ amount: 50, ref: null, bank: "PromptPay", dateIso: new Date().toISOString(), raw: "" });
                    }}
                    className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
                  >
                    กรอกยอดเอง
                  </button>
                )}
              </div>
            </div>
            <label className="led-drop mt-2">
              {ocrBusy ? <Loader2 className="animate-spin" size={22} /> : <Camera size={22} />}
              <span>{ocrBusy ? `กำลังอ่านสลิป ${Math.round(ocrPct * 100)}%` : "ถ่าย/เลือกรูปสลิป (คำนวณรายรับ & จับคู่สินค้าอัตโนมัติ)"}</span>
              <input
                ref={ocrInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                disabled={ocrBusy}
                onChange={(e) => {
                  void onFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>

            {completedReceipt && (
              <div className="mt-3 rounded-2xl border-2 border-emerald-500/60 bg-gradient-to-br from-emerald-950 via-[#07180f] to-[#050b08] p-3.5 text-white shadow-lg" id="completed-sale-card">
                <div className="flex items-center justify-between gap-2 border-b border-amber-400/25 pb-2">
                  <div>
                    <p className="font-mono text-xs font-bold text-amber-300">ออเดอร์ {completedReceipt.orderCode}</p>
                    <p className="text-lg font-black text-emerald-400">รายรับ +{baht(completedReceipt.incomeAmount)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <BrandStatusBadge kind="paid" size="xs" />
                    <button type="button" onClick={() => setCompletedReceipt(null)} className="rounded-lg p-1 text-white/60 hover:text-white">
                      <X size={14} />
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-3">
                  {completedReceipt.productImage && (
                    <img
                      src={completedReceipt.productImage}
                      alt={completedReceipt.productName}
                      className="size-16 shrink-0 rounded-xl border border-amber-400/60 object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-amber-300">สินค้าที่ขาย</p>
                    <p className="truncate text-sm font-extrabold text-white">{completedReceipt.productSummary}</p>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[11px]">
                      <div className="rounded-lg bg-white/8 px-2 py-1">
                        <span className="text-white/60">ทำรายการโดย:</span> <b className="text-amber-300">{completedReceipt.staffName}</b>
                      </div>
                      <div className="rounded-lg bg-white/8 px-2 py-1">
                        <span className="text-white/60">วันที่:</span> <b>{completedReceipt.dateText}</b>
                      </div>
                      <div className="rounded-lg bg-white/8 px-2 py-1">
                        <span className="text-white/60">คงเหลือ:</span> <b className="text-emerald-300">{completedReceipt.remainingText}</b>
                      </div>
                      <div className="rounded-lg bg-white/8 px-2 py-1">
                        <span className="text-white/60">ขายแล้ววันนี้:</span> <b className="text-amber-200">{completedReceipt.soldTodayText}</b>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {slip && (
              <div className="led-slip">
                {preview && <img src={preview} alt="สลิป" decoding="async" className="led-slip-img" />}
                <div className="grid flex-1 gap-2">
                  <p className="text-xs text-[var(--fy-fg-m)]">
                    {slip.bank ?? "สลิปโอนเข้า"}
                    {slip.dateIso ? ` · ${tm(slip.dateIso)}` : ""} — ตรวจยอดและเลือกสินค้า
                  </p>
                  <label>
                    คำนวณรายรับ ฿
                    <input
                      inputMode="decimal"
                      value={slipAmt}
                      onChange={(e) => setSlipAmt(e.target.value.replace(/[^\d.]/g, ""))}
                      className="min-h-[44px] text-base sm:text-sm"
                    />
                  </label>
                  <label>
                    เลขอ้างอิง (กันบันทึกซ้ำ)
                    <input
                      value={slipRef}
                      onChange={(e) => setSlipRef(e.target.value.toUpperCase())}
                      className="min-h-[44px] text-base sm:text-sm"
                    />
                  </label>

                  {matches.length > 0 && (
                    <div className="grid gap-1">
                      <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        พบออเดอร์ยอดตรงกัน — กดเพื่อยืนยัน
                      </p>
                      {matches.map((m) => (
                        <button
                          key={m.code}
                          type="button"
                          className={`led-match !min-h-[44px] py-2 ${linkOrder === m.code ? "is-on" : ""}`}
                          onClick={() => {
                            unlockSfx();
                            playSfx("tap");
                            setLinkOrder(linkOrder === m.code ? "" : m.code);
                            setLinkProduct("");
                          }}
                        >
                          {linkOrder === m.code && <CheckCircle2 size={14} />} {m.code} · {baht(m.total)} {m.summary ? `(${m.summary})` : ""} · {tm(m.at)}
                        </button>
                      ))}
                    </div>
                  )}

                  {prodMatches.length > 0 && (
                    <div className="grid gap-1.5">
                      <p className="flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                        <Sparkles size={13} /> แนะนำจับคู่สินค้าที่ตรงกับสลิป {slipAmt ? baht(Number(slipAmt)) : ""}:
                      </p>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {prodMatches.map((pm) => {
                          const on = linkProduct === pm.code && !linkOrder;
                          return (
                            <button
                              key={pm.code}
                              type="button"
                              onClick={() => {
                                unlockSfx();
                                playSfx("tap");
                                setLinkOrder("");
                                setLinkProduct(on ? "" : pm.code);
                              }}
                              className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-bold transition ${
                                on
                                  ? "border-emerald-600 bg-emerald-600 text-white"
                                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg)] hover:border-emerald-500/50"
                              }`}
                            >
                              {pm.image && (
                                <img src={pm.image} alt={pm.shortLabel} decoding="async" className="size-8 shrink-0 rounded-lg object-cover" />
                              )}
                              <span className="min-w-0 flex-1 truncate">{pm.shortLabel}</span>
                              <span className="shrink-0 font-mono text-[11px]">{baht(pm.total)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      className="led-chip !min-h-[44px] px-3.5 inline-flex items-center gap-1"
                      onClick={clearSlip}
                    >
                      <X size={14} /> ล้าง
                    </button>
                    <button
                      type="button"
                      className="led-save flex-1"
                      disabled={busy || !(Number(slipAmt) > 0)}
                      onClick={() => void confirmSlip()}
                    >
                      {busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}{" "}
                      {linkOrder
                        ? `ยืนยันออเดอร์ ${linkOrder}`
                        : linkProduct
                          ? "ยืนยันสินค้า & ออกการ์ดเสร็จสิ้น"
                          : "บันทึกเป็นรายรับสลิป"}
                    </button>
                  </div>
                </div>
              </div>
            )}
            <p className="mt-2 text-[11px] text-[var(--fy-fg-m)]">
              อ่านบนเครื่องเอง ไม่ส่งรูปออกนอกร้าน · แนะนำสินค้าตรงยอดสลิปอัตโนมัติ · สลิปซ้ำจะถูกกันอัตโนมัติ
            </p>
          </section>

          {/* ── Expense + Quick Mixers & Ice Presets ── */}
          <section className="led-card">
            <h3 className="flex items-center gap-2">
              <BadgeIcon name="raw-syrup" size="sm" /> บันทึกรายจ่าย &amp; มิกเซอร์ด่วน
            </h3>

            {/* 1-tap Mixer & Ice Preset Bar */}
            <div className="mt-2.5 rounded-2xl border border-[#FFC400]/30 bg-[#060B08] p-3">
              <p className="mb-2 text-[11px] font-extrabold text-[#FFC400]">
                ปุ่มด่วนมิกเซอร์ &amp; น้ำแข็ง (กดเลือกจำนวน จ่ายทันที):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {MIXER_PRESETS.map((mp) => {
                  const on = activeMixer === mp.key;
                  return (
                    <button
                      key={mp.key}
                      type="button"
                      id={`mixer-preset-${mp.key}`}
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        setActiveMixer(on ? null : mp.key);
                      }}
                      className={`min-h-[38px] rounded-xl border px-3 py-1 text-[11px] font-bold transition ${
                        on
                          ? "border-[#FFC400] bg-[#FFC400] text-[#050816]"
                          : "border-[var(--fy-border)] bg-[#111D16] text-white hover:border-[#FFC400]/55"
                      }`}
                    >
                      {mp.label} ({mp.unitPrice}฿×{mp.unit})
                    </button>
                  );
                })}
              </div>
              {activeMixer && (() => {
                const mp = MIXER_PRESETS.find((x) => x.key === activeMixer);
                if (!mp) return null;
                return (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2.5">
                    <span className="text-[11px] font-bold text-[#94A3B8]">เลือกจำนวน {mp.label}:</span>
                    {mp.quickQtys.map((q) => (
                      <button
                        key={q}
                        type="button"
                        disabled={busy}
                        onClick={() => void quickMixer(mp.key, q)}
                        className="min-h-[36px] rounded-lg border border-[#00A651]/50 bg-[#00A651]/20 px-3 py-1 font-mono text-[11px] font-extrabold text-[#A6FF00] transition hover:bg-[#A6FF00] hover:text-[#050816]"
                      >
                        ×{q}{mp.unit} ({baht(q * mp.unitPrice)})
                      </button>
                    ))}
                  </div>
                );
              })()}
            </div>

            <form
              className="mt-3.5 grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void addExpense();
              }}
            >
              <div className="flex flex-wrap gap-1.5">
                {EXPENSE_CATS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`min-h-[40px] rounded-xl border px-3.5 text-xs font-extrabold transition ${
                      exCat === c
                        ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                        : "border-[var(--fy-border)] bg-[#111D16] text-[#94A3B8] hover:text-white"
                    }`}
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      setExCat(c);
                    }}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <label>
                1. จำนวนเงินที่ใช้จ่าย ฿
                <input
                  inputMode="decimal"
                  value={exAmt}
                  onChange={(e) => setExAmt(e.target.value.replace(/[^\d.]/g, ""))}
                  placeholder="0"
                  required
                  className="min-h-[44px] text-base sm:text-sm"
                />
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[50, 100, 300, 500, 1000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      setExAmt(String((Number(exAmt) || 0) + v));
                    }}
                    className="min-h-[42px] min-w-[44px] rounded-xl border border-[#FFC400]/35 bg-[#111D16] px-3 py-2 font-mono text-xs font-bold text-[#FFC400] transition hover:border-[#FFC400] active:scale-95"
                  >
                    +{v}
                  </button>
                ))}
              </div>
              <ExpensePocketPicker
                amount={Number(exAmt) || 0}
                balances={pockets}
                pocket1={exPocket1}
                pocket2={exPocket2}
                customP1={exCustomP1}
                onChange={(next) => {
                  setExPocket1(next.pocket1);
                  setExPocket2(next.pocket2);
                  setExCustomP1(next.customP1);
                }}
              />
              <label>
                รายละเอียด
                <input
                  value={exNote}
                  onChange={(e) => setExNote(e.target.value)}
                  placeholder="เช่น น้ำแข็ง 2 กระสอบ / ซื้อขวด"
                  maxLength={120}
                  className="min-h-[44px] text-base sm:text-sm"
                />
              </label>
              <button
                id="ledger-log-expense-submit"
                type="submit"
                disabled={busy || !(Number(exAmt) > 0)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-[0.99] disabled:opacity-45"
              >
                {busy ? <Loader2 size={15} className="animate-spin" /> : <BadgeIcon name="ui-verify" size="xs" />}
                <span>บันทึกรายจ่ายทันที</span>
              </button>
            </form>
          </section>
        </div>
      )}

      {/* ── เมนูพนักงานเบิก / ชื่อ x ── */}
      {canEdit && (
        <section className="led-card" id="staff-withdrawal-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2">
              <BadgeIcon name="ui-shift" size="sm" /> เมนูพนักงานเบิก (ระบุชื่อพนักงาน)
            </h3>
            <span className="text-[11px] font-bold text-[#94A3B8]">ลงบัญชีรายจ่ายหมวด &ldquo;พนักงานเบิก&rdquo; + หักตามส่วนเงินที่เลือก</span>
          </div>
          <div className="mt-3.5 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void submitWithdrawal();
              }}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#94A3B8]">ชื่อที่เบิกบ่อย:</span>
                {[...new Set([...(batchOv?.employeeTotals.map((e) => e.employeeName) ?? []), "บอส", "แบงค์", "เอ็ม", "บอย"])]
                  .slice(0, 6)
                  .map((nm) => (
                    <button
                      key={nm}
                      type="button"
                      onClick={() => setDrawName(nm)}
                      className={`min-h-[34px] rounded-xl border px-3 text-xs font-extrabold transition ${
                        drawName === nm
                          ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                          : "border-[var(--fy-border)] bg-[#111D16] text-white hover:border-[#00A651]/60"
                      }`}
                    >
                      {nm}
                    </button>
                  ))}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label>
                  ชื่อพนักงาน (ชื่อ x)
                  <input
                    id="withdraw-emp-name"
                    value={drawName}
                    onChange={(e) => setDrawName(e.target.value)}
                    placeholder="เช่น บอย / เอ็ม"
                    maxLength={40}
                    className="min-h-[44px] text-base sm:text-sm"
                  />
                </label>
                <label>
                  ยอดเบิก ฿
                  <input
                    id="withdraw-amount"
                    inputMode="decimal"
                    value={drawAmt}
                    onChange={(e) => setDrawAmt(e.target.value.replace(/[^\d.]/g, ""))}
                    placeholder="0"
                    className="min-h-[44px] text-base sm:text-sm"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[100, 200, 300, 500, 1000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setDrawAmt(String(v))}
                    className={`min-h-[38px] rounded-xl border px-3 py-1.5 font-mono text-xs font-extrabold transition ${
                      drawAmt === String(v)
                        ? "border-[#FFC400] bg-[#FFC400] text-[#050816]"
                        : "border-[var(--fy-border)] bg-[#111D16] text-[#FFC400]"
                    }`}
                  >
                    ฿{v}
                  </button>
                ))}
              </div>
              <ExpensePocketPicker
                compact
                amount={Number(drawAmt) || 0}
                balances={pockets}
                pocket1={drawPocket1}
                pocket2={drawPocket2}
                customP1={drawCustomP1}
                onChange={(next) => {
                  setDrawPocket1(next.pocket1);
                  setDrawPocket2(next.pocket2);
                  setDrawCustomP1(next.customP1);
                }}
              />
              <label>
                หมายเหตุการเบิก (ถ้ามี)
                <input
                  value={drawNote}
                  onChange={(e) => setDrawNote(e.target.value)}
                  placeholder="เช่น เบิกล่วงหน้า / ค่าข้าว"
                  maxLength={100}
                  className="min-h-[44px] text-base sm:text-sm"
                />
              </label>
              <button
                type="submit"
                id="withdraw-submit-btn"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816] transition hover:brightness-105 disabled:opacity-45"
                disabled={busy || !drawName.trim() || !(Number(drawAmt) > 0)}
              >
                {busy ? <Loader2 size={15} className="animate-spin" /> : <BadgeIcon name="ui-verify" size="xs" />}
                <span>บันทึกพนักงานเบิก</span>
              </button>
            </form>

            {/* Per-employee totals + recent withdrawals */}
            <div className="grid content-start gap-2.5 rounded-2xl border border-[var(--fy-border)] bg-[#060B08] p-3.5">
              <p className="text-xs font-extrabold text-white">สรุปยอดเบิกรายคน (เดือนนี้)</p>
              {!batchOv?.employeeTotals.length ? (
                <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
                  <img
                    src="/brand/mascot/3064.png"
                    alt="ยังไม่มีรายการเบิก"
                    className="h-16 w-16 object-contain opacity-90"
                  />
                  <p className="text-xs text-[#94A3B8]">ยังไม่มีรายจ่ายหรือประวัติพนักงานเบิก</p>
                </div>
              ) : (
                <div className="grid gap-1.5">
                  {batchOv.employeeTotals.map((emp) => (
                    <div key={emp.employeeName} className="flex items-center justify-between rounded-xl border border-[var(--fy-border)] bg-[#0C1510] px-3 py-2 text-xs">
                      <div>
                        <span className="font-extrabold text-white">{emp.employeeName}</span>
                        <span className="ml-1.5 text-[11px] text-[#94A3B8]">({emp.count} ครั้ง)</span>
                      </div>
                      <div className="text-right font-mono">
                        <span className="text-[11px] text-[#94A3B8]">วันนี้ {baht(emp.todayTotal)} · </span>
                        <b className="text-[#FFC400]">เดือนนี้ {baht(emp.monthTotal)}</b>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {(batchOv?.withdrawals.length ?? 0) > 0 && (
                <div className="mt-1 border-t border-[var(--fy-border)] pt-2">
                  <p className="mb-1 text-[11px] font-bold text-[#94A3B8]">รายการเบิกล่าสุด</p>
                  <div className="grid max-h-36 gap-1 overflow-y-auto pr-1">
                    {batchOv?.withdrawals.slice(0, 6).map((w) => (
                      <div key={w.id} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate text-white">
                          <b>{w.employeeName}</b> {w.note ? `· ${w.note}` : ""} <span className="text-[#94A3B8]">({tm(w.at)})</span>
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="font-mono font-bold text-[#EF4444]">-{baht(w.amount)}</span>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm(`ลบรายการเบิกของ ${w.employeeName} (${baht(w.amount)})?`)) return;
                              try {
                                await staffDeleteWithdrawal({ data: { token, id: w.id } });
                                await load(true);
                              } catch (e) {
                                onError(e);
                              }
                            }}
                            className="inline-flex size-7 items-center justify-center rounded-full transition active:scale-95"
                            title="ลบรายการเบิก"
                            aria-label={`ลบรายการเบิกของ ${w.employeeName}`}
                          >
                            <BadgeIcon name="ui-trash-red" size="xs" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ── หม้อต้ม & ต้นทุนมิกเซอร์ (Syrup ❤️ / 🤍 / 🐔) ── */}
      <BatchBoilCard
        token={token}
        staffName={staffName}
        canEdit={canEdit}
        balances={pockets}
        preloadedBatches={batchOv?.batches}
        skipInitialFetch
        onSaved={() => void load(true)}
        onError={onError}
        setToast={setToast}
      />

      {/* ── NameThatUI 2D Donut Charts: Income by Channel & Expense by Category ── */}
      <div className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-2">
        <section className="led-card">
          <h3><PieIcon size={16} className="text-emerald-600 dark:text-emerald-400" /> สัดส่วนรายรับแยกตามช่องทาง</h3>
          <div className="mt-2">
            <JaguarDonutChart
              id="ledger-income-donut"
              centerTitle="รายรับรวม"
              emptyText="ยังไม่มีรายรับในช่วงเวลานี้"
              slices={[
                { id: "cash", label: "เงินสดหน้าร้าน", value: s?.incomeByMethod.cash ?? 0, color: "#10b981" },
                { id: "qr", label: "โอน / QR / สลิป", value: s?.incomeByMethod.qr ?? 0, color: "#06b6d4" },
                { id: "other", label: "เดลิเวอรี่ออนไลน์", value: s?.incomeByMethod.other ?? 0, color: "#f59e0b" },
              ]}
            />
          </div>
        </section>

        <section className="led-card">
          <h3><PieIcon size={16} className="text-rose-600 dark:text-rose-400" /> สัดส่วนรายจ่ายแยกตามหมวด</h3>
          <div className="mt-2">
            <JaguarDonutChart
              id="ledger-expense-donut"
              centerTitle="รายจ่ายรวม"
              emptyText="ยังไม่มีรายจ่ายในช่วงเวลานี้"
              slices={(s?.expenseByCat ?? []).map((c, idx) => ({
                id: c.cat,
                label: c.cat,
                value: c.amount,
                color: ["#f43f5e", "#fb923c", "#a855f7", "#38bdf8", "#eab308", "#94a3b8"][idx % 6],
              }))}
            />
          </div>
        </section>
      </div>

      <section className="led-card">
        <h3>แนวโน้มรับ-จ่าย 7 วันล่าสุด</h3>
        <div className="led-bars">
          {s?.days.map((d) => (
            <div key={d.date} className="led-bar">
              <div className="led-cols">
                <i className="in" style={{ height: `${(d.income / maxBar) * 100}%` }} title={`รับ ${baht(d.income)}`} />
                <i className="out" style={{ height: `${(d.expense / maxBar) * 100}%` }} title={`จ่าย ${baht(d.expense)}`} />
              </div>
              <span>{d.date.slice(8)}/{d.date.slice(5, 7)}</span>
            </div>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-[var(--fy-fg-m)]">
          <span className="font-bold text-emerald-600 dark:text-emerald-400">■</span> รับ{" "}
          <span className="font-bold text-orange-600 dark:text-[#ff9d6b]">■</span> จ่าย
        </p>
      </section>

      {s && s.incomeByMethod.cash > 0 && (
        <div className="fy-card px-4 py-3">
          <p className="mb-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            สัดส่วนธนบัตรเงินสดรับรวม ({baht(s.incomeByMethod.cash)})
          </p>
          <ThaiCashBreakdownStrip amount={s.incomeByMethod.cash} maxChips={6} size="sm" />
        </div>
      )}

      <TransactionHistoryList
        items={s?.feed ?? []}
        canEdit={canEdit}
        onEdit={async (payload: TxEditPayload) => {
          unlockSfx();
          try {
            if (payload.item.src === "order" && payload.item.orderCode) {
              await staffUpdateOrder({
                data: {
                  token,
                  orderCode: payload.item.orderCode,
                  total: payload.amount,
                  area: payload.area,
                  note: payload.note,
                  staffLabel: staffName || undefined,
                },
              });
            } else if (payload.item.id != null) {
              await staffUpdateEntry({
                data: {
                  token,
                  id: payload.item.id,
                  amount: payload.amount,
                  category: payload.category,
                  method: payload.method,
                  note: payload.note,
                },
              });
            }
            playSfx("save");
            setToast({ msg: `แก้ไขรายการ "${payload.item.label}" เรียบร้อยแล้ว` });
            await load(true);
          } catch (e) {
            onError(e);
            throw e;
          }
        }}
        onDelete={
          canEdit
            ? async (id) => {
                if (!confirm("ลบรายการนี้?")) return;
                unlockSfx();
                try {
                  await staffDeleteEntry({ data: { token, id } });
                  playSfx("remove");
                  setToast({ msg: "ลบรายการบัญชีแล้ว" });
                  await load(true);
                } catch (e) {
                  onError(e);
                }
              }
            : undefined
        }
      />
    </div>
  );
}
