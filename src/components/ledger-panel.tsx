import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpCircle,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Loader2,
  Lock,
  PieChart as PieIcon,
  Plus,
  ScanLine,
  Sparkles,
  TrendingUp,
  X,
} from "@/components/staff/StaffLucide3DBridge";
import { OpenUnifiedHistoryButton } from "@/components/ui/open-unified-history-button";
import { AnimatedMoney } from "@/components/ui/animated-money";
import {
  EXPENSE_CAT_ITEMS,
  staffAddEntry,
  staffConfirmSlipMatch,
  staffDeleteEntry,
  staffLedgerSummary,
  staffSuggestSlipMatches,
  staffUpdateEntry,
  type LedgerSummary,
  type SlipOrderMatch,
  type SlipProductMatch,
} from "@/lib/ledger-api";
import { staffUpdateOrder } from "@/lib/ops-api";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { announceVoice } from "@/lib/voice";
import { ocrSlip, type SlipInfo } from "@/lib/slip-ocr";
import {
  ADVANCE_PAYERS,
  MIXER_PRESETS,
  advancePayerStyle,
  computePocketSplit,
  type BatchOverviewData,
  type ExpensePocket,
  type MixerPresetKey,
  type SaleReceiptData,
} from "@/lib/batch-constants";
import {
  staffAdjustPocket,
  staffBatchOverview,
  staffClearAdvance,
  staffDeleteWithdrawal,
  staffQuickMixerExpense,
  staffRecordWithdrawal,
  staffSetWorkingCapitalStart,
} from "@/lib/batch-api";
import { useEcosystemFilter } from "@/lib/ecosystem-filter";
import { EcosystemFilterBar } from "@/components/ui/ecosystem-filter-bar";
import { EMPTY_POCKETS, ExpensePocketPicker } from "@/components/expense-pocket-picker";
import { TransactionHistoryList, type TxEditPayload } from "@/components/ui/transaction-history";
import { ThaiCashBreakdownStrip } from "@/components/ui/thai-cash";
import { JaguarDonutChart } from "@/components/ui/jaguar-donut-chart";
import { BrandPngButton, BrandStatusBadge } from "@/components/ui/brand-locked-assets";
import { BadgeIcon, type BadgeIconName } from "@/components/ui/badge-icon";
import { FinanceControlModal, type FinanceControlTab } from "@/components/ui/lazy-staff-modules";
import { DOMAIN_STYLES, LEDGER_TAB_COLORS } from "@/lib/domain-colors";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { fireActionFx } from "@/lib/action-fx";
import { StatusPill } from "@/components/ui/status-pill";
import {
  fetchStaffBatch,
  fetchStaffLedger,
  getCachedStaffBatch,
  getCachedStaffLedger,
  invalidateStaffGroups,
} from "@/lib/staff-query";

type Toast = { msg: string; error?: boolean } | null;
type LedgerTab = "overview" | "expense" | "advance" | "history";

const baht = (n: number) => `฿${Math.round(n).toLocaleString("th-TH")}`;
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
    return new Intl.DateTimeFormat("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
      day: "numeric",
      month: "short",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
  } catch {
    return iso.slice(5, 16);
  }
}

