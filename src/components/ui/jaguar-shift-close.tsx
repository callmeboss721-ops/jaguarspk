import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Calculator, ChevronDown, ChevronUp, ClipboardCopy, History, Loader2, Printer } from "@/components/staff/StaffLucide3DBridge";
import {
  staffCloseShift,
  staffShiftSummary,
  type ShiftCloseRecord,
  type ShiftSummary,
} from "@/lib/ops-api";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { announceVoice } from "@/lib/voice";
import {
  FastCashCounter,
  THAI_DENOMS,
  ThaiCashBreakdownStrip,
  type DenomCounts,
} from "@/components/ui/thai-cash";
import { FintechAmountKeypad } from "@/components/ui/fintech-keypad";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import { BadgeIcon, productBadgeIconName } from "@/components/ui/badge-icon";
import { FinanceControlModal, type FinanceControlTab } from "@/components/ui/lazy-staff-modules";
import { staffTelegramTest } from "@/lib/admin-api";
import { BRAND_ASSETS, getModernProductIcon } from "@/lib/brand-assets";
import { OpenUnifiedHistoryButton } from "@/components/ui/open-unified-history-button";
import { fetchStaffShift, getCachedStaffShift, invalidateStaffGroups } from "@/lib/staff-query";
import { fireActionFx } from "@/lib/action-fx";
import { StatusPill } from "@/components/ui/status-pill";
import { shiftSalesBreakdown } from "@/lib/sales-totals";

function fmtDateTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("th-TH", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function JaguarShiftClose({
  token,
  staffName,
  onError,
  setToast,
  onClosed,
}: {
  token: string;
  staffName: string;
  onError: (e: unknown) => void;
  setToast: (t: { msg: string; error?: boolean } | null) => void;
  onClosed?: () => void;
}) {
  const cachedInit = getCachedStaffShift();
  const [summary, setSummary] = useState<ShiftSummary | null>(cachedInit);
  const [loading, setLoading] = useState(() => cachedInit === null);
  const [cashCounted, setCashCounted] = useState(() => (cachedInit ? String(cachedInit.cashExpected) : ""));
  const [cashTouched, setCashTouched] = useState(false);
  const [safeTransfer, setSafeTransfer] = useState("0");
  const [safeTouched, setSafeTouched] = useState(false);
  const [denomCounts, setDenomCounts] = useState<DenomCounts>({});
  const [showFastCounter, setShowFastCounter] = useState(false);
  const [showCashAudit, setShowCashAudit] = useState(false);
  const [detailsCollapsed, setDetailsCollapsed] = useState(false);
  const [historyCollapsed, setHistoryCollapsed] = useState(false);
  const [countMode, setCountMode] = useState<"keypad" | "notes">("notes");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [tgSent, setTgSent] = useState(false);
  const [lastClosed, setLastClosed] = useState<ShiftCloseRecord | null>(null);
  const [financeTab, setFinanceTab] = useState<FinanceControlTab | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);

  const load = useCallback(
    async (force = false) => {
      if (force) setLoading(true);
      try {
        const s = await fetchStaffShift(token, force);
        setSummary(s);
        setCashCounted((cur) => (cur === "" ? String(s.cashExpected) : cur));
      } catch (e) {
        onError(e);
      } finally {
        setLoading(false);
      }
    },
    [token, onError],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const countedNum = cashCounted === "" ? (summary?.cashExpected ?? 0) : Math.max(0, Math.floor(Number(cashCounted) || 0));
  const diff = countedNum - (summary?.cashExpected ?? 0);
  const safeNum = Math.min(countedNum, Math.max(0, Math.floor(Number(safeTransfer) || 0)));
  const nextFloatNum = Math.max(0, countedNum - safeNum);

  const denomNoteSummary = THAI_DENOMS.filter((d) => (denomCounts[d.value] ?? 0) > 0)
    .map((d) => `฿${d.value}×${denomCounts[d.value]}`)
    .join(" ");

  // The cash field is prefilled with the expected amount, so an untouched field is not a count.
  const closeBlocker = !cashTouched
    ? "นับเงินสดในเก๊ะก่อน แล้วกรอกยอดที่นับได้จริง"
    : diff !== 0 && !note.trim()
      ? "ยอดไม่ตรง ใส่เหตุผลในช่องหมายเหตุก่อนปิดกะ"
      : null;

  const submitClose = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || closeBlocker) return;
    unlockSfx();
    setBusy(true);
    try {
      const fullNote = [note.trim(), denomNoteSummary ? `[นับแบงค์: ${denomNoteSummary}]` : ""]
        .filter(Boolean)
        .join(" ")
        .slice(0, 200);
      const rec = await staffCloseShift({
        data: {
          token,
          cashCounted: countedNum,
          safeTransferAmount: safeNum,
          staffLabel: staffName,
          note: fullNote || undefined,
        },
      });
      setLastClosed(rec);
      setNote("");
      setDenomCounts({});
      setSafeTransfer("0");
      playSfx("shiftClose");
      announceVoice("shift_closed", { delayMs: 180 });
      setToast({
        msg:
          rec.safeTransferAmount > 0
            ? `ปิดกะ #${rec.id} แล้ว · ส่งเซฟเจ้าของ ฿${rec.safeTransferAmount.toLocaleString("th-TH")} · ตั้งต้นเก๊ะกะถัดไป ฿${rec.nextOpeningFloat.toLocaleString("th-TH")}`
            : `บันทึกสรุปปิดกะ #${rec.id} และตั้งต้นเก๊ะกะถัดไป ฿${rec.nextOpeningFloat.toLocaleString("th-TH")} เรียบร้อย`,
      });
      await invalidateStaffGroups(["shift", "ledger", "vault", "pockets", "dashboard", "orders"]);
      onClosed?.();
      const fresh = await fetchStaffShift(token, true);
      setSummary(fresh);
      setCashCounted(String(fresh.cashExpected));
      setCashTouched(false);
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  };

  const buildReportText = (rec?: ShiftCloseRecord | null) => {
    const s = rec
      ? {
          openingFloat: rec.openingFloat,
          cashSalesIn: rec.cashSalesIn,
          cashExpensesOut: rec.cashExpensesOut,
          counterWithdrawalsOut: rec.counterWithdrawalsOut,
          cashExpected: rec.cashExpected,
          cashCounted: rec.cashCounted,
          cashDiff: rec.cashDiff,
          safeTransferAmount: rec.safeTransferAmount,
          nextOpeningFloat: rec.nextOpeningFloat,
          qrTotal: rec.qrTotal,
          deliveryTotal: rec.deliveryTotal,
          grandTotal: rec.grandTotal,
          orderCount: rec.orderCount,
          stampCount: rec.stampCount,
          redeemCount: rec.redeemCount,
          staff: rec.staffLabel || staffName || "พนักงานหน้าร้าน",
          when: fmtDateTime(rec.createdAt),
          note: rec.note,
        }
      : {
          openingFloat: summary?.openingFloat ?? 0,
          cashSalesIn: summary?.cashSalesIn ?? 0,
          cashExpensesOut: summary?.cashExpensesOut ?? 0,
          counterWithdrawalsOut: summary?.counterWithdrawalsOut ?? 0,
          cashExpected: summary?.cashExpected ?? 0,
          cashCounted: countedNum,
          cashDiff: diff,
          safeTransferAmount: safeNum,
          nextOpeningFloat: nextFloatNum,
          qrTotal: summary?.qrTotal ?? 0,
          deliveryTotal: summary?.deliveryTotal ?? 0,
          grandTotal: summary?.grandTotal ?? 0,
          orderCount: summary?.orderCount ?? 0,
          stampCount: summary?.stampCount ?? 0,
          redeemCount: summary?.redeemCount ?? 0,
          staff: staffName || "พนักงานหน้าร้าน",
          when: fmtDateTime(new Date().toISOString()),
          note: note.trim() || null,
        };
    const diffLabel = s.cashDiff === 0 ? "ตรงเป๊ะ (฿0)" : s.cashDiff > 0 ? `เกิน +฿${s.cashDiff}` : `ขาด -฿${Math.abs(s.cashDiff)}`;
    const us = summary?.unitSummary;
    const unitLine =
      !rec && us
        ? `จำนวนขายออก: ${us.bottles} ขวด · ${us.grams} กรัม · ${us.packs} ซอง${us.pieces > 0 ? ` · ${us.pieces} ชุด/แผง` : ""}`
        : null;
    return [
      `สรุปปิดกะหน้าร้าน JAGUAR SPK`,
      `เวลา: ${s.when}`,
      `พนักงาน: ${s.staff}`,
      `----------------`,
      `ยอดเปิดเก๊ะ: ฿${s.openingFloat}`,
      `+ รับเงินสดหน้าร้าน: ฿${s.cashSalesIn}`,
      `- รายจ่ายเงินสด: ฿${s.cashExpensesOut}`,
      `- เบิกเงินสดเคาน์เตอร์: ฿${s.counterWithdrawalsOut}`,
      `= เงินสดตามระบบควรมี: ฿${s.cashExpected}`,
      `เงินสด (นับจริง): ฿${s.cashCounted} [${diffLabel}]`,
      `ตัดยอดเข้าเซฟเจ้าของ: ฿${s.safeTransferAmount}`,
      `เงินทอนตั้งต้นกะถัดไป: ฿${s.nextOpeningFloat}`,
      `เงินโอน / QR หน้าร้าน: ฿${s.qrTotal}`,
      ...(s.deliveryTotal > 0 ? [`เดลิเวอรี่เดิม: ฿${s.deliveryTotal}`] : []),
      `ยอดขายรวมทั้งหมด: ฿${s.grandTotal} (${s.orderCount} บิล)`,
      ...(unitLine ? [unitLine] : []),
      `ปั๊มแต้ม: +${s.stampCount} · แลกฟรี: ${s.redeemCount}`,
      ...(s.note ? [`หมายเหตุ: ${s.note}`] : []),
    ].join("\n");
  };

  const copySummary = async (rec?: ShiftCloseRecord | null) => {
    unlockSfx();
    try {
      const text = buildReportText(rec);
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        // In-app WebView (LINE/Telegram) fallback
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        if (!ok) throw new Error("copy failed");
      }
      playSfx("save");
      setToast({ msg: "คัดลอกสรุปปิดกะแล้ว วางส่ง LINE เจ้าของร้านได้เลย" });
    } catch {
      playSfx("error");
      setToast({ msg: "คัดลอกไม่สำเร็จ", error: true });
    }
  };

  const printReport = (rec?: ShiftCloseRecord | null) => {
    unlockSfx();
    const win = window.open("", "_blank", "width=340,height=640");
    if (!win) {
      playSfx("error");
      setToast({ msg: "เบราว์เซอร์บล็อกหน้าต่างพิมพ์", error: true });
      return;
    }
    playSfx("tap");
    const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const text = esc(buildReportText(rec)).replace(/\n/g, "<br>");
    const topRows = (summary?.topItems ?? [])
      .map(
        (i) =>
          `<tr><td>${esc(i.name)} (${i.displayQty ?? i.qty} ${esc(i.unitLabel ?? "ชิ้น")})</td><td style="text-align:right">฿${i.revenue}</td></tr>`,
      )
      .join("");
    win.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>สรุปปิดกะ JAGUAR SPK</title>
      <style>
        @page { size: 80mm auto; margin: 4mm; }
        body { font-family: ui-monospace, Menlo, monospace; width: 72mm; margin: 0 auto; color: #000; font-size: 12px; line-height: 1.5; }
        h1 { text-align: center; font-size: 16px; margin: 0 0 6px; }
        hr { border: 0; border-top: 1px dashed #000; margin: 8px 0; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 2px 0; }
      </style></head><body>
      <h1>JAGUAR SPK · ใบสรุปปิดกะ</h1>
      <div>${text}</div>
      ${topRows ? `<hr><p style="margin:0 0 4px;font-weight:700">สรุปจำนวนขายออกในกะ</p><table>${topRows}</table>` : ""}
      <script>window.onload=()=>{window.print();}</script></body></html>`);
    win.document.close();
  };

  const exportVipCardPng = async (rec?: ShiftCloseRecord | null) => {
    unlockSfx();
    const s = summary;
    const grand = rec ? rec.grandTotal : (s?.grandTotal ?? 0);
    const cash = rec ? rec.cashExpected : (s?.cashExpected ?? 0);
    const qr = rec ? rec.qrTotal : (s?.qrTotal ?? 0);
    const deliv = rec ? rec.deliveryTotal : (s?.deliveryTotal ?? 0);
    const orders = rec ? rec.orderCount : (s?.orderCount ?? 0);
    const stamps = rec ? rec.stampCount : (s?.stampCount ?? 0);
    const safeAmt = rec ? rec.safeTransferAmount : safeNum;
    const nextFloat = rec ? rec.nextOpeningFloat : nextFloatNum;
    const diffVal: number | null = rec ? rec.cashDiff : (cashCounted.trim() === "" ? null : diff);
    const who = rec ? (rec.staffLabel || staffName || "พนักงานกะดึก") : (staffName || "พนักงานกะดึก");
    const period = `${fmtDateTime(s?.sinceAt ?? new Date().toISOString())} → ${fmtDateTime(rec ? rec.createdAt : new Date().toISOString())}`;

    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 680;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      playSfx("error");
      setToast({ msg: "ไม่สามารถสร้างภาพใบเสร็จได้", error: true });
      return;
    }

    // Luxury Emerald-Obsidian gradient backdrop
    const bg = ctx.createLinearGradient(0, 0, 1200, 680);
    bg.addColorStop(0, "#05190f");
    bg.addColorStop(0.55, "#0b2a19");
    bg.addColorStop(1, "#1b1406");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1200, 680);

    // Ambient gold & emerald radial glows
    const g1 = ctx.createRadialGradient(1080, 90, 20, 1080, 90, 320);
    g1.addColorStop(0, "rgba(245,158,11,0.28)");
    g1.addColorStop(1, "rgba(245,158,11,0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 1200, 680);

    const g2 = ctx.createRadialGradient(140, 580, 20, 140, 580, 320);
    g2.addColorStop(0, "rgba(16,185,129,0.22)");
    g2.addColorStop(1, "rgba(16,185,129,0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, 1200, 680);

    // Brushed-gold double frame
    const goldGrad = ctx.createLinearGradient(0, 0, 1200, 680);
    goldGrad.addColorStop(0, "#fbbf24");
    goldGrad.addColorStop(0.5, "#fde68a");
    goldGrad.addColorStop(1, "#d97706");
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 4;
    ctx.strokeRect(22, 22, 1156, 636);
    ctx.strokeStyle = "rgba(251,191,36,0.28)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(34, 34, 1132, 612);

    // Brand logo image
    try {
      const logo = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = "/brand/jaguar-spk-brand-id-2026-emblem.png";
      });
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(64, 58, 84, 84, 18);
      ctx.clip();
      ctx.drawImage(logo, 64, 58, 84, 84);
      ctx.restore();
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(64, 58, 84, 84, 18);
      ctx.stroke();
    } catch {
      // Ignore logo load error
    }

    // Header typography
    ctx.fillStyle = "#fcd34d";
    ctx.font = "800 18px system-ui, -apple-system, sans-serif";
    ctx.fillText("JAGUAR SPK · ใบเสร็จปิดกะ VIP", 170, 86);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 34px system-ui, -apple-system, sans-serif";
    ctx.fillText("ใบเสร็จทองสรุปยอดปิดกะ", 170, 128);

    // Grand Total right-aligned
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(253,230,138,0.85)";
    ctx.font = "700 16px system-ui, -apple-system, sans-serif";
    ctx.fillText("ยอดขายรวมทั้งกะ", 1134, 82);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "900 54px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(`฿${grand.toLocaleString("th-TH")}`, 1134, 138);
    ctx.textAlign = "left";

    // Divider line
    ctx.strokeStyle = "rgba(251,191,36,0.3)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(64, 174);
    ctx.lineTo(1136, 174);
    ctx.stroke();

    // 4 KPI Cards
    const cards = [
      { label: "เงินสดในเก๊ะ (ตามระบบ)", val: `฿${cash.toLocaleString("th-TH")}`, color: "#6ee7b7", border: "rgba(52,211,153,0.45)" },
      { label: "โอน / คิวอาร์โค้ด", val: `฿${qr.toLocaleString("th-TH")}`, color: "#7dd3fc", border: "rgba(56,189,248,0.45)" },
      { label: "ส่งเข้าเซฟ / ตั้งต้นกะถัดไป", val: `฿${safeAmt.toLocaleString("th-TH")} / ฿${nextFloat.toLocaleString("th-TH")}`, color: "#fde68a", border: "rgba(251,191,36,0.45)" },
      {
        label: `ส่วนต่างเงินสด (เดลิเวอรี่ ฿${deliv.toLocaleString("th-TH")})`,
        val: diffVal === null ? "รอตรวจนับ" : diffVal === 0 ? "ครบตรงยอด" : `${diffVal > 0 ? "+" : ""}฿${diffVal.toLocaleString("th-TH")}`,
        color: diffVal === null ? "#cbd5e1" : diffVal === 0 ? "#6ee7b7" : diffVal > 0 ? "#7dd3fc" : "#fda4af",
        border: "rgba(255,255,255,0.22)",
      },
    ];
    cards.forEach((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 64 + col * 548;
      const y = 204 + row * 168;
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.roundRect(x, y, 524, 144, 18);
      ctx.fill();
      ctx.strokeStyle = c.border;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "rgba(255,255,255,0.72)";
      ctx.font = "700 18px system-ui, -apple-system, sans-serif";
      ctx.fillText(c.label, x + 26, y + 48);
      ctx.fillStyle = c.color;
      ctx.font = idx === 2 ? "900 34px ui-monospace, SFMono-Regular, monospace" : "900 44px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText(c.val, x + 26, y + 108);
    });

    // Footer bar
    ctx.strokeStyle = "rgba(251,191,36,0.25)";
    ctx.beginPath();
    ctx.moveTo(64, 566);
    ctx.lineTo(1136, 566);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.fillText(`ผู้ปิดกะ: ${who}   ·   ทั้งหมด ${orders} บิล   ·   แจกแสตมป์ ${stamps} ดวง`, 64, 610);
    ctx.textAlign = "right";
    ctx.fillStyle = "#fcd34d";
    ctx.font = "700 18px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(period, 1134, 610);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) {
      playSfx("error");
      setToast({ msg: "บันทึกภาพใบเสร็จไม่สำเร็จ", error: true });
      return;
    }
    const filename = `JAGUAR-SPK-VIP-SHIFT-${new Date().toISOString().slice(0, 10)}.png`;
    try {
      const file = new File([blob], filename, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "JAGUAR SPK · ใบเสร็จทองปิดกะ VIP" });
        playSfx("vipFanfare");
        setToast({ msg: "แชร์ภาพใบเสร็จทอง VIP เรียบร้อย" });
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      // Fallback to direct download
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    playSfx("vipFanfare");
    setToast({ msg: "บันทึกภาพใบเสร็จทอง VIP (PNG) แล้ว ส่งเข้า Telegram/LINE ได้เลย" });
  };

  if (loading && !summary) {
    return (
      <div className="flex justify-center py-10 text-[var(--fy-fg-m)]">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  const activeOpening = lastClosed?.openingFloat ?? summary?.openingFloat ?? 0;
  const activeCashIn = lastClosed?.cashSalesIn ?? summary?.cashSalesIn ?? 0;
  const activeCashExpenses = lastClosed?.cashExpensesOut ?? summary?.cashExpensesOut ?? 0;
  const activeWithdrawals = lastClosed?.counterWithdrawalsOut ?? summary?.counterWithdrawalsOut ?? 0;
  const activeExpected = lastClosed?.cashExpected ?? summary?.cashExpected ?? 0;
  const activeCounted = lastClosed ? lastClosed.cashCounted : countedNum;
  const activeDiff = lastClosed ? lastClosed.cashDiff : diff;
  const activeSafe = lastClosed ? lastClosed.safeTransferAmount : safeNum;
  const activeNextFloat = lastClosed ? lastClosed.nextOpeningFloat : nextFloatNum;
  const cashMovements = summary?.cashMovements ?? [];
  // Single source of truth — cash + transfer (+ other) always equals net sales.
  const sales = shiftSalesBreakdown({
    cashSalesIn: activeCashIn,
    qrTotal: lastClosed?.qrTotal ?? summary?.qrTotal ?? 0,
    deliveryTotal: lastClosed?.deliveryTotal ?? summary?.deliveryTotal ?? 0,
    grandTotal: lastClosed?.grandTotal ?? summary?.grandTotal ?? 0,
  });

  const applyKeepFloat = (keepBaht: number) => {
    unlockSfx();
    playSfx("tap");
    const toSafe = Math.max(0, countedNum - keepBaht);
    setSafeTransfer(String(toSafe));
  };

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" id="staff-shift-panel">
      <MedallionSectionHeader
        domain="finance"
        icon={BRAND_ASSETS.ops_modern.shift_safe}
        title="สรุปปิดกะหน้าร้าน · นับเงินสด & ตัดยอดเข้าเซฟเจ้าของ"
        subtitle={`นับยอดตั้งแต่ ${summary ? fmtDateTime(summary.sinceAt) : "—"} · ${summary?.orderCount ?? 0} บิลหน้าร้าน${summary && summary.cancelledCount > 0 ? ` (ยกเลิก ${summary.cancelledCount})` : ""}`}
        actions={
          <>
            <button
              type="button"
              id="shift-open-finance-cashier"
              onClick={() => {
                unlockSfx();
                playSfx("drawerOpen");
                setFinanceTab("cashier");
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#00A651] bg-[#A6FF00] px-3 text-xs font-black text-[#0B1114] transition hover:brightness-105 active:scale-95"
            >
              <BadgeIcon name="fin-cashier" size="2xs" />
              <span>จัดการเก๊ะ / เซฟ</span>
            </button>
            <button
              type="button"
              id="shift-quick-close"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                document.getElementById("shift-close-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
                window.setTimeout(() => document.getElementById("shift-cash-input")?.focus({ preventScroll: true }), 380);
              }}
              className="jg-action-spring inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#FFC400]/65 bg-[#FFC400]/16 px-3 text-xs font-extrabold text-amber-700 hover:border-[#FFC400] hover:bg-[#FFC400]/26 dark:text-[#FFC400]"
            >
              <BadgeIcon name="staff-cashbox" size="2xs" />
              <span>ปิดกะด่วน</span>
            </button>
            {/* ส่งออก / เครื่องมือ ▾ — secondary actions grouped to keep the banner to 3 controls */}
            <div className="relative" id="shift-tools-menu">
              <button
                type="button"
                id="shift-tools-toggle"
                aria-haspopup="menu"
                aria-expanded={toolsOpen}
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setToolsOpen((v) => !v);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--fy-border-strong)] bg-[var(--fy-surface-2)] px-3 text-xs font-bold text-[var(--fy-fg)] transition hover:border-[#00A651]/55 active:scale-95"
              >
                <BadgeIcon name="ui-export" size="xs" />
                <span>ส่งออก / เครื่องมือ</span>
                <ChevronDown size={13} className={`transition-transform ${toolsOpen ? "rotate-180" : ""}`} />
              </button>
              {toolsOpen && (
                <>
                  <button
                    type="button"
                    aria-label="ปิดเมนูเครื่องมือ"
                    className="fixed inset-0 z-40 cursor-default bg-transparent"
                    onClick={() => setToolsOpen(false)}
                  />
                  <div
                    role="menu"
                    className="jg-pop-in absolute right-0 top-[calc(100%+6px)] z-50 grid w-56 gap-1 rounded-2xl border border-[var(--fy-border-strong)] bg-[var(--fy-card)] p-1.5 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.55)] backdrop-blur-xl"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      className="flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-left text-xs font-bold text-[var(--fy-fg)] hover:bg-[var(--fy-surface-2)]"
                      onClick={() => {
                        setToolsOpen(false);
                        void exportVipCardPng(lastClosed);
                      }}
                      id="shift-export-vip-png"
                    >
                      <BadgeIcon name="ui-export" size="xs" />
                      <span>ภาพสรุปกะ (PNG)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-left text-xs font-bold text-[var(--fy-fg)] hover:bg-[var(--fy-surface-2)]"
                      onClick={() => {
                        setToolsOpen(false);
                        void copySummary(lastClosed);
                      }}
                      id="shift-copy-summary"
                    >
                      <ClipboardCopy size={14} />
                      <span>คัดลอกสรุปส่ง LINE</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-left text-xs font-bold text-[var(--fy-fg)] hover:bg-[var(--fy-surface-2)]"
                      onClick={() => {
                        setToolsOpen(false);
                        printReport(lastClosed);
                      }}
                      id="shift-print-report"
                    >
                      <Printer size={14} />
                      <span>พิมพ์ใบสรุป 80 มม.</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-left text-xs font-bold text-[var(--fy-fg)] hover:bg-[var(--fy-surface-2)] disabled:opacity-50"
                      onClick={() => {
                        setToolsOpen(false);
                        unlockSfx();
                        playSfx("tap");
                        void load(true);
                      }}
                      disabled={loading}
                      id="shift-refresh"
                    >
                      <BadgeIcon name="ui-refresh" size="xs" className={loading ? "animate-spin" : ""} />
                      <span>อัปเดตยอดล่าสุด</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        }
      />

      {/* 1. Compact Top KPI Summary Strip (Immediately Scannable Above the Fold) */}
      <section
        id="golden-vip-shift-card"
        data-smart-section="ยอดสรุปกะ"
        aria-label="สรุปยอดสำคัญประจำกะ"
        className="grid grid-cols-2 gap-2 lg:grid-cols-4"
      >
        <div className="relative overflow-hidden rounded-2xl border border-[#FFC400]/35 bg-[var(--fy-card)] p-3">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#FFC400]" />
          <div className="flex items-center justify-between gap-2 text-[var(--fy-fg-m)]">
            <span className="text-[11px] font-bold">ตามระบบควรมีในเก๊ะ</span>
            <BadgeIcon name="staff-cashbox" size="xs" />
          </div>
          <p className="mt-1 font-sans text-xl font-black tabular-nums text-[var(--jg-gold)] sm:text-2xl" id="shift-cash-expected">
            ฿{activeExpected.toLocaleString("th-TH")}
          </p>
          <p className="mt-0.5 text-[10px] text-[var(--fy-fg-m)]">
            เปิดเก๊ะ ฿{activeOpening.toLocaleString("th-TH")} · จ่ายสด −฿{(activeCashExpenses + activeWithdrawals).toLocaleString("th-TH")}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-3">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#10B981]" />
          <div className="flex items-center justify-between gap-2 text-[var(--fy-fg-m)]">
            <span className="text-[11px] font-bold">ขายเงินสดกะนี้</span>
            <BadgeIcon name="fin-cashier" size="xs" />
          </div>
          <p className="mt-1 font-sans text-xl font-black tabular-nums text-[var(--jg-emerald)] sm:text-2xl" id="shift-cash-sales">
            ฿{sales.posCash.toLocaleString("th-TH")}
          </p>
          <p className="mt-0.5 text-[10px] text-[var(--fy-fg-m)]">
            {sales.otherCashIn > 0 ? (
              <>
                + รายรับสดอื่น ฿{sales.otherCashIn.toLocaleString("th-TH")} เข้าเก๊ะ (ไม่ใช่ยอดขาย)
              </>
            ) : (
              <>
                พนักงาน: <b className="text-[var(--fy-fg)]">{lastClosed?.staffLabel || staffName || "หน้าร้าน"}</b>
              </>
            )}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-3">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#38BDF8]" />
          <div className="flex items-center justify-between gap-2 text-[var(--fy-fg-m)]">
            <span className="text-[11px] font-bold">เงินโอน / QR (เข้าสำรองทุน)</span>
            <BadgeIcon name="fin-reserve" size="xs" />
          </div>
          <p className="mt-1 font-sans text-xl font-black tabular-nums text-[#0284C7] dark:text-[#38BDF8] sm:text-2xl" id="shift-qr-total">
            ฿{sales.transfer.toLocaleString("th-TH")}
          </p>
          <p className="mt-0.5 text-[10px] text-[var(--fy-fg-m)]">
            ซิงก์เข้าสำรองทุนหน้าร้านอัตโนมัติ
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-3">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#A6FF00]" />
          <div className="flex items-center justify-between gap-2 text-[var(--fy-fg-m)]">
            <span className="text-[11px] font-bold">ยอดขายรวมสุทธิกะนี้</span>
            <BadgeIcon name="ui-crown" size="xs" />
          </div>
          <p className="mt-1 font-sans text-xl font-black tabular-nums text-[var(--fy-fg)] sm:text-2xl" id="shift-grand-total">
            ฿{sales.net.toLocaleString("th-TH")}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold leading-tight tabular-nums text-[var(--fy-fg-m)]" id="shift-net-breakdown">
            สด ฿{sales.posCash.toLocaleString("th-TH")} + โอน ฿{sales.transfer.toLocaleString("th-TH")}
            {sales.other > 0 ? ` + เดลิเวอรี่ ฿${sales.other.toLocaleString("th-TH")}` : ""}
          </p>
          <p className="truncate text-[10px] text-[var(--fy-fg-m)]">
            {summary?.unitSummary
              ? `${summary.unitSummary.bottles} ขวด · ${summary.unitSummary.grams} กรัม · ${summary.unitSummary.packs} ซอง`
              : `${lastClosed?.orderCount ?? summary?.orderCount ?? 0} บิล · แต้ม +${lastClosed?.stampCount ?? summary?.stampCount ?? 0}`}
          </p>
        </div>
      </section>

      {/* 2. TOP PRIORITY: Step-Guided Actual Cash Count + Discrepancy + Collapsible Counter + Safe Split Form */}
      <form
        onSubmit={submitClose}
        id="shift-close-form"
        data-smart-section="นับเงินสด & ปิดกะ"
        className="grid min-w-0 grid-cols-1 gap-3.5 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-3.5 sm:p-4"
      >
        {/* 3-Step Guided Live Progress Strip */}
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2.5 py-2 text-[11px] font-extrabold"
          id="shift-step-guide"
          aria-label="ลำดับขั้นตอนการปิดกะ"
        >
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${
              !cashTouched
                ? "jg-step-pill-active border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                : "border-emerald-500/45 bg-emerald-500/14 text-emerald-400"
            }`}
          >
            <span>1. นับเงินสดจริง</span>
          </span>
          <span className="jg-step-arrow-bob text-[#00D4FF]">➜</span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${
              cashTouched && !safeTouched
                ? "jg-step-pill-active border-[#FFC400] bg-[#FFC400] text-[#050816]"
                : safeTouched
                  ? "border-amber-400/45 bg-amber-500/14 text-amber-300"
                  : "border-[var(--fy-border)] text-[var(--fy-fg-m)]"
            }`}
          >
            <span>2. ตัดยอดเข้าเซฟ</span>
          </span>
          <span className="jg-step-arrow-bob text-[#00E676]">➜</span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${
              cashTouched && safeTouched
                ? "jg-step-pill-active border-[#00E676] bg-[#00E676] text-[#050816]"
                : "border-[var(--fy-border)] text-[var(--fy-fg-m)]"
            }`}
          >
            <span>3. ยืนยันปิดกะ</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--fy-border)] pb-2.5">
          <div className="flex items-center gap-2">
            <BadgeIcon name="ui-verify" size="sm" />
            <div>
              <h2 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">
                1. เงินสดนับจริงในเก๊ะ &amp; ส่วนต่างเรียลไทม์
              </h2>
              <p className="text-[11px] text-[var(--fy-fg-m)]">
                กรอกยอดรวมทันที หรือกด &ldquo;นับละเอียด&rdquo; เพื่อคัดแบงก์และเหรียญย่อย
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              id="shift-toggle-fast-counter"
              aria-expanded={showFastCounter && countMode === "notes"}
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                if (showFastCounter && countMode === "notes") {
                  setShowFastCounter(false);
                } else {
                  setCountMode("notes");
                  setShowFastCounter(true);
                }
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition active:scale-95 ${
                showFastCounter && countMode === "notes"
                  ? "border-[#10B981] bg-[#A6FF00] text-[#0B1114]"
                  : "border-[var(--fy-border-strong)] bg-[var(--fy-surface-2)] text-[var(--fy-fg)] hover:border-[#00A651]/55"
              }`}
            >
              <Calculator size={13} />
              <span>{showFastCounter && countMode === "notes" ? "ซ่อนนับละเอียด" : "นับละเอียด (คัดแบงก์)"}</span>
            </button>
            <button
              type="button"
              id="shift-toggle-keypad"
              aria-expanded={showFastCounter && countMode === "keypad"}
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                if (showFastCounter && countMode === "keypad") {
                  setShowFastCounter(false);
                } else {
                  setCountMode("keypad");
                  setShowFastCounter(true);
                }
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition active:scale-95 ${
                showFastCounter && countMode === "keypad"
                  ? "border-[#10B981] bg-[#A6FF00] text-[#0B1114]"
                  : "border-[var(--fy-border-strong)] bg-[var(--fy-surface-2)] text-[var(--fy-fg-m)] hover:border-[#00A651]/55 hover:text-[var(--fy-fg)]"
              }`}
            >
              <span>แป้นตัวเลข</span>
            </button>
          </div>
        </div>

        {/* Immediate Top Cash Input + Live Discrepancy Pair */}
        <div className="grid grid-cols-1 min-w-0 gap-2.5 sm:grid-cols-2">
          <label
            className={`grid gap-1.5 rounded-xl p-2 text-xs font-bold text-[var(--fy-fg-m)] transition ${
              !cashTouched ? "jg-step-active-glow border border-[#00E676]/45 bg-[#00E676]/[0.05]" : ""
            }`}
          >
            <span className="flex items-center justify-between">
              <span>เงินสดนับจริง (บาท)</span>
              {!cashTouched && <span className="text-[10px] font-extrabold text-[#A6FF00]">แตะตรวจนับยอด</span>}
            </span>
            <input
              type="number"
              min={0}
              max={1000000}
              value={cashCounted}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => {
                setCashTouched(e.target.value !== "");
                setCashCounted(e.target.value);
                setDenomCounts({});
              }}
              className="min-h-[46px] rounded-xl border border-[var(--fy-border-strong)] bg-[var(--fy-bg)] px-3 font-mono text-xl font-black tabular-nums text-[var(--fy-fg)] focus:border-[#10B981] focus:outline-none sm:text-2xl"
              id="shift-cash-input"
            />
            {countedNum > 0 && <ThaiCashBreakdownStrip amount={countedNum} maxChips={5} size="xs" className="mt-0.5" />}
          </label>

          <div
            className={`flex flex-col justify-center rounded-xl border bg-[var(--fy-surface-2)] px-3.5 py-2.5 ${
              diff === 0
                ? "border-[#10B981]/45"
                : diff > 0
                  ? "border-[#FFC400]/50"
                  : "border-[#EF4444]/50"
            }`}
          >
            <span className="text-[11px] font-semibold text-[var(--fy-fg-m)]">
              ส่วนต่างเรียลไทม์ (นับจริง − ตามระบบควรมี ฿{activeExpected.toLocaleString("th-TH")})
            </span>
            <span
              className={`price mt-0.5 text-xl font-black tabular-nums sm:text-2xl ${
                diff === 0
                  ? "text-[var(--jg-emerald)]"
                  : diff > 0
                    ? "text-[var(--jg-gold)]"
                    : "text-[var(--jg-crimson)]"
              }`}
              id="shift-cash-diff"
            >
              {diff === 0
                ? "ตรงเป๊ะ ฿0"
                : diff > 0
                  ? `เงินเกิน +฿${diff.toLocaleString("th-TH")}`
                  : `เงินขาด −฿${Math.abs(diff).toLocaleString("th-TH")}`}
            </span>
            {diff !== 0 && (
              <ThaiCashBreakdownStrip amount={Math.abs(diff)} maxChips={3} size="xs" className="mt-1" />
            )}
            {diff === 0 && (
              <StatusPill status="drawer" id="shift-drawer-balanced-pill" className="mt-1.5 self-start" />
            )}
          </div>
        </div>

        {/* Collapsible Detailed Denomination Counter / Keypad (Hidden by default until requested!) */}
        {showFastCounter && countMode === "notes" && (
          <div id="shift-fast-counter-drawer">
            <FastCashCounter
              counts={denomCounts}
              targetAmount={summary?.cashExpected ?? 0}
              title="เครื่องคิดเลขคัดแบงก์ & เหรียญในเคาน์เตอร์ (1,000 / 500 / 100 / 50 / 20 / เหรียญ)"
              onChange={(next, sumBaht) => {
                setCashTouched(true);
                setDenomCounts(next);
                setCashCounted(String(sumBaht));
              }}
            />
          </div>
        )}

        {showFastCounter && countMode === "keypad" && (
          <div id="shift-keypad-drawer">
            <FintechAmountKeypad
              value={cashCounted}
              onChange={(next) => {
                setCashTouched(next !== "");
                setDenomCounts({});
                setCashCounted(next);
              }}
              label="เงินสดที่นับได้จริงในลิ้นชัก (กดแป้นตัวเลข)"
              targetAmount={summary?.cashExpected ?? 0}
              targetLabel="ตรงยอดระบบ"
            />
          </div>
        )}

        {/* 2. Owner Safe Transfer Split Box */}
        <div
          id="shift-safe-split-box"
          className={`grid gap-2.5 rounded-2xl border border-[#FFC400]/35 bg-[var(--fy-surface-2)] p-3 sm:p-3.5 ${
            cashTouched && !safeTouched ? "jg-step-active-cyan" : ""
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BadgeIcon name="exp-safe" size="sm" />
              <div>
                <p className="text-xs font-extrabold text-[var(--jg-gold)]">
                  2. ตัดยอดเข้าเซฟเจ้าของ &amp; ตั้งต้นเก๊ะกะถัดไป
                </p>
                <p className="text-[11px] text-[var(--fy-fg-m)]">
                  เลือกยอดเงินทอนที่จะเหลือไว้ในเก๊ะ — ที่เหลือจะตัดส่งเข้าเซฟเจ้าของให้อัตโนมัติ
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5" aria-label="ปุ่มลัดเหลือเงินทอนตั้งต้น">
            {(() => {
              const presets = [
                { id: "shift-safe-keep-200", label: "เหลือทอน ฿200", keep: 200, val: Math.max(0, countedNum - 200) },
                { id: "shift-safe-keep-500", label: "เหลือทอน ฿500", keep: 500, val: Math.max(0, countedNum - 500) },
                { id: "shift-safe-keep-1000", label: "เหลือทอน ฿1,000", keep: 1000, val: Math.max(0, countedNum - 1000) },
                { id: "shift-safe-all", label: "เข้าเซฟทั้งหมด", keep: 0, val: countedNum },
                { id: "shift-safe-zero", label: "ไม่ตัดเข้าเซฟ (฿0)", keep: 0, val: 0 },
              ].map((p) => ({
                ...p,
                // Can't keep ฿X change in the drawer when it holds less than ฿X.
                disabled:
                  p.id === "shift-safe-all" ? countedNum <= 0 : p.keep > 0 ? countedNum < p.keep : false,
              }));
              return presets;
            })().map((preset, _i, all) => {
              const activeId = all.find((p) => !p.disabled && safeNum === p.val)?.id ?? null;
              const active = !preset.disabled && activeId === preset.id;
              return (
                <button
                  key={preset.id}
                  id={preset.id}
                  type="button"
                  disabled={preset.disabled}
                  aria-pressed={active}
                  title={preset.disabled ? `เงินในเก๊ะ ฿${countedNum.toLocaleString("th-TH")} ไม่ถึงยอดนี้` : undefined}
                  onClick={() => {
                    setSafeTouched(true);
                    if (preset.id === "shift-safe-keep-200") applyKeepFloat(200);
                    else if (preset.id === "shift-safe-keep-500") applyKeepFloat(500);
                    else if (preset.id === "shift-safe-keep-1000") applyKeepFloat(1000);
                    else {
                      unlockSfx();
                      playSfx("tap");
                      setSafeTransfer(String(preset.val));
                    }
                  }}
                  className={`min-h-[36px] rounded-xl border px-2.5 text-xs font-bold transition active:scale-95 disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-40 disabled:active:scale-100 ${
                    active
                      ? "border-[#FFC400] bg-[#FFC400] text-[#0B1114]"
                      : "border-[var(--fy-border-strong)] bg-[var(--fy-card)] text-[var(--fy-fg)] hover:border-[#FFC400]/50"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
            <label className="grid gap-1 text-xs font-semibold text-[var(--fy-fg-m)] lg:col-span-5">
              <span>ตัดส่งเข้าเซฟเจ้าของ (บาท · สูงสุด ฿{countedNum.toLocaleString("th-TH")})</span>
              <input
                id="shift-safe-transfer-input"
                type="number"
                min={0}
                max={countedNum}
                value={safeTransfer}
                onFocus={() => setSafeTouched(true)}
                onChange={(e) => {
                  setSafeTouched(true);
                  setSafeTransfer(e.target.value);
                }}
                className="min-h-[42px] rounded-xl border border-[#FFC400]/35 bg-[var(--fy-bg)] px-3 font-mono text-base font-extrabold tabular-nums text-[var(--jg-gold)] focus:border-[#FFC400] focus:outline-none sm:text-lg"
              />
            </label>

            <div className="grid grid-cols-3 items-center gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-2 text-center lg:col-span-7">
              <div>
                <span className="block text-[10px] font-semibold text-[var(--fy-fg-m)]">นับได้จริง</span>
                <span className="font-sans text-sm font-black tabular-nums text-[var(--fy-fg)] sm:text-base">
                  ฿{countedNum.toLocaleString("th-TH")}
                </span>
              </div>
              <div className="border-x border-[var(--fy-border)]">
                <span className="block text-[10px] font-semibold text-[var(--jg-gold)]">− ส่งเข้าเซฟ</span>
                <span className="font-sans text-sm font-black tabular-nums text-[var(--jg-gold)] sm:text-base" id="shift-safe-preview">
                  ฿{safeNum.toLocaleString("th-TH")}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-bold text-[var(--jg-emerald)]">= ตั้งต้นกะหน้า</span>
                <span className="font-sans text-sm font-black tabular-nums text-[var(--jg-emerald)] sm:text-base" id="shift-next-float-preview">
                  ฿{nextFloatNum.toLocaleString("th-TH")}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Note & Primary Step-3 Beacon Actions */}
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12 lg:items-end">
          <label className="grid gap-1 text-xs font-semibold text-[var(--fy-fg-m)] lg:col-span-6">
            <span>หมายเหตุส่งกะ (เช่น ของใกล้หมด, เงินทอนสำรอง)</span>
            <input
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="พิมพ์หมายเหตุถึงเจ้าของร้านหรือกะถัดไป..."
              className="min-h-[42px] rounded-xl border border-[var(--fy-border-strong)] bg-[var(--fy-bg)] px-3 text-base text-[var(--fy-fg)] focus:border-[#10B981] focus:outline-none sm:text-xs"
              id="shift-note-input"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2 lg:col-span-6 lg:justify-end">
            {closeBlocker && (
              <p id="shift-close-blocker" role="status" className="w-full text-sm font-semibold text-[#FFC400] lg:text-right">
                {closeBlocker}
              </p>
            )}
            <button
              id="shift-close-submit"
              type="submit"
              disabled={busy || closeBlocker !== null}
              aria-describedby={closeBlocker ? "shift-close-blocker" : undefined}
              className="jg-staff-btn-gold-cyber jg-step-cta-beacon min-h-[46px] px-5 text-xs disabled:opacity-45 sm:text-sm"
            >
              {busy ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <img
                  src={BRAND_ASSETS.ops_modern.shift_safe}
                  alt=""
                  aria-hidden="true"
                  width={18}
                  height={18}
                  loading="lazy"
                  decoding="async"
                  className="size-4.5 shrink-0 object-contain"
                />
              )}
              <span>
                {safeNum > 0
                  ? `ตัดยอดเข้าเซฟ ฿${safeNum.toLocaleString("th-TH")} · ยืนยันปิดกะ`
                  : "ตัดยอดเข้าเซฟ & ยืนยันปิดกะ"}
              </span>
            </button>
            <button
              id="shift-telegram-send"
              type="button"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--fy-border-strong)] bg-[var(--fy-surface-2)] px-3.5 text-xs font-bold text-[var(--fy-fg)] transition hover:border-[#38BDF8]/45 active:scale-95"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                void staffTelegramTest({ data: { token } })
                  .then((r) => {
                    playSfx("save");
                    if (r.sent > 0) {
                      fireActionFx("telegram");
                      setTgSent(true);
                    }
                    setToast({
                      msg:
                        r.sent > 0
                          ? `ส่งแจ้งเตือนสรุปกะเข้า Telegram (${r.sent} แชท) แล้ว`
                          : "คัดลอกสรุปกะพร้อมส่งแชทแล้ว",
                    });
                    if (r.sent === 0) void copySummary(lastClosed);
                  })
                  .catch(() => {
                    void copySummary(lastClosed);
                  });
              }}
            >
              <img
                src={BRAND_ASSETS.extra_ops.telegram_bot}
                alt=""
                aria-hidden="true"
                width={16}
                height={16}
                loading="lazy"
                decoding="async"
                className="size-4 shrink-0 object-contain"
              />
              <span>ส่ง Telegram</span>
            </button>
            {tgSent && <StatusPill status="telegram" id="shift-telegram-sent-pill" className="self-center" />}
          </div>
        </div>

        {lastClosed && (
          <div
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#10B981]/45 bg-[#10B981]/12 p-3"
            id="shift-closed-badge"
          >
            <img
              src={BRAND_ASSETS.screens_staff.state_shift_done}
              alt="ปิดกะสำเร็จ"
              width={56}
              height={56}
              loading="lazy"
              decoding="async"
              className="size-12 shrink-0 object-contain"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold tabular-nums text-[var(--jg-emerald)] sm:text-sm">
                ปิดกะล่าสุด #{lastClosed.id} เรียบร้อยแล้ว
              </p>
              <p className="mt-0.5 text-xs font-semibold tabular-nums text-[var(--fy-fg-m)]">
                ส่งเซฟ ฿{lastClosed.safeTransferAmount.toLocaleString("th-TH")} · ตั้งต้นเก๊ะกะถัดไป ฿
                {lastClosed.nextOpeningFloat.toLocaleString("th-TH")}
              </p>
            </div>
          </div>
        )}
      </form>

      {/* 3. Collapsible Secondary Details: Detailed Cash Formula & Audit + Native-Unit Top Items */}
      <div className="grid min-w-0 grid-cols-1 gap-2.5" data-smart-section="ที่มาเงินสด & ยอดขายกะนี้">
        <div className="flex items-center justify-between rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3.5 py-2">
          <span className="text-xs font-extrabold text-[var(--fy-fg)]">
            ที่มาเงินสดในเคาน์เตอร์ &amp; สรุปสินค้าที่ขายออกในกะนี้
          </span>
          <button
            type="button"
            id="shift-toggle-details"
            aria-expanded={!detailsCollapsed}
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              setDetailsCollapsed((c) => !c);
            }}
            className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2.5 text-[11px] font-extrabold text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
          >
            {detailsCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
            <span>{detailsCollapsed ? "กางดู" : "ย่อเก็บ"}</span>
          </button>
        </div>

        {!detailsCollapsed && (
          <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-12">
            <section
              id="shift-cash-formula-box"
              className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-3.5 xl:col-span-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[var(--fy-fg)]">ที่มาเงินสดในเคาน์เตอร์ (สูตรกระทบยอด)</p>
                  <p className="text-[11px] text-[var(--fy-fg-m)]">
                    (ยอดเปิดเก๊ะ + รับเงินสด POS) − (รายจ่ายเงินสด + เบิกเงินสดเคาน์เตอร์)
                  </p>
                </div>
                <button
                  type="button"
                  id="shift-cash-audit-toggle"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setShowCashAudit((v) => !v);
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--fy-border-strong)] bg-[var(--fy-surface-2)] px-2.5 text-[11px] font-bold text-[var(--fy-fg)] transition hover:border-[#00A651]/55 active:scale-95"
                >
                  <BadgeIcon name="ui-search" size="2xs" />
                  <span>{showCashAudit ? "ซ่อนรายการตรวจสอบ" : `ตรวจที่มาเงินสด (${cashMovements.length})`}</span>
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-5">
                <div className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] p-2">
                  <span className="text-[10px] font-semibold text-[var(--fy-fg-m)]">เปิดเก๊ะ</span>
                  <p className="mt-0.5 font-sans tabular-nums text-sm font-extrabold text-[var(--fy-fg)]">
                    ฿{activeOpening.toLocaleString("th-TH")}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] p-2">
                  <span className="text-[10px] font-semibold text-[var(--fy-fg-m)]">+ รับสด POS</span>
                  <p className="mt-0.5 font-sans tabular-nums text-sm font-extrabold text-[var(--jg-emerald)]">
                    +฿{activeCashIn.toLocaleString("th-TH")}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] p-2">
                  <span className="text-[10px] font-semibold text-[var(--fy-fg-m)]">− รายจ่ายสด</span>
                  <p className="mt-0.5 font-sans tabular-nums text-sm font-extrabold text-[var(--jg-crimson)]">
                    −฿{activeCashExpenses.toLocaleString("th-TH")}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] p-2">
                  <span className="text-[10px] font-semibold text-[var(--fy-fg-m)]">− เบิกสด</span>
                  <p className="mt-0.5 font-sans tabular-nums text-sm font-extrabold text-[var(--jg-crimson)]">
                    −฿{activeWithdrawals.toLocaleString("th-TH")}
                  </p>
                </div>
                <div className="col-span-2 rounded-xl border border-[#FFC400]/35 bg-[var(--fy-surface-2)] p-2 sm:col-span-1">
                  <span className="text-[10px] font-bold text-[var(--jg-gold)]">= ควรมีในเก๊ะ</span>
                  <p className="mt-0.5 font-sans tabular-nums text-sm font-black text-[var(--jg-gold)]">
                    ฿{activeExpected.toLocaleString("th-TH")}
                  </p>
                </div>
              </div>

              {/* 3-Column Live Comparison */}
              <div className="mt-2 grid grid-cols-3 gap-2 text-center" id="shift-reconcile-compare">
                <div className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2 py-1.5">
                  <span className="block text-[10px] text-[var(--fy-fg-m)]">ควรมี</span>
                  <span className="font-sans tabular-nums text-sm font-black text-[var(--fy-fg)]">฿{activeExpected.toLocaleString("th-TH")}</span>
                </div>
                <div className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2 py-1.5">
                  <span className="block text-[10px] text-[var(--fy-fg-m)]">นับได้จริง</span>
                  <span className="font-sans tabular-nums text-sm font-black text-[var(--jg-emerald)]">฿{activeCounted.toLocaleString("th-TH")}</span>
                </div>
                <div className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2 py-1.5">
                  <span className="block text-[10px] text-[var(--fy-fg-m)]">ส่งเซฟ / กะหน้า</span>
                  <span className="font-sans tabular-nums text-xs font-black text-[var(--jg-gold)]">
                    ฿{activeSafe.toLocaleString("th-TH")} / ฿{activeNextFloat.toLocaleString("th-TH")}
                  </span>
                </div>
              </div>

              {showCashAudit && (
                <div id="shift-cash-audit-list" className="mt-2.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] p-2.5">
                  <p className="mb-1.5 text-[11px] font-bold text-[var(--fy-fg-m)]">
                    รายการเงินสดเข้า–ออกในกะนี้ ({cashMovements.length} รายการ)
                  </p>
                  {cashMovements.length === 0 ? (
                    <p className="py-3 text-center text-xs text-[var(--fy-fg-m)]">ยังไม่มีรายการเงินสดเคลื่อนไหวในกะนี้</p>
                  ) : (
                    <ul className="grid max-h-56 gap-1.5 overflow-y-auto pr-1 text-xs">
                      {cashMovements.map((m, idx) => (
                        <li
                          key={`${m.kind}-${m.at}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 py-1.5"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <BadgeIcon
                              name={m.kind === "sale" || m.kind === "income" ? "ui-cash" : m.kind === "withdrawal" ? "ui-shift" : "exp-misc"}
                              size="xs"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[var(--fy-fg)]">{m.label}</p>
                              <p className="truncate text-[10px] text-[var(--fy-fg-m)]">{fmtDateTime(m.at)}</p>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 font-sans text-xs font-extrabold tabular-nums ${
                              m.amount >= 0 ? "text-[var(--jg-emerald)]" : "text-[var(--jg-crimson)]"
                            }`}
                          >
                            {m.amount >= 0
                              ? `+฿${m.amount.toLocaleString("th-TH")}`
                              : `−฿${Math.abs(m.amount).toLocaleString("th-TH")}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>

            <section
              id="shift-top-items-box"
              className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-3.5 xl:col-span-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[var(--fy-fg)]">สรุปจำนวนขายออกในกะนี้ (ขวด / กรัม / ซอง / ชิ้น)</p>
                  {summary?.unitSummary && (
                    <p className="mt-0.5 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                      {summary.unitSummary.bottles} ขวด · {summary.unitSummary.grams} กรัม · {summary.unitSummary.packs} ซอง
                      {summary.unitSummary.pieces > 0 ? ` · ${summary.unitSummary.pieces} ชุด/ชิ้น` : ""}
                    </p>
                  )}
                </div>
              </div>

              {!summary?.topItems.length ? (
                <div className="mt-3 flex flex-col items-center justify-center gap-2 py-3 text-center">
                  <img
                    src={BRAND_ASSETS.screens_staff.state_shift_done}
                    alt="ยังไม่มีรายการขายหรือปิดกะเรียบร้อยแล้ว"
                    width={96}
                    height={96}
                    loading="lazy"
                    decoding="async"
                    className="h-20 w-20 object-contain"
                  />
                  <p className="text-xs text-[var(--fy-fg-m)]">กะนี้พร้อมเปิดใหม่ / ยังไม่มีรายการขายค้าง</p>
                </div>
              ) : (
                <ul className="mt-2 divide-y divide-[var(--fy-border)] text-sm">
                  {summary.topItems.map((it) => {
                    const displayQty = it.displayQty ?? it.qty;
                    const unitLabel = it.unitLabel ?? "ชิ้น";
                    return (
                      <li key={`${it.id || it.name}`} className="flex items-center justify-between gap-2 py-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="jg-mini-icon-pod grid size-8 shrink-0 place-items-center rounded-lg border border-white/15 p-0.5">
                            <img
                              src={getModernProductIcon(it.id ?? "", it.cat)}
                              alt=""
                              aria-hidden="true"
                              width={24}
                              height={24}
                              loading="lazy"
                              decoding="async"
                              className="jg-mini-icon-img size-6 shrink-0 object-contain"
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[var(--fy-fg)]">{it.name}</p>
                            <p className="text-[11px] font-semibold text-[var(--fy-fg-m)]">
                              ขายออก{" "}
                              <b className="font-sans tabular-nums text-[var(--jg-emerald)]">
                                {displayQty.toLocaleString("th-TH")} {unitLabel}
                              </b>
                            </p>
                          </div>
                        </div>
                        <span className="price shrink-0 font-sans text-xs font-extrabold tabular-nums text-[var(--jg-gold)] sm:text-sm">
                          ฿{it.revenue.toLocaleString("th-TH")}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>

      {/* 4. Collapsible Past Shift Closes History */}
      <section
        className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-3.5"
        id="shift-history"
        data-smart-section="ประวัติปิดกะ"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--fy-fg-m)]">
            <History size={14} /> ประวัติการปิดกะล่าสุด ({summary?.recentCloses.length ?? 0})
          </p>
          <div className="flex items-center gap-1.5">
            <OpenUnifiedHistoryButton
              id="shift-open-unified-history"
              category="shift_vault"
              label="ดูในเมนูประวัติรวม"
            />
            <button
              type="button"
              id="shift-toggle-history"
              aria-expanded={!historyCollapsed}
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setHistoryCollapsed((c) => !c);
              }}
              className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2.5 text-[11px] font-extrabold text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
            >
              {historyCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
              <span>{historyCollapsed ? "กาง" : "ย่อ"}</span>
            </button>
          </div>
        </div>
        {!historyCollapsed && (
          !summary?.recentCloses.length ? (
            <p className="mt-2.5 text-xs text-[var(--fy-fg-m)]">ยังไม่มีประวัติการปิดกะ</p>
          ) : (
            <div className="mt-2.5 grid grid-cols-1 min-w-0 gap-2">
              {summary.recentCloses.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-[#10B981]/14 px-2 py-0.5 font-sans tabular-nums text-[11px] font-black text-[var(--jg-emerald)]">
                        กะ #{c.id}
                      </span>
                      <span className="font-bold text-[var(--fy-fg)]">{fmtDateTime(c.createdAt)}</span>
                      {c.staffLabel ? <span className="text-[var(--fy-fg-m)]">· พนักงาน: {c.staffLabel}</span> : null}
                    </div>
                    <p className="mt-1 text-[var(--fy-fg-m)]">
                      เงินสดระบบ ฿{c.cashExpected.toLocaleString("th-TH")} · นับจริง{" "}
                      <b className="text-[var(--fy-fg)]">฿{c.cashCounted.toLocaleString("th-TH")}</b> · โอน ฿
                      {c.qrTotal.toLocaleString("th-TH")} · ส่งดึก ฿{c.deliveryTotal.toLocaleString("th-TH")} · {c.orderCount} บิล
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#FFC400]/30 bg-[#FFC400]/12 px-2 py-0.5 font-sans tabular-nums text-[11px] font-bold text-[var(--jg-gold)]">
                        <BadgeIcon name="exp-safe" size="2xs" />
                        ส่งเซฟ ฿{c.safeTransferAmount.toLocaleString("th-TH")}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/30 bg-[#10B981]/12 px-2 py-0.5 font-sans tabular-nums text-[11px] font-bold text-[var(--jg-emerald)]">
                        <BadgeIcon name="ui-cash" size="2xs" />
                        ตั้งต้นกะถัดไป ฿{c.nextOpeningFloat.toLocaleString("th-TH")}
                      </span>
                    </div>
                    {c.note && (
                      <p className="mt-1 text-[11px] font-medium text-[var(--jg-gold)]">
                        หมายเหตุ: {c.note}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 font-bold ${
                        c.cashDiff === 0
                          ? "bg-[#10B981]/15 text-[var(--jg-emerald)]"
                          : c.cashDiff > 0
                            ? "bg-[#FFC400]/15 text-[var(--jg-gold)]"
                            : "bg-[#EF4444]/15 text-[var(--jg-crimson)]"
                      }`}
                    >
                      {c.cashDiff === 0 ? "ตรงเป๊ะ" : c.cashDiff > 0 ? `+฿${c.cashDiff}` : `−฿${Math.abs(c.cashDiff)}`}
                    </span>
                    <span className="price text-sm font-extrabold text-[var(--jg-gold)] sm:text-base">
                      ฿{c.grandTotal.toLocaleString("th-TH")}
                    </span>
                    <button
                      type="button"
                      onClick={() => printReport(c)}
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-[var(--fy-border-strong)] bg-[var(--fy-card)] text-[var(--fy-fg)] transition hover:border-[#00A651]/55"
                      aria-label={`พิมพ์ใบสรุปกะ ${c.id}`}
                    >
                      <Printer size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </section>

      {financeTab && (
        <FinanceControlModal
          open={Boolean(financeTab)}
          initialTab={financeTab}
          onClose={() => setFinanceTab(null)}
          token={token}
          staffName={staffName}
          setToast={setToast}
          onUpdated={() => {
            void load(true);
          }}
        />
      )}
    </div>
  );
}