export function StaffLedgerPanel({
  token,
  staffName,
  canEdit = true,
  initialTab = "overview",
  onRequestOwnerUnlock,
  onOpenBoil,
  onOpenShift,
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  canEdit?: boolean;
  initialTab?: LedgerTab;
  onRequestOwnerUnlock?: () => void;
  onOpenBoil?: () => void;
  onOpenShift?: () => void;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const eco = useEcosystemFilter();
  const [tab, setTab] = useState<LedgerTab>(initialTab);
  const [s, setS] = useState<LedgerSummary | null>(() =>
    getCachedStaffLedger({
      preset: eco.query.preset,
      from: eco.query.from ?? null,
      to: eco.query.to ?? null,
      granularity: eco.query.granularity,
    }),
  );
  const [flash, setFlash] = useState(0);
  const lastVersion = useRef("");
  const inFlightRef = useRef(false);
  const reqSeqRef = useRef(0);
  const ocrInputRef = useRef<HTMLInputElement | null>(null);
  const [live, setLive] = useState(true);
  const [financeTab, setFinanceTab] = useState<FinanceControlTab | null>(null);

  // expense form
  const [exAmt, setExAmt] = useState("");
  const [exCat, setExCat] = useState<string>(EXPENSE_CAT_ITEMS[0].id);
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
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState("");

  // expense pocket selection + explicit นอต / หนอน payer
  const [exPocket1, setExPocket1] = useState<ExpensePocket>("counter_cash");
  const [exPocket2, setExPocket2] = useState<ExpensePocket | null>(null);
  const [exCustomP1, setExCustomP1] = useState("");
  const [exAdvBy, setExAdvBy] = useState<string>("นอต");
  const [topupPocket, setTopupPocket] = useState<"counter_cash" | "working_capital" | null>(null);
  const [topupAmt, setTopupAmt] = useState("");
  const [topupNote, setTopupNote] = useState("");
  const [editSinceOpen, setEditSinceOpen] = useState(false);
  const [sinceInput, setSinceInput] = useState("");

  // mixer presets & staff withdrawals
  const [activeMixer, setActiveMixer] = useState<MixerPresetKey | null>(null);
  const [batchOv, setBatchOv] = useState<BatchOverviewData | null>(() => getCachedStaffBatch());
  const [drawName, setDrawName] = useState("");
  const [drawAmt, setDrawAmt] = useState("");
  const [drawNote, setDrawNote] = useState("");
  const [drawPocket1, setDrawPocket1] = useState<ExpensePocket>("counter_cash");
  const [drawPocket2, setDrawPocket2] = useState<ExpensePocket | null>(null);
  const [drawCustomP1, setDrawCustomP1] = useState("");
  const [drawAdvBy, setDrawAdvBy] = useState<string>("นอต");

  // advance tab filter
  const [advFilter, setAdvFilter] = useState<"all" | "pending" | "cleared" | "นอต" | "หนอน">("all");

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const load = useCallback(
    async (quiet = false, force = false) => {
      if (quiet && inFlightRef.current) return;
      const seq = ++reqSeqRef.current;
      inFlightRef.current = true;
      try {
        if (force) {
          void invalidateStaffGroups(["pockets", "vault", "dashboard", "salesAnalysis", "orders", "stock", "shift"]);
        }
        const [d, ov] = await Promise.all([
          fetchStaffLedger(
            token,
            {
              preset: eco.query.preset,
              from: eco.query.from,
              to: eco.query.to,
              granularity: eco.query.granularity,
            },
            force,
          ),
          fetchStaffBatch(token, force).catch(() => null),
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
    [token, eco.query.preset, eco.query.from, eco.query.to, eco.query.granularity, onError],
  );

  // Post-mutation refresh must bypass the 30s React Query staleTime,
  // otherwise pocket balances stay stale until the next poll.
  const reload = useCallback(() => load(false, true), [load]);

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
          note:
            topupNote.trim() ||
            (topupPocket === "counter_cash" ? "เติมเงินทอนหน้าเคาน์เตอร์" : "เติมเงินพักทุนหมุนเวียน"),
          staffLabel: staffName || undefined,
        },
      });
      playSfx("save");
      announceVoice("capital_saved");
      setToast({
        msg: `เติม${topupPocket === "counter_cash" ? "สดหน้าเคาน์เตอร์" : "เงินพักทุน"} +${baht(amt)} แล้ว`,
      });
      setTopupPocket(null);
      setTopupAmt("");
      setTopupNote("");
      await reload();
    } catch (e) {
      playSfx("error");
      onError(e);
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  };

  const updateTransferSince = async () => {
    if (!sinceInput.trim() || busy) return;
    unlockSfx();
    setBusy(true);
    try {
      await staffSetWorkingCapitalStart({ data: { token, sinceIsoOrDate: sinceInput.trim() } });
      playSfx("save");
      announceVoice("record_saved");
      setToast({ msg: "อัปเดตวันเริ่มนับยอดโอนเข้าเงินพักทุนเรียบร้อยแล้ว" });
      setEditSinceOpen(false);
      await reload();
    } catch (e) {
      playSfx("error");
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  const clearAdvanceFrom = async (payFromPocket: "counter_cash" | "working_capital", payer?: string) => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    unlockSfx();
    setBusy(true);
    try {
      const r = await staffClearAdvance({
        data: { token, payFromPocket, payer: payer ?? null, staffLabel: staffName || undefined },
      });
      playSfx("save");
      announceVoice("advance_saved");
      setToast({
        msg: `เคลียร์คืนสำรองจ่าย${payer ? ` (${payer})` : ""} ${baht(r.cleared)} จาก${payFromPocket === "counter_cash" ? "สดหน้าเคาน์เตอร์" : "เงินพักทุน"} แล้ว`,
      });
      await reload();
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
    const split = computePocketSplit(
      amt,
      exPocket1,
      exPocket2,
      pockets,
      exCustomP1.trim() !== "" ? Number(exCustomP1) : null,
    );
    if (!split.isValid) {
      playSfx("error");
      setToast({
        msg: `ยอดเงินในส่วนที่เลือกไม่พอจ่าย (ขาด ${baht(split.shortfall)}) กรุณาเลือกจ่ายผสม 2 ส่วน หรือใช้ สำรองจ่าย`,
        error: true,
      });
      return;
    }
    const usesAdv = split.pocket1 === "advance" || split.pocket2 === "advance";
    if (usesAdv && !exAdvBy.trim()) {
      playSfx("error");
      setToast({ msg: "กรุณาเลือกผู้สำรองจ่าย (นอต / หนอน)", error: true });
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
          advancedBy: usesAdv ? exAdvBy.trim() : null,
        },
      });
      setExAmt("");
      setExNote("");
      setExCustomP1("");
      setExPocket2(null);
      playSfx("save");
      announceVoice("expense_saved");
      setToast({
        msg: usesAdv
          ? `บันทึกรายจ่าย "${exCat}" (สำรองโดย ${exAdvBy.trim()}) แล้ว`
          : `บันทึกรายจ่าย "${exCat}" และหักยอดตามกระเป๋าแล้ว`,
      });
      await reload();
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
    const split = computePocketSplit(
      amt,
      exPocket1,
      exPocket2,
      pockets,
      exCustomP1.trim() !== "" ? Number(exCustomP1) : null,
    );
    if (!split.isValid) {
      setExAmt(String(amt));
      setExNote(mp ? `${mp.label} ${mp.unitPrice}฿×${qty}${mp.unit}` : "");
      playSfx("error");
      setToast({
        msg: `ยอดในกระเป๋าที่เลือกไม่พอ (ขาด ${baht(split.shortfall)}) — กรุณาเลือกจ่ายผสม 2 ส่วนด้านล่าง`,
        error: true,
      });
      return;
    }
    const usesAdv = split.pocket1 === "advance" || split.pocket2 === "advance";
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
          advancedBy: usesAdv ? exAdvBy.trim() || "นอต" : null,
        },
      });
      playSfx("save");
      announceVoice("expense_saved");
      setToast({ msg: `บันทึก ${r.desc} (${baht(r.amount)} · ${r.pocketLabel}) แล้ว` });
      setActiveMixer(null);
      await reload();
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
    const split = computePocketSplit(
      amt,
      drawPocket1,
      drawPocket2,
      pockets,
      drawCustomP1.trim() !== "" ? Number(drawCustomP1) : null,
    );
    if (!split.isValid) {
      playSfx("error");
      setToast({
        msg: `ยอดเงินในส่วนที่เลือกไม่พอเบิก (ขาด ${baht(split.shortfall)}) กรุณาเลือกจ่ายผสม 2 ส่วน หรือ สำรองจ่าย`,
        error: true,
      });
      return;
    }
    const usesAdv = split.pocket1 === "advance" || split.pocket2 === "advance";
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
          advancedBy: usesAdv ? drawAdvBy.trim() || "นอต" : null,
        },
      });
      playSfx("save");
      announceVoice("expense_saved");
      setToast({
        msg: `บันทึก "${emp}" เบิก ${baht(amt)} (${res.pocketLabel}) แล้ว · เดือนนี้รวม ${baht(res.monthTotal)}`,
      });
      setDrawAmt("");
      setDrawNote("");
      setDrawCustomP1("");
      setDrawPocket2(null);
      await reload();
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
    setOcrError(null);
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
        fireActionFx("slipOcr", { label: `อ่านสลิป ฿${Number(info.amount).toLocaleString("th-TH")}` });
        const res = await staffSuggestSlipMatches({ data: { token, amount: info.amount } }).catch(() => ({
          orders: [],
          products: [],
        }));
        setMatches(res.orders);
        setProdMatches(res.products);
      } else {
        playSfx("error");
        setToast({ msg: "อ่านยอดไม่ชัด กรุณากรอกยอดเพื่อแนะนำสินค้าที่ตรงกัน", error: true });
      }
    } catch (e) {
      playSfx("error");
      const message = e instanceof Error ? e.message : "ลองถ่ายใหม่";
      setOcrError(`อ่านสลิปไม่สำเร็จ: ${message}`);
      setToast({ msg: `อ่านสลิปไม่สำเร็จ: ${message}`, error: true });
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
        announceVoice("order_updated");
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
        announceVoice("capital_saved");
        setToast({ msg: "บันทึกรายรับจากสลิป และเพิ่มเข้าเงินพักทุนอัตโนมัติแล้ว" });
      }
      setSlip(null);
      setPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setMatches([]);
      setProdMatches([]);
      setLinkOrder("");
      setLinkProduct("");
      await reload();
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
    setOcrError(null);
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const exportLedgerCsv = useCallback(
    (allowEmpty = false) => {
      const feed = s?.feed ?? [];
      if (feed.length === 0 && !allowEmpty) return;
      unlockSfx();
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
      downloadLedgerCsv(
        `jaguarspk-ledger-${eco.preset}-${day}.csv`,
        ["วันเวลา", "ประเภท", "รายการ/หมวดหมู่", "จำนวนเงิน (บาท)", "แหล่งที่มา", "ผู้สำรองจ่าย", "รายละเอียด", "รหัสอ้างอิง"],
        feed.map((row) => [
          row.at,
          row.kind === "income" ? "รายรับ" : "รายจ่าย",
          row.label,
          row.amount,
          row.src,
          row.advancedBy ?? "",
          row.sub,
          row.key,
        ]),
      );
      playSfx("export");
      setToast({
        msg:
          feed.length > 0
            ? `ส่งออกบัญชี CSV (${feed.length} รายการ) เรียบร้อย`
            : "ส่งออกไฟล์แม่แบบบัญชี CSV เรียบร้อย (ยังไม่มีรายการในช่วงเวลานี้)",
      });
    },
    [s?.feed, eco.preset, setToast],
  );

  useEffect(() => {
    const onFocusExpense = () => {
      setTab("expense");
      window.setTimeout(() => {
        document.getElementById("ledger-expense-amount")?.focus();
      }, 60);
    };
    const onOpenSlipOcr = () => {
      setTab("history");
      window.setTimeout(() => {
        document.getElementById("ledger-slip-ocr-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    };
    const onExportCsv = () => {
      exportLedgerCsv(true);
    };
    window.addEventListener("jg-focus-expense", onFocusExpense);
    window.addEventListener("jg-open-slip-ocr", onOpenSlipOcr);
    window.addEventListener("jg-export-ledger-csv", onExportCsv);
    return () => {
      window.removeEventListener("jg-focus-expense", onFocusExpense);
      window.removeEventListener("jg-open-slip-ocr", onOpenSlipOcr);
      window.removeEventListener("jg-export-ledger-csv", onExportCsv);
    };
  }, [exportLedgerCsv]);

  const handleEditTx = async (payload: TxEditPayload) => {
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
            pocket: payload.pocket,
            advancedBy: payload.advancedBy,
            advanceCleared: payload.advanceCleared,
          },
        });
      }
      playSfx("save");
      announceVoice("record_saved");
      setToast({ msg: `แก้ไขรายการ "${payload.item.label}" เรียบร้อยแล้ว` });
      await reload();
    } catch (e) {
      onError(e);
      throw e;
    }
  };

  const handleDeleteTx = canEdit
    ? async (id: number) => {
        if (!confirm("ลบรายการนี้?")) return;
        unlockSfx();
        try {
          await staffDeleteEntry({ data: { token, id } });
          playSfx("remove");
          announceVoice("tx_cancelled");
          setToast({ msg: "ลบรายการบัญชีแล้ว" });
          await reload();
        } catch (e) {
          onError(e);
        }
      }
    : undefined;

  const filteredAdvanceFeed = useMemo(() => {
    const rows = s?.advanceFeed ?? [];
    if (advFilter === "all") return rows;
    if (advFilter === "pending") return rows.filter((r) => !r.advanceCleared);
    if (advFilter === "cleared") return rows.filter((r) => r.advanceCleared);
    return rows.filter((r) => (r.advancedBy ?? "").trim() === advFilter);
  }, [s?.advanceFeed, advFilter]);

  const maxBar = Math.max(1, ...(s?.days.map((d) => Math.max(d.income, d.expense)) ?? [1]));

  const TABS: { id: LedgerTab; label: string; icon: BadgeIconName; badge?: string }[] = [
    { id: "overview", label: "ภาพรวม & เงินพักทุน", icon: "staff-chart" },
    { id: "expense", label: "บันทึกรายจ่าย", icon: "raw-syrup" },
    {
      id: "advance",
      label: "สำรองจ่าย (นอต/หนอน)",
      icon: "ui-verify",
      badge: pockets.advance.pendingReimburse > 0 ? baht(pockets.advance.pendingReimburse) : undefined,
    },
    { id: "history", label: "สแกนสลิป & ประวัติ", icon: "ui-slip" },
  ];

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" data-panel="ledger">
      {/* Compact ledger navigation */}
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 text-sm font-black text-white">Ledger</span>
          <span className="hidden text-xs text-[#94A3B8] sm:inline">รอบกะ</span>
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div
          className="flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-[#0A120E] p-1 sm:flex-wrap"
          role="tablist"
          aria-label="หมวดงานบัญชี"
        >
          {TABS.map((t) => {
            const on = tab === t.id;
            const tc = LEDGER_TAB_COLORS[t.id];
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                id={`ledger-tab-${t.id}`}
                onClick={() => {
                  unlockSfx();
                  playSfx("filter");
                  setTab(t.id);
                }}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold whitespace-nowrap transition active:scale-95 ${
                  on ? tc.activeCls : tc.idleCls
                }`}
              >
                <BadgeIcon name={t.icon} size="xs" />
                <span>{t.label}</span>
                {t.badge && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-black ${
                      on ? "bg-[#050816]/85 text-white" : "bg-[#38BDF8]/20 text-[#7DD3FC]"
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex min-w-0 flex-nowrap items-center gap-2 overflow-x-auto pb-1">
          <details className="shrink-0">
            <summary className="min-h-10 cursor-pointer list-none rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-extrabold text-white">เครื่องมือเพิ่มเติม</summary>
            <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#0A120E] p-2">
          <button
            type="button"
            id="ledger-open-finance-controls"
            onClick={() => {
              unlockSfx();
              playSfx("drawerOpen");
              setFinanceTab("safe");
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#00A651] bg-[#A6FF00] px-3 text-xs font-black text-[#0A1F14] transition hover:brightness-105 active:scale-95"
          >
            <BadgeIcon name="fin-setup" size="xs" />
            <span>เซฟ · สำรองทุน · แคชเชียร์</span>
          </button>
          {onOpenBoil && (
            <button
              type="button"
              id="ledger-shortcut-boil"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                onOpenBoil();
              }}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition active:scale-95 ${DOMAIN_STYLES.production.idleChipCls}`}
            >
              <BadgeIcon name="pot-boil" size="xs" />
              <span>คำนวณหม้อต้ม &amp; ต้นทุน</span>
            </button>
          )}
            </div>
          </details>
          {onOpenShift && (
            <button
              type="button"
              id="ledger-shortcut-shift"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                onOpenShift();
              }}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition active:scale-95 ${DOMAIN_STYLES.finance.idleChipCls}`}
            >
              <BadgeIcon name="staff-cashbox" size="xs" />
              <span>ปิดกะ</span>
            </button>
          )}
          <span className={`led-live whitespace-nowrap ${live ? "" : "is-off"}`}>
            <i />
            {live ? "สด" : "ออฟไลน์"}
          </span>
        </div>
      </div>

      {/* ── KPI Strip (Always visible for instant context) ── */}
      <div key={flash} className="led-kpis">
        <div className="led-kpi is-in">
          <BadgeIcon name="ui-ledger" size="xs" />
          <span>รายรับ</span>
          <b className="!text-[#00A651]">{baht(s?.income ?? 0)}</b>
          <small className="inline-flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1"><BadgeIcon name="ui-cash" size="2xs" /> สด</span>
            <span className="inline-flex items-center gap-1 text-[#38BDF8]"><BadgeIcon name="ui-qr-scan" size="2xs" /> โอน / QR</span>
          </small>
        </div>
        <div className="led-kpi is-out">
          <ArrowUpCircle size={18} />
          <span>รายจ่าย</span>
          <b>{baht(s?.expense ?? 0)}</b>
          <small>{s?.expenseByCat[0] ? `สูงสุด ${s.expenseByCat[0].cat}` : "ยังไม่มีรายจ่าย"}</small>
        </div>
        <div className={`led-kpi is-net ${(s?.net ?? 0) < 0 ? "is-neg" : ""}`}>
          <TrendingUp size={18} />
          <span>คงเหลือสุทธิ</span>
          <b className={(s?.net ?? 0) >= 0 ? "!text-[#FFC400]" : ""}>{baht(s?.net ?? 0)}</b>
          <small>{s?.orderCount ?? 0} ออเดอร์ในช่วงนี้</small>
        </div>
      </div>

      <section className="grid min-w-0 gap-2 rounded-xl border border-white/10 bg-[#0A120E] p-2.5 sm:grid-cols-[auto_minmax(180px,1fr)_auto] sm:items-center sm:p-3" aria-label="การทำรายการบัญชี">
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <button type="button" onClick={() => { unlockSfx(); playSfx("tap"); setTab("expense"); }} className="min-h-11 rounded-xl bg-[#A6FF00] px-3 text-xs font-black text-[#0A1F14] active:scale-[.98]"><BadgeIcon name="ui-new-bill" size="xs" /> เพิ่มรายการ</button>
          <button type="button" onClick={() => { unlockSfx(); playSfx("tap"); setTab("history"); window.setTimeout(() => ocrInputRef.current?.click(), 0); }} className="min-h-11 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-extrabold text-white active:scale-[.98]">สแกนสลิป OCR</button>
        </div>
        <label className="sr-only" htmlFor="ledger-quick-search">ค้นหารายการบัญชี</label>
        <input id="ledger-quick-search" type="search" value={historySearch} onChange={(event) => { setHistorySearch(event.target.value); setTab("history"); }} placeholder="ค้นหารายการ / หมวดหมู่" className="h-11 min-w-0 rounded-xl border border-white/15 bg-black/20 px-3 text-sm text-white placeholder:text-white/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6FF00]" />
        <div className="grid grid-cols-[1fr_auto] gap-2 sm:flex sm:items-center">
          <div className="grid grid-cols-3 rounded-xl border border-white/10 bg-black/20 p-1" aria-label="ช่วงเวลาส่งออก">
            {([{ id: "today", label: "วันนี้" }, { id: "7d", label: "7 วัน" }, { id: "30d", label: "30 วัน" }] as const).map((period) => (
              <button key={period.id} type="button" aria-pressed={eco.query.preset === period.id} onClick={() => eco.set({ preset: period.id, from: null, to: null })} className={`min-h-9 rounded-lg px-2 text-[11px] font-bold ${eco.query.preset === period.id ? "bg-[#A6FF00] text-[#0A1F14]" : "text-white/75 hover:bg-white/10"}`}>{period.label}</button>
            ))}
          </div>
          <button type="button" id="ledger-export-csv-main" disabled={!s?.feed?.length} aria-label="ส่งออกบัญชี CSV ตามช่วงเวลาที่เลือก" onClick={() => exportLedgerCsv()} className="min-h-11 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-extrabold text-white disabled:opacity-45">
            <BadgeIcon name="ui-export" size="xs" /> CSV
          </button>
        </div>
      </section>

      <details className="fy-card group" id="ledger-filter-details">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-xs font-bold text-white/80 [&::-webkit-details-marker]:hidden">
          <span>ตัวกรองรายงานเพิ่มเติม · สาขา / ความละเอียด</span>
          <span className="text-xs text-white/50 group-open:hidden">แตะเพื่อเปิด</span>
          <span className="hidden text-xs text-white/50 group-open:inline">แตะเพื่อย่อ</span>
        </summary>
        <div className="border-t border-white/10 p-2 sm:p-3"><EcosystemFilterBar showBranch showGranularity /></div>
      </details>

      {/* ── Expandable wallet details ── */}
      <details className="fy-card group" id="expense-pockets-bar">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold text-white [&::-webkit-details-marker]:hidden">
          <span>รายละเอียดกระเป๋าเงิน · เงินสด เงินพักทุน และสำรองจ่าย</span>
          <span className="text-xs font-bold text-[#94A3B8] group-open:hidden">แตะเพื่อดู</span>
          <span className="hidden text-xs font-bold text-[#94A3B8] group-open:inline">แตะเพื่อย่อ</span>
        </summary>
        <div className="grid gap-3 border-t border-white/10 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-extrabold text-white">
            กระเป๋าเงิน 3 ส่วนแบบ Real-time (เงินพักทุนขึ้นอัตโนมัติตามยอดลูกค้าโอน)
          </p>
          {pockets.workingCapital.transferSince && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#94A3B8]">
              <span>เริ่มนับยอดโอนตั้งแต่ {tm(pockets.workingCapital.transferSince)}</span>
              {canEdit && (
                <button
                  type="button"
                  id="edit-wc-since-btn"
                  onClick={() => {
                    setEditSinceOpen((v) => !v);
                    setSinceInput(pockets.workingCapital.transferSince.slice(0, 10));
                  }}
                  className="rounded-lg border border-[#38BDF8]/40 bg-[#0D2231] px-2 py-0.5 text-[10px] font-bold text-[#7DD3FC] hover:bg-[#143348]"
                >
                  ปรับวันเริ่มนับ
                </button>
              )}
            </div>
          )}
        </div>

        {canEdit && editSinceOpen && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#38BDF8]/35 bg-[#081722] p-2.5 text-xs">
            <span className="font-bold text-[#7DD3FC]">เริ่มนับยอดโอนลูกค้าเข้าเงินพักทุนตั้งแต่:</span>
            <input
              type="date"
              value={sinceInput}
              onChange={(e) => setSinceInput(e.target.value)}
              className="min-h-[36px] rounded-lg border border-white/15 bg-[#060B08] px-2.5 text-xs font-bold text-white"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void updateTransferSince()}
              className="min-h-[36px] rounded-lg bg-[#38BDF8] px-3 text-xs font-extrabold text-[#050816]"
            >
              บันทึกวันเริ่มนับ
            </button>
            <button
              type="button"
              onClick={() => setEditSinceOpen(false)}
              className="min-h-[36px] rounded-lg border border-white/15 px-3 text-xs text-[#94A3B8]"
            >
              ยกเลิก
            </button>
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-3">
          {/* Pocket 1: สดหน้าเคาน์เตอร์ */}
          <div className="rounded-2xl border border-[#00A651]/40 bg-[#0D1E13] p-3.5">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#A6FF00]">
                <BadgeIcon name="ui-cash" size="xs" /> สดหน้าเคาน์เตอร์
              </span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setTopupPocket(topupPocket === "counter_cash" ? null : "counter_cash");
                    setTopupAmt("500");
                  }}
                  className="inline-flex items-center gap-0.5 rounded-lg border border-[#00A651]/55 bg-[#142B1C] px-2 py-1 text-[10px] font-bold text-[#A6FF00] hover:bg-[#1B3A26]"
                >
                  <Plus size={10} /> เติมเก๊ะ
                </button>
              )}
            </div>
            <p className="mt-1 font-sans text-2xl font-black tabular-nums text-[#00A651]">
              <AnimatedMoney value={pockets.counterCash.available} />
            </p>
            <p className="mt-0.5 text-[11px] tabular-nums text-[#94A3B8]">
              เปิดกะ {baht(pockets.counterCash.openingFloat)} · รับสด +{baht(pockets.counterCash.todayCashIn)} · ใช้ไป −
              {baht(pockets.counterCash.todaySpent)}
            </p>
          </div>

          {/* Pocket 2: เงินพักทุน (Real-time Customer Transfer Linked) */}
          <div className="rounded-2xl border border-[#FFC400]/40 bg-[#17190D] p-3.5" id="working-capital-card">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FFC400]">
                <BadgeIcon name="ui-qr-scan" size="xs" /> เงินพักทุน (ซิงก์โอนลูกค้า)
              </span>
              {canEdit && (
                <button
                  type="button"
                  id="topup-working-capital-btn"
                  onClick={() => {
                    setTopupPocket(topupPocket === "working_capital" ? null : "working_capital");
                    setTopupAmt("1000");
                  }}
                  className="inline-flex items-center gap-0.5 rounded-lg border border-[#FFC400]/50 bg-[#262511] px-2 py-1 text-[10px] font-bold text-[#FFC400] hover:bg-[#353316]"
                >
                  <Plus size={10} /> เติมพักทุน
                </button>
              )}
            </div>
            <p className="mt-1 font-sans text-2xl font-black tabular-nums text-[#FFC400]" id="wc-live-balance">
              <AnimatedMoney value={pockets.workingCapital.available} />
            </p>
            <p className="mt-0.5 text-[11px] tabular-nums text-[#94A3B8]">
              โอนสะสม <b className="text-[#38BDF8]">+{baht(pockets.workingCapital.transferInTotal)}</b> (วันนี้ +
              {baht(pockets.workingCapital.transferInToday)}) · ใช้ไป −{baht(pockets.workingCapital.totalSpent)}
            </p>
          </div>

          {/* Pocket 3: สำรองจ่าย (แยก นอต / หนอน) */}
          <div className="rounded-2xl border border-[#38BDF8]/40 bg-[#0A1822] p-3.5" id="advance-pocket-card">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#7DD3FC]">
                <BadgeIcon name="ui-verify" size="xs" /> สำรองจ่าย (รอคืน)
              </span>
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("filter");
                  setTab("advance");
                }}
                className="rounded-lg border border-[#38BDF8]/45 bg-[#122A3B] px-2 py-1 text-[10px] font-extrabold text-[#7DD3FC] hover:bg-[#193B52]"
              >
                จัดการ นอต/หนอน →
              </button>
            </div>
            <p className="mt-1 font-sans text-2xl font-black tabular-nums text-[#38BDF8]">
              <AnimatedMoney value={pockets.advance.pendingReimburse} />
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
              {(pockets.advance.byPayer ?? []).slice(0, 2).map((p) => {
                const st = advancePayerStyle(p.payer);
                return (
                  <span key={p.payer} className={`rounded-full border px-2 py-0.5 font-sans tabular-nums text-[10px] font-extrabold ${st.badgeCls}`}>
                    {p.payer}: {baht(p.pending)}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Inline Top-Up Drawer */}
        {canEdit && topupPocket && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitTopup();
            }}
            className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#00A651]/40 bg-[#060B08] p-3 text-xs"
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
                className={`rounded-lg border px-2.5 py-1.5 font-sans tabular-nums text-[11px] font-bold transition ${
                  topupAmt === String(v)
                    ? "border-[#FFC400] bg-[#FFC400] text-[#050816]"
                    : "border-[var(--fy-border)] bg-[#14231A] text-white"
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
        </div>
      </details>

      {!canEdit && (
        <div
          className="fy-card flex flex-wrap items-center justify-between gap-2 border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
          id="ledger-readonly-banner"
        >
          <span className="inline-flex items-center gap-1.5 font-extrabold">
            <Lock size={14} /> โหมดพนักงาน: ดูสรุปบัญชี เงินพักทุน และรายการธุรกรรมได้ครบทุกจุด
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#94A3B8]">เพิ่ม/แก้ไขบัญชีเฉพาะเจ้าของร้าน</span>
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
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 1: OVERVIEW & WORKING CAPITAL TRANSFER AUDIT
         ═══════════════════════════════════════════════════════════════════════ */}
      {tab === "overview" && (
        <details className="fy-card group">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold text-white [&::-webkit-details-marker]:hidden">
            <span>วิเคราะห์ย้อนหลังและรายละเอียดเงินพักทุน</span>
            <span className="text-xs font-bold text-[#94A3B8] group-open:hidden">กางรายงาน</span>
            <span className="hidden text-xs font-bold text-[#94A3B8] group-open:inline">ย่อรายงาน</span>
          </summary>
          <div className="grid grid-cols-1 gap-4 border-t border-white/10 p-3 sm:p-4">
          {/* Working Capital Transfer Audit Table */}
          <section className="led-card" id="working-capital-audit">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div className="flex items-center gap-2.5">
                <BadgeIcon name="ui-qr-scan" size="md" />
                <div>
                  <h3 className="!m-0 text-sm font-extrabold text-white">
                    ตรวจสอบย้อนหลังยอดเงินพักทุน (สัมพันธ์ทุกยอดลูกค้าโอน)
                  </h3>
                  <p className="text-[11px] text-[#94A3B8]">
                    ช่วง {s?.rangeLabel ?? eco.range.label} · แสดงทุกรายการโอนเข้า–จ่ายออก พร้อมยอดคงเหลือสะสมทีละรายการ
                  </p>
                </div>
              </div>
            </div>

            {s?.workingCapitalAudit && (
              <>
                <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  <div className="rounded-xl border border-white/10 bg-[#07100B] p-2.5">
                    <span className="text-[10px] font-bold text-[#94A3B8]">ยกมาก่อนช่วง</span>
                    <p className="mt-0.5 font-sans tabular-nums text-sm font-black text-white">
                      {baht(s.workingCapitalAudit.openingBeforeRange)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#38BDF8]/35 bg-[#081722] p-2.5">
                    <span className="text-[10px] font-bold text-[#7DD3FC]">+ ลูกค้าโอนช่วงนี้</span>
                    <p className="mt-0.5 font-sans tabular-nums text-sm font-black text-[#38BDF8]">
                      +{baht(s.workingCapitalAudit.periodTransferIn)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#07100B] p-2.5">
                    <span className="text-[10px] font-bold text-[#94A3B8]">+ เติม/โอนเข้า</span>
                    <p className="mt-0.5 font-sans tabular-nums text-sm font-black text-[#A6FF00]">
                      +{baht(s.workingCapitalAudit.periodManualIn)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-rose-500/30 bg-[#1B0E10] p-2.5">
                    <span className="text-[10px] font-bold text-rose-300">− จ่ายออกจากพักทุน</span>
                    <p className="mt-0.5 font-sans tabular-nums text-sm font-black text-rose-400">
                      −{baht(s.workingCapitalAudit.periodSpentOut)}
                    </p>
                  </div>
                  <div className="col-span-2 rounded-xl border border-[#FFC400]/45 bg-[#17190D] p-2.5 sm:col-span-1">
                    <span className="text-[10px] font-bold text-[#FFC400]">= คงเหลือปลายช่วง</span>
                    <p className="mt-0.5 font-sans tabular-nums text-base font-black text-[#FFC400]">
                      {baht(s.workingCapitalAudit.closingBalance)}
                    </p>
                  </div>
                </div>

                {!s.workingCapitalAudit.items.length ? (
                  <p className="rounded-xl border border-white/10 bg-[#07100B] py-5 text-center text-xs text-[#94A3B8]">
                    ยังไม่มีรายการโอนเข้าหรือหักจ่ายเงินพักทุนในช่วงวันที่เลือก — เมื่อลูกค้าโอน/QR ยอดจะขึ้นตรงนี้ทันที
                  </p>
                ) : (
                  <ul className="grid max-h-80 gap-1.5 overflow-y-auto pr-1">
                    {s.workingCapitalAudit.items.map((it) => (
                      <li
                        key={it.key}
                        className="flex items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-[#07100B] px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <BadgeIcon
                            name={
                              it.kind === "order_transfer" || it.kind === "slip_transfer"
                                ? "ui-qr-scan"
                                : it.kind === "expense"
                                  ? "ui-ledger"
                                  : "exp-safe"
                            }
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-extrabold text-white">{it.label}</p>
                            <p className="truncate text-[11px] text-[#94A3B8]">
                              {it.sub} · {tm(it.at)}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right font-sans tabular-nums">
                          <span
                            className={`inline-flex items-center gap-0.5 text-sm font-black ${
                              it.direction === "in" ? "text-[#38BDF8]" : "text-rose-400"
                            }`}
                          >
                            {it.direction === "in" ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}
                            {it.direction === "in" ? "+" : "−"}
                            {baht(it.amount)}
                          </span>
                          <span className="block text-[10px] font-bold text-[#FFC400]">
                            คงเหลือ {baht(it.runningBalance)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>

          {/* Charts */}
          <div className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-2">
            <section className="led-card">
              <h3>
                <PieIcon size={16} className="text-emerald-400" /> สัดส่วนรายรับแยกตามช่องทาง
              </h3>
              <div className="mt-2">
                <JaguarDonutChart
                  id="ledger-income-donut"
                  centerTitle="รายรับรวม"
                  emptyText="ยังไม่มีรายรับในช่วงเวลานี้"
                  slices={[
                    { id: "cash", label: "เงินสดหน้าร้าน", value: s?.incomeByMethod.cash ?? 0, color: "#10b981" },
                    { id: "qr", label: "โอน / QR / สลิป", value: s?.incomeByMethod.qr ?? 0, color: "#38bdf8" },
                    { id: "other", label: "เดลิเวอรี่ออนไลน์", value: s?.incomeByMethod.other ?? 0, color: "#f59e0b" },
                  ]}
                />
              </div>
            </section>

            <section className="led-card">
              <h3>
                <PieIcon size={16} className="text-rose-400" /> สัดส่วนรายจ่ายแยกตามหมวด
              </h3>
              <div className="mt-2">
                <JaguarDonutChart
                  id="ledger-expense-donut"
                  centerTitle="รายจ่ายรวม"
                  emptyText="ยังไม่มีรายจ่ายในช่วงเวลานี้"
                  slices={(s?.expenseByCat ?? []).map((c, idx) => ({
                    id: c.cat,
                    label: c.cat,
                    value: c.amount,
                    color: ["#f43f5e", "#fb923c", "#a855f7", "#38bdf8", "#eab308", "#10b981"][idx % 6],
                  }))}
                />
              </div>
            </section>
          </div>

          <section className="led-card">
            <h3>
              แนวโน้มรับ-จ่าย ({eco.granularity === "month" ? "รายเดือน" : eco.granularity === "week" ? "รายสัปดาห์" : "รายวัน"})
            </h3>
            <div className="led-bars">
              {s?.days.map((d) => (
                <div key={d.date} className="led-bar">
                  <div className="led-cols">
                    <i className="in" style={{ height: `${(d.income / maxBar) * 100}%` }} title={`รับ ${baht(d.income)}`} />
                    <i className="out" style={{ height: `${(d.expense / maxBar) * 100}%` }} title={`จ่าย ${baht(d.expense)}`} />
                  </div>
                  <span className="truncate">{d.label}</span>
                </div>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-[#94A3B8]">
              <span className="font-bold text-emerald-400">■</span> รับ{" "}
              <span className="font-bold text-[#ff9d6b]">■</span> จ่าย
            </p>
          </section>

          {s && s.incomeByMethod.cash > 0 && (
            <div className="fy-card px-4 py-3">
              <p className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <BadgeIcon name="ui-cash" size="xs" /> สัดส่วนธนบัตรเงินสดรับรวม ({baht(s.incomeByMethod.cash)})
              </p>
              <ThaiCashBreakdownStrip amount={s.incomeByMethod.cash} maxChips={6} size="sm" />
            </div>
          )}
          </div>
        </details>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 2: EXPENSE ENTRY (11-ICON 3D CATEGORY GRID + MIXERS + WITHDRAWALS)
         ═══════════════════════════════════════════════════════════════════════ */}
      {tab === "expense" && (
        <div className="grid grid-cols-1 gap-4">
              <section className="led-card" id="expense-entry-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2">
                    <BadgeIcon name="raw-syrup" size="sm" /> บันทึกรายจ่ายแยกหมวด (กดเลือกหมวดได้ทันที)
                  </h3>
                  {onOpenBoil && (
                    <button
                      type="button"
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        onOpenBoil();
                      }}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 text-[11px] font-extrabold transition active:scale-95 ${DOMAIN_STYLES.production.idleChipCls}`}
                    >
                      <BadgeIcon name="pot-boil" size="2xs" />
                      <span>คำนวณต้นทุนแยกต่างหาก →</span>
                    </button>
                  )}
                </div>

                {/* 1-Tap 3D Expense Category Icon Grid (11 Semantic Color-Coded Categories) */}
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6" id="expense-category-grid">
                  {EXPENSE_CAT_ITEMS.map((c) => {
                    const active = exCat === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        id={`exp-cat-${c.icon}`}
                        aria-pressed={active}
                        onClick={() => {
                          unlockSfx();
                          playSfx("filter");
                          setExCat(c.id);
                        }}
                        className={`relative flex min-h-[70px] flex-col items-center justify-center gap-1.5 rounded-2xl border p-2 text-center transition active:scale-95 ${
                          active
                            ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816] ring-2 ring-[#A6FF00]/45 shadow-sm"
                            : `${c.tintCls} hover:brightness-115`
                        }`}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute right-1.5 top-1.5 size-2 rounded-full bg-[#050816]"
                          />
                        )}
                        <BadgeIcon name={c.icon} size="sm" />
                        <span className="line-clamp-1 text-[11px] font-extrabold leading-tight">{c.short}</span>
                      </button>
                    );
                  })}
                </div>

                {/* 1-Tap Mixer & Ice Preset Bar */}
                <div className="mt-3.5 rounded-2xl border border-[#FFC400]/30 bg-[#07100B] p-3">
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
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1 text-[11px] font-bold transition ${
                            on
                              ? "border-[#FFC400] bg-[#FFC400] text-[#050816]"
                              : "border-[#00A651]/28 bg-[#14231A] text-white hover:border-[#FFC400]/55 hover:bg-[#1B3024]"
                          }`}
                        >
                          <BadgeIcon name={mp.icon as BadgeIconName} size="2xs" />
                          <span>
                            {mp.label} ({mp.unitPrice}฿/{mp.unit})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {activeMixer &&
                    (() => {
                      const mp = MIXER_PRESETS.find((x) => x.key === activeMixer);
                      if (!mp) return null;
                      return (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2.5">
                          <span className="text-[11px] font-bold text-[#94A3B8]">เลือกจำนวน {mp.label}:</span>
                          {mp.quickQtys.map((q) => (
                            <button
                              key={q}
                              type="button"
                              disabled={!canEdit || busy}
                              onClick={() => void quickMixer(mp.key, q)}
                              className="min-h-[36px] rounded-lg border border-[#00A651]/50 bg-[#00A651]/20 px-3 py-1 font-sans tabular-nums text-[11px] font-extrabold text-[#A6FF00] transition hover:bg-[#A6FF00] hover:text-[#050816] disabled:opacity-45"
                            >
                              ×{q}
                              {mp.unit} ({baht(q * mp.unitPrice)})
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
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label>
                      <span>
                        1. จำนวนเงินที่ใช้จ่าย ฿ (หมวด: <b className="text-[#A6FF00]">{exCat}</b>)
                      </span>
                      <input
                        id="ledger-expense-amount"
                        inputMode="decimal"
                        value={exAmt}
                        onChange={(e) => setExAmt(e.target.value.replace(/[^\d.]/g, ""))}
                        placeholder="0"
                        required
                        className="min-h-[44px] text-base sm:text-sm"
                      />
                    </label>
                    <label>
                      รายละเอียดเพิ่มเติม
                      <input
                        id="ledger-expense-note"
                        value={exNote}
                        onChange={(e) => setExNote(e.target.value)}
                        placeholder="เช่น น้ำแข็ง 2 กระสอบ / ค่าน้ำมันไรเดอร์"
                        maxLength={120}
                        className="min-h-[44px] text-base sm:text-sm"
                      />
                    </label>
                  </div>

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
                        className="min-h-[40px] min-w-[48px] rounded-xl border border-[#FFC400]/35 bg-[#14231A] px-3 py-1.5 font-mono text-xs font-bold text-[#FFC400] transition hover:border-[#FFC400] active:scale-95"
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
                    advancedBy={exAdvBy}
                    onAdvancedByChange={setExAdvBy}
                    onChange={(next) => {
                      setExPocket1(next.pocket1);
                      setExPocket2(next.pocket2);
                      setExCustomP1(next.customP1);
                    }}
                  />

                  <button
                    id="ledger-log-expense-submit"
                    type="submit"
                    disabled={!canEdit || busy || !(Number(exAmt) > 0)}
                    className="min-h-[48px] w-full rounded-xl border border-emerald-500/50 bg-emerald-600 px-4 text-xs font-extrabold text-white transition hover:bg-emerald-500 disabled:opacity-45 sm:text-sm"
                  >
                    {busy ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <img
                        src={BRAND_ASSETS.ops_modern.expense_out}
                        alt=""
                        aria-hidden="true"
                        width={18}
                        height={18}
                        loading="lazy"
                        decoding="async"
                        className="size-4.5 shrink-0 object-contain"
                      />
                    )}
                    <span>{canEdit ? `บันทึกรายจ่ายทันที (${exCat})` : "เฉพาะเจ้าของร้าน (ปลดล็อก PIN เจ้าของเพื่อบันทึก)"}</span>
                  </button>
                </form>
              </section>

              {/* Staff Withdrawals Card */}
              <section className="led-card" id="staff-withdrawal-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2">
                    <BadgeIcon name="ui-shift" size="sm" /> เมนูพนักงานเบิก (ระบุชื่อพนักงาน)
                  </h3>
                  <span className="text-[11px] font-bold text-[#94A3B8]">
                    ลงบัญชีหมวด &ldquo;พนักงานเบิก&rdquo; + หักตามกระเป๋าเงินที่เลือก
                  </span>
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
                      {[
                        ...new Set([
                          "นอต",
                          "หนอน",
                          ...(batchOv?.employeeTotals.map((e) => e.employeeName) ?? []),
                          "บอส",
                          "แบงค์",
                          "เอ็ม",
                          "บอย",
                        ]),
                      ]
                        .slice(0, 7)
                        .map((nm) => (
                          <button
                            key={nm}
                            type="button"
                            onClick={() => setDrawName(nm)}
                            className={`min-h-[34px] rounded-xl border px-3 text-xs font-extrabold transition ${
                              drawName === nm
                                ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                                : "border-[#00A651]/28 bg-[#14231A] text-white hover:border-[#00A651]/60"
                            }`}
                          >
                            {nm}
                          </button>
                        ))}
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label>
                        ชื่อพนักงาน
                        <input
                          id="withdraw-emp-name"
                          value={drawName}
                          onChange={(e) => setDrawName(e.target.value)}
                          placeholder="เช่น นอต / หนอน / บอย"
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
                          className={`min-h-[38px] rounded-xl border px-3 py-1.5 font-sans tabular-nums text-xs font-extrabold transition ${
                            drawAmt === String(v)
                              ? "border-[#FFC400] bg-[#FFC400] text-[#050816]"
                              : "border-white/15 bg-[#14231A] text-[#FFC400]"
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
                      advancedBy={drawAdvBy}
                      onAdvancedByChange={setDrawAdvBy}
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
                      disabled={!canEdit || busy || !drawName.trim() || !(Number(drawAmt) > 0)}
                    >
                      {busy ? <Loader2 size={15} className="animate-spin" /> : <BadgeIcon name="ui-verify" size="xs" />}
                      <span>{canEdit ? "บันทึกพนักงานเบิก" : "เฉพาะเจ้าของร้าน (ปลดล็อก PIN เจ้าของ)"}</span>
                    </button>
                  </form>

                  {/* Per-employee totals + recent withdrawals */}
                  <div className="grid content-start gap-2.5 rounded-2xl border border-white/10 bg-[#07100B] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-white">สรุปยอดเบิกรายคน (เดือนนี้)</p>
                      <OpenUnifiedHistoryButton
                        id="ledger-draw-open-unified-history"
                        category="perks_draw"
                        label="ดูประวัติเบิก & โควต้ารวม"
                      />
                    </div>
                    {!batchOv?.employeeTotals.length ? (
                      <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
                        <img src="/brand/mascot/3064.webp" alt="ยังไม่มีรายการเบิก" className="h-16 w-16 object-contain opacity-90" />
                        <p className="text-xs text-[#94A3B8]">ยังไม่มีประวัติพนักงานเบิก</p>
                      </div>
                    ) : (
                      <div className="grid gap-1.5">
                        {batchOv.employeeTotals.map((emp) => (
                          <div
                            key={emp.employeeName}
                            className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0C1510] px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-extrabold text-white">{emp.employeeName}</span>
                              <span className="ml-1.5 text-[11px] text-[#94A3B8]">({emp.count} ครั้ง)</span>
                            </div>
                            <div className="text-right font-sans tabular-nums">
                              <span className="text-[11px] text-[#94A3B8]">วันนี้ {baht(emp.todayTotal)} · </span>
                              <b className="text-[#FFC400]">เดือนนี้ {baht(emp.monthTotal)}</b>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {(batchOv?.withdrawals.length ?? 0) > 0 && (
                      <div className="mt-1 border-t border-white/10 pt-2">
                        <p className="mb-1 text-[11px] font-bold text-[#94A3B8]">รายการเบิกล่าสุด</p>
                        <div className="grid max-h-36 gap-1 overflow-y-auto pr-1">
                          {batchOv?.withdrawals.slice(0, 6).map((w) => (
                            <div key={w.id} className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="truncate text-white">
                                <b>{w.employeeName}</b> {w.note ? `· ${w.note}` : ""}{" "}
                                <span className="text-[#94A3B8]">({tm(w.at)})</span>
                              </span>
                              <div className="flex shrink-0 items-center gap-1.5">
                                <span className="font-sans tabular-nums font-bold text-[#EF4444]">-{baht(w.amount)}</span>
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!confirm(`ลบรายการเบิกของ ${w.employeeName} (${baht(w.amount)})?`)) return;
                                      try {
                                        await staffDeleteWithdrawal({ data: { token, id: w.id } });
                                        await reload();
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
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 3: ADVANCE PAYMENTS BY PAYER (นอต vs หนอน) + EDITABLE HISTORY
         ═══════════════════════════════════════════════════════════════════════ */}
      {tab === "advance" && (
        <div className="grid grid-cols-1 gap-4" id="ledger-advance-panel">
          <section className="led-card">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div className="flex items-center gap-2.5">
                <BadgeIcon name="ui-verify" size="md" />
                <div>
                  <h3 className="!m-0 text-sm font-extrabold text-white">
                    จัดการสำรองจ่ายแยกตามผู้จ่าย (นอต / หนอน)
                  </h3>
                  <p className="text-[11px] text-[#94A3B8]">
                    แยกยอดค้างคืนและประวัติการสำรองจ่ายของ นอต และ หนอน ชัดเจน กดเคลียร์คืนรายคนหรือแก้ไขกรณีลงผิดได้ทันที
                  </p>
                </div>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setExPocket1("advance");
                    setTab("expense");
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#A6FF00] px-3.5 text-xs font-extrabold text-[#050816]"
                >
                  <BadgeIcon name="ui-plus" size="xs" />
                  <span>ลงรายการสำรองจ่ายใหม่</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(pockets.advance.byPayer ?? []).map((p) => {
                const st = advancePayerStyle(p.payer);
                return (
                  <div
                    key={p.payer}
                    id={`advance-card-${p.payer}`}
                    className={`grid gap-2.5 rounded-2xl border p-4 ${st.cardCls}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-black ${st.badgeCls}`}>
                          สำรองจ่ายโดย {p.payer}
                        </span>
                        <p className={`mt-2 font-sans text-3xl font-black tabular-nums ${st.accentText}`}>
                          {baht(p.pending)}
                        </p>
                        <p className="text-[11px] text-[#94A3B8]">
                          ยอดรอคืน · วันนี้ {baht(p.today)} · เคลียร์แล้ว {baht(p.cleared)} ({p.count} รายการ)
                        </p>
                      </div>
                    </div>

                    {canEdit && p.pending > 0 && (
                      <div className="flex flex-wrap gap-2 border-t border-white/10 pt-2.5">
                        <button
                          type="button"
                          id={`clear-adv-cash-${p.payer}`}
                          disabled={busy || pockets.counterCash.available < p.pending}
                          onClick={() => void clearAdvanceFrom("counter_cash", p.payer)}
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#00A651] px-3 text-xs font-extrabold text-white transition hover:brightness-110 disabled:opacity-35"
                        >
                          <BadgeIcon name="ui-cash" size="2xs" />
                          <span>คืนให้ {p.payer} (จากสด)</span>
                        </button>
                        <button
                          type="button"
                          id={`clear-adv-wc-${p.payer}`}
                          disabled={busy || pockets.workingCapital.available < p.pending}
                          onClick={() => void clearAdvanceFrom("working_capital", p.payer)}
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FFC400] px-3 text-xs font-extrabold text-[#050816] transition hover:brightness-105 disabled:opacity-35"
                        >
                          <BadgeIcon name="ui-qr-scan" size="2xs" />
                          <span>คืนให้ {p.payer} (จากพักทุน)</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Filter Pills for Advance History */}
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "ทั้งหมด" },
                  { id: "นอต", label: "เฉพาะ นอต" },
                  { id: "หนอน", label: "เฉพาะ หนอน" },
                  { id: "pending", label: "รอคืนเงิน" },
                  { id: "cleared", label: "เคลียร์คืนแล้ว" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("filter");
                    setAdvFilter(f.id);
                  }}
                  className={`min-h-[36px] rounded-xl border px-3 text-xs font-extrabold transition ${
                    advFilter === f.id
                      ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                      : "border-white/12 bg-[#14231A] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </section>

          <TransactionHistoryList
            title="ประวัติรายการสำรองจ่าย (กดปุ่มดินสอเพื่อแก้ชื่อ นอต/หนอน หรือยอดเงินได้ทันที)"
            emptyText="ยังไม่มีรายการสำรองจ่ายในตัวกรองนี้"
            items={filteredAdvanceFeed}
            canEdit={canEdit}
            onEdit={handleEditTx}
            onDelete={handleDeleteTx}
          />
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 4: SLIP OCR & FULL TRANSACTION HISTORY
         ═══════════════════════════════════════════════════════════════════════ */}
      {tab === "history" && (
        <div className="grid grid-cols-1 gap-4">
          {canEdit && (
            <section className="led-card" id="ledger-slip-ocr-section">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2">
                  <img
                    src={BRAND_ASSETS.ops_modern.scan_qr}
                    alt=""
                    aria-hidden="true"
                    width={20}
                    height={20}
                    loading="lazy"
                    decoding="async"
                    className="size-5 shrink-0 object-contain"
                  />
                  <span>สแกนสลิปโอน &amp; จับคู่สินค้า (เข้าเงินพักทุนอัตโนมัติ)</span>
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  {slip && (
                    <StatusPill
                      status="ocr"
                      id="ledger-ocr-verified-badge"
                      label={slip.amount ? undefined : "OCR MANUAL"}
                    />
                  )}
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
                      id="ledger-ocr-manual-btn"
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        setSlip({ amount: 50, ref: null, bank: "PromptPay", dateIso: new Date().toISOString(), raw: "" });
                      }}
                      className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300"
                    >
                      กรอกยอดเอง
                    </button>
                  )}
                </div>
              </div>
              <label className={`led-drop mt-2 ${ocrBusy ? "relative overflow-hidden" : ""}`}>
                {ocrBusy && <span className="jg-scan-beam" aria-hidden="true" />}
                {ocrBusy ? <Loader2 className="animate-spin" size={22} /> : <Camera size={22} />}
                <span>
                  {ocrBusy
                    ? `กำลังอ่านสลิป ${Math.round(ocrPct * 100)}%`
                    : "ถ่าย/เลือกรูปสลิป (คำนวณรายรับ · จับคู่สินค้า · ดันยอดเงินพักทุนอัตโนมัติ)"}
                </span>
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
              {(!slip || ocrError) && !ocrBusy && (
                <p role={ocrError ? "alert" : undefined} className={`mt-2 rounded-xl border px-3 py-2 text-xs ${ocrError ? "border-rose-400/40 bg-rose-950/30 text-rose-200" : "border-white/10 bg-white/[.03] text-white/60"}`}>
                  {ocrError ?? "ยังไม่มีรูปสลิป · เลือกหรือถ่ายภาพเพื่อเริ่มอ่าน OCR"}
                </p>
              )}

              {completedReceipt && (
                <div
                  className="mt-3 rounded-2xl border-2 border-emerald-500/60 bg-gradient-to-br from-emerald-950 via-[#07180f] to-[#050b08] p-3.5 text-white shadow-lg"
                  id="completed-sale-card"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-amber-400/25 pb-2">
                    <div>
                      <p className="font-sans tabular-nums text-xs font-bold text-amber-300">ออเดอร์ {completedReceipt.orderCode}</p>
                      <p className="text-lg font-black text-emerald-400">รายรับ +{baht(completedReceipt.incomeAmount)}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <img
                        src={BRAND_ASSETS.screens_staff.badge_ocr_verified}
                        alt="AI OCR Verified"
                        width={108}
                        height={24}
                        loading="lazy"
                        decoding="async"
                        className="h-6 w-auto object-contain"
                      />
                      <BrandStatusBadge kind="paid" size="xs" />
                      <button
                        type="button"
                        onClick={() => setCompletedReceipt(null)}
                        className="rounded-lg p-1 text-white/60 hover:text-white"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center gap-3">
                    {completedReceipt.productImage && (
                      <img
                        src={completedReceipt.productImage}
                        alt={completedReceipt.productName}
                        loading="lazy"
                        decoding="async"
                        className="size-16 shrink-0 rounded-xl border border-amber-400/60 object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold text-amber-300">สินค้าที่ขาย</p>
                      <p className="truncate text-sm font-extrabold text-white">{completedReceipt.productSummary}</p>
                      <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[11px]">
                        <div className="rounded-lg bg-white/8 px-2 py-1">
                          <span className="text-white/60">ทำรายการโดย:</span>{" "}
                          <b className="text-amber-300">{completedReceipt.staffName}</b>
                        </div>
                        <div className="rounded-lg bg-white/8 px-2 py-1">
                          <span className="text-white/60">วันที่:</span> <b>{completedReceipt.dateText}</b>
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[#94A3B8]">
                        {slip.bank ?? "สลิปโอนเข้า"}
                        {slip.dateIso ? ` · ${tm(slip.dateIso)}` : ""} — ตรวจยอดและเลือกสินค้า
                      </p>
                      <img
                        src={BRAND_ASSETS.screens_staff.badge_ocr_verified}
                        alt="OCR Verified"
                        width={108}
                        height={24}
                        loading="lazy"
                        decoding="async"
                        className="h-5 w-auto object-contain"
                      />
                    </div>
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
                        <p className="text-xs font-bold text-emerald-400">พบออเดอร์ยอดตรงกัน — กดเพื่อยืนยัน</p>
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
                            {linkOrder === m.code && <CheckCircle2 size={14} />} {m.code} · {baht(m.total)}{" "}
                            {m.summary ? `(${m.summary})` : ""} · {tm(m.at)}
                          </button>
                        ))}
                      </div>
                    )}

                    {prodMatches.length > 0 && (
                      <div className="grid gap-1.5">
                        <p className="flex items-center gap-1 text-xs font-bold text-amber-300">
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
                                  <img
                                    src={pm.image}
                                    alt={pm.shortLabel}
                                    decoding="async"
                                    className="size-8 shrink-0 rounded-lg object-cover"
                                  />
                                )}
                                <span className="min-w-0 flex-1 truncate">{pm.shortLabel}</span>
                                <span className="shrink-0 font-sans tabular-nums text-[11px]">{baht(pm.total)}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        className="led-chip inline-flex !min-h-[44px] items-center gap-1 px-3.5"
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
            </section>
          )}

              <TransactionHistoryList
                items={s?.feed ?? []}
                searchQuery={historySearch}
            canEdit={canEdit}
            onEdit={handleEditTx}
            onDelete={handleDeleteTx}
          />
        </div>
      )}

      {financeTab && (
        <FinanceControlModal
          open={Boolean(financeTab)}
          initialTab={financeTab}
          onClose={() => setFinanceTab(null)}
          token={token}
          isOwner={canEdit}
          staffName={staffName || "พนักงานหน้าร้าน"}
          pockets={pockets}
          setToast={setToast}
          onUpdated={() => {
            void reload();
          }}
        />
      )}
    </div>
  );
}
