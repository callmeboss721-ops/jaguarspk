import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Banknote, Bike, Calculator, ClipboardCopy, History, Loader2, Printer, QrCode, ShieldCheck } from "lucide-react";
import {
  staffCloseShift,
  staffShiftSummary,
  type ShiftCloseRecord,
  type ShiftSummary,
} from "@/lib/ops-api";
import { playSfx, unlockSfx } from "@/lib/sfx";
import {
  FastCashCounter,
  THAI_DENOMS,
  ThaiCashBreakdownStrip,
  type DenomCounts,
} from "@/components/ui/thai-cash";
import { FintechAmountKeypad } from "@/components/ui/fintech-keypad";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import { BadgeIcon } from "@/components/ui/badge-icon";
import { staffTelegramTest } from "@/lib/admin-api";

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
  const [summary, setSummary] = useState<ShiftSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [cashCounted, setCashCounted] = useState("");
  const [denomCounts, setDenomCounts] = useState<DenomCounts>({});
  const [showFastCounter, setShowFastCounter] = useState(true);
  const [countMode, setCountMode] = useState<"keypad" | "notes">("keypad");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastClosed, setLastClosed] = useState<ShiftCloseRecord | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const s = await staffShiftSummary({ data: { token } });
      setSummary(s);
      setCashCounted((cur) => (cur === "" ? String(s.cashExpected) : cur));
    } catch (e) {
      onError(e);
    } finally {
      setLoading(false);
    }
  }, [token, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  const countedNum = cashCounted === "" ? (summary?.cashExpected ?? 0) : Math.max(0, Math.floor(Number(cashCounted) || 0));
  const diff = countedNum - (summary?.cashExpected ?? 0);

  const denomNoteSummary = THAI_DENOMS.filter((d) => (denomCounts[d.value] ?? 0) > 0)
    .map((d) => `฿${d.value}×${denomCounts[d.value]}`)
    .join(" ");

  const submitClose = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    unlockSfx();
    setBusy(true);
    try {
      const fullNote = [note.trim(), denomNoteSummary ? `[นับแบงค์: ${denomNoteSummary}]` : ""]
        .filter(Boolean)
        .join(" ")
        .slice(0, 200);
      const rec = await staffCloseShift({
        data: { token, cashCounted: countedNum, staffLabel: staffName, note: fullNote || undefined },
      });
      setLastClosed(rec);
      setNote("");
      setDenomCounts({});
      playSfx("vipFanfare");
      setToast({ msg: `บันทึกสรุปปิดกะ #${rec.id} และส่งแจ้งเตือนเข้า Telegram Bot เรียบร้อยแล้ว` });
      onClosed?.();
      const fresh = await staffShiftSummary({ data: { token } });
      setSummary(fresh);
      setCashCounted(String(fresh.cashExpected));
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
          qrTotal: rec.qrTotal,
          deliveryTotal: rec.deliveryTotal,
          grandTotal: rec.grandTotal,
          orderCount: rec.orderCount,
          stampCount: rec.stampCount,
          redeemCount: rec.redeemCount,
          staff: rec.staffLabel || staffName || "พนักงานกะดึก",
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
          qrTotal: summary?.qrTotal ?? 0,
          deliveryTotal: summary?.deliveryTotal ?? 0,
          grandTotal: summary?.grandTotal ?? 0,
          orderCount: summary?.orderCount ?? 0,
          stampCount: summary?.stampCount ?? 0,
          redeemCount: summary?.redeemCount ?? 0,
          staff: staffName || "พนักงานกะดึก",
          when: fmtDateTime(new Date().toISOString()),
          note: note.trim() || null,
        };
    const diffLabel = s.cashDiff === 0 ? "ตรงเป๊ะ (฿0)" : s.cashDiff > 0 ? `เกิน +฿${s.cashDiff}` : `ขาด -฿${Math.abs(s.cashDiff)}`;
    return [
      `สรุปปิดกะ JAGUAR SPK`,
      `เวลา: ${s.when}`,
      `พนักงาน: ${s.staff}`,
      `----------------`,
      `ยอดเปิดเก๊ะ: ฿${s.openingFloat}`,
      `+ รับเงินสด POS: ฿${s.cashSalesIn}`,
      `- รายจ่ายเงินสด: ฿${s.cashExpensesOut}`,
      `- เบิกเงินสดเคาน์เตอร์: ฿${s.counterWithdrawalsOut}`,
      `= เงินสดที่ต้องนับได้จริงในเก๊ะ: ฿${s.cashExpected}`,
      `เงินสด (นับจริง): ฿${s.cashCounted} [${diffLabel}]`,
      `โอน / QR: ฿${s.qrTotal}`,
      `เดลิเวอรี่: ฿${s.deliveryTotal}`,
      `ยอดขายรวมทั้งหมด: ฿${s.grandTotal} (${s.orderCount} บิล)`,
      `ปั๊มแต้ม: +${s.stampCount} · แลกฟรี: ${s.redeemCount}`,
      ...(s.note ? [`หมายเหตุ: ${s.note}`] : []),
    ].join("\n");
  };

  const copySummary = async (rec?: ShiftCloseRecord | null) => {
    unlockSfx();
    try {
      await navigator.clipboard.writeText(buildReportText(rec));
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
      .map((i) => `<tr><td>${esc(i.name)} ×${i.qty}</td><td style="text-align:right">฿${i.revenue}</td></tr>`)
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
      ${topRows ? `<hr><p style="margin:0 0 4px;font-weight:700">สินค้าขายดีในกะ</p><table>${topRows}</table>` : ""}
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
        img.src = "/icons/icon-192.png";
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
      { label: "เงินสดหน้าร้าน", val: `฿${cash.toLocaleString("th-TH")}`, color: "#6ee7b7", border: "rgba(52,211,153,0.45)" },
      { label: "โอน / คิวอาร์โค้ด", val: `฿${qr.toLocaleString("th-TH")}`, color: "#7dd3fc", border: "rgba(56,189,248,0.45)" },
      { label: "จัดส่งถึงบ้าน (เดลิเวอรี่)", val: `฿${deliv.toLocaleString("th-TH")}`, color: "#fde68a", border: "rgba(251,191,36,0.45)" },
      {
        label: "ส่วนต่างเงินสด",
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
      ctx.font = "900 44px ui-monospace, SFMono-Regular, monospace";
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

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" id="staff-shift-panel">
      <MedallionSectionHeader
        icon="/icons/3d/ui-shift.webp"
        title="สรุปปิดกะ & ตรวจสอบเก๊ะเงินสดอัตโนมัติ"
        subtitle={`นับยอดตั้งแต่ ${summary ? fmtDateTime(summary.sinceAt) : "—"} · ${summary?.orderCount ?? 0} บิล${summary && summary.cancelledCount > 0 ? ` (ยกเลิก ${summary.cancelledCount})` : ""}`}
        actions={
          <>
            <button
              type="button"
              className="jg-clean-btn !min-h-[40px] !px-3.5 !text-xs"
              onClick={() => void exportVipCardPng(lastClosed)}
              id="shift-export-vip-png"
            >
              <BadgeIcon name="ui-export" size="xs" />
              <span>ภาพสรุปกะ (PNG)</span>
            </button>
            <button
              type="button"
              className="jg-clean-btn !min-h-[40px] !px-3.5 !text-xs"
              onClick={() => void copySummary(lastClosed)}
              id="shift-copy-summary"
            >
              <ClipboardCopy size={14} /> คัดลอกส่ง LINE
            </button>
            <button
              type="button"
              className="jg-clean-btn !min-h-[40px] !px-3.5 !text-xs"
              onClick={() => printReport(lastClosed)}
              id="shift-print-report"
            >
              <Printer size={14} /> พิมพ์ 80 มม.
            </button>
            <button
              type="button"
              className="jg-medallion-btn"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                void load();
              }}
              disabled={loading}
              aria-label="อัปเดตยอด"
            >
              <BadgeIcon name="ui-refresh" size="md" className={loading ? "animate-spin" : ""} />
            </button>
          </>
        }
      />

      {/* Clean Matte Shift Summary & Cash Drawer Reconciliation Card */}
      <section
        id="golden-vip-shift-card"
        className="fy-card !border-[#FFC400]/30 p-4 text-white sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-3">
            <BadgeIcon name="ui-shift" size="lg" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                กระทบยอดเก๊ะเงินสด · 1-CLICK SHIFT CLOSING
              </p>
              <p className="font-display text-base font-bold tracking-tight text-white">
                สรุปยอดปิดกะ {lastClosed ? `#${lastClosed.id}` : "(กะปัจจุบัน)"}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-medium text-[#94A3B8]">ยอดขายรวมสุทธิประจำกะ</p>
            <p className="font-mono text-2xl font-extrabold tracking-tight tabular-nums text-[#FFC400] sm:text-3xl" id="shift-grand-total">
              ฿{(lastClosed?.grandTotal ?? summary?.grandTotal ?? 0).toLocaleString("th-TH")}
            </p>
          </div>
        </div>

        {/* Formula Strip: (ยอดเปิดเก๊ะ + รับเงินสด POS) - (รายจ่ายเงินสด + พนักงานเบิกเงินสดเคาน์เตอร์) = เงินสดที่ต้องนับได้จริงในเก๊ะ */}
        <div
          id="shift-cash-formula-box"
          className="mt-3.5 rounded-2xl border border-[#00A651]/35 bg-[#111D16] p-3.5"
        >
          <p className="text-[11px] font-bold text-[#A6FF00]">
            สูตรคำนวณเงินสดในเก๊ะอัตโนมัติ: (ยอดเปิดเก๊ะ + รับเงินสดจาก POS) − (รายจ่ายเงินสด + พนักงานเบิกเงินสดเคาน์เตอร์)
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <div className="rounded-xl border border-white/10 bg-[#060B08] p-2.5">
              <span className="text-[10px] font-semibold text-[#94A3B8]">ยอดเปิดเก๊ะ</span>
              <p className="mt-0.5 font-mono text-base font-extrabold text-white">
                ฿{activeOpening.toLocaleString("th-TH")}
              </p>
            </div>
            <div className="rounded-xl border border-[#00A651]/35 bg-[#060B08] p-2.5">
              <span className="text-[10px] font-semibold text-[#94A3B8]">+ รับเงินสด POS</span>
              <p className="mt-0.5 font-mono text-base font-extrabold text-[#00A651]">
                +฿{activeCashIn.toLocaleString("th-TH")}
              </p>
            </div>
            <div className="rounded-xl border border-rose-500/25 bg-[#060B08] p-2.5">
              <span className="text-[10px] font-semibold text-[#94A3B8]">− รายจ่ายเงินสด</span>
              <p className="mt-0.5 font-mono text-base font-extrabold text-rose-300">
                −฿{activeCashExpenses.toLocaleString("th-TH")}
              </p>
            </div>
            <div className="rounded-xl border border-rose-500/25 bg-[#060B08] p-2.5">
              <span className="text-[10px] font-semibold text-[#94A3B8]">− พนักงานเบิกสด</span>
              <p className="mt-0.5 font-mono text-base font-extrabold text-rose-300">
                −฿{activeWithdrawals.toLocaleString("th-TH")}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-[#FFC400]/45 bg-[#060B08] p-2.5 sm:col-span-1">
              <span className="text-[10px] font-bold text-[#FFC400]">= ต้องนับได้จริงในเก๊ะ</span>
              <p className="mt-0.5 font-mono text-lg font-black text-[#FFC400]" id="shift-cash-expected">
                ฿{activeExpected.toLocaleString("th-TH")}
              </p>
            </div>
          </div>
        </div>

        {/* Symmetric 2-Column KPI Cards */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-[#00A651]/30 bg-[#111D16] p-3">
            <div className="flex items-center justify-between text-[#94A3B8]">
              <span className="text-xs font-semibold">รับเงินสดสุทธิ</span>
              <Banknote size={15} className="text-[#00A651]" />
            </div>
            <p className="mt-1.5 font-mono text-xl font-extrabold tabular-nums text-[#00A651]">
              ฿{activeExpected.toLocaleString("th-TH")}
            </p>
          </div>

          <div className="rounded-xl border border-[#38BDF8]/30 bg-[#111D16] p-3">
            <div className="flex items-center justify-between text-[#94A3B8]">
              <span className="text-xs font-semibold">โอน / QR</span>
              <QrCode size={15} className="text-[#38BDF8]" />
            </div>
            <p className="mt-1.5 font-mono text-xl font-extrabold tabular-nums text-[#38BDF8]" id="shift-qr-total">
              ฿{(lastClosed?.qrTotal ?? summary?.qrTotal ?? 0).toLocaleString("th-TH")}
            </p>
          </div>

          <div className="rounded-xl border border-[#FFC400]/30 bg-[#111D16] p-3">
            <div className="flex items-center justify-between text-[#94A3B8]">
              <span className="text-xs font-semibold">เดลิเวอรี่</span>
              <Bike size={15} className="text-[#FFC400]" />
            </div>
            <p className="mt-1.5 font-mono text-xl font-extrabold tabular-nums text-[#FFC400]" id="shift-delivery-total">
              ฿{(lastClosed?.deliveryTotal ?? summary?.deliveryTotal ?? 0).toLocaleString("th-TH")}
            </p>
          </div>

          <div className="rounded-xl border border-white/12 bg-[#111D16] p-3">
            <div className="flex items-center justify-between text-[#94A3B8]">
              <span className="text-xs font-semibold">ส่วนต่าง (เกิน/ขาด)</span>
              <ShieldCheck size={15} className="text-[#A6FF00]" />
            </div>
            <p
              className={`mt-1.5 font-mono text-xl font-extrabold tabular-nums ${
                (lastClosed?.cashDiff ?? diff) === 0
                  ? "text-[#00A651]"
                  : (lastClosed?.cashDiff ?? diff) > 0
                    ? "text-[#FFC400]"
                    : "text-rose-400"
              }`}
            >
              {(lastClosed?.cashDiff ?? diff) === 0
                ? "ตรงเป๊ะ ฿0"
                : `${(lastClosed?.cashDiff ?? diff) > 0 ? "เงินเกิน +" : "เงินขาด −"}฿${Math.abs(lastClosed?.cashDiff ?? diff).toLocaleString("th-TH")}`}
            </p>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <span>พนักงาน: <b className="text-white">{lastClosed?.staffLabel || staffName || "กะดึก"}</b></span>
          <span className="tabular-nums">
            บิลทั้งหมด <b className="font-mono text-white">{lastClosed?.orderCount ?? summary?.orderCount ?? 0}</b> · ปั๊มแต้ม{" "}
            <b className="font-mono text-[#A6FF00]">+{lastClosed?.stampCount ?? summary?.stampCount ?? 0}</b> · แลกฟรี{" "}
            <b className="font-mono text-[#FFC400]">{lastClosed?.redeemCount ?? summary?.redeemCount ?? 0}</b>
          </span>
        </div>
      </section>

      {/* Cash Drawer Count Form + Top Items */}
      <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-12">
        <form onSubmit={submitClose} className="fy-card grid min-w-0 grid-cols-1 gap-3 p-4 sm:p-5 xl:col-span-7" id="shift-close-form">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg)]">
              <BadgeIcon name="ui-verify" size="xs" />
              <span>กรอกจำนวนเงินสดที่นับได้จริงในเก๊ะ &amp; บันทึกปิดกะ</span>
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-full border border-[var(--fy-border)] bg-[#111D16] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setShowFastCounter(true);
                    setCountMode("keypad");
                  }}
                  className={`min-h-[34px] rounded-full px-3 text-xs font-extrabold transition ${
                    showFastCounter && countMode === "keypad"
                      ? "bg-[#A6FF00] text-[#050816]"
                      : "text-[#94A3B8] hover:text-white"
                  }`}
                >
                  แป้นตัวเลข
                </button>
                <button
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setShowFastCounter(true);
                    setCountMode("notes");
                  }}
                  className={`inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-xs font-extrabold transition ${
                    showFastCounter && countMode === "notes"
                      ? "bg-[#A6FF00] text-[#050816]"
                      : "text-[#94A3B8] hover:text-white"
                  }`}
                >
                  <Calculator size={12} /> นับแบงค์
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setShowFastCounter((v) => !v);
                }}
                className="jg-clean-btn !min-h-[36px] !px-2.5 !text-xs"
                id="shift-toggle-fast-counter"
              >
                {showFastCounter ? "ซ่อน" : "แสดง"}
              </button>
            </div>
          </div>

          {showFastCounter && countMode === "keypad" && (
            <FintechAmountKeypad
              value={cashCounted}
              onChange={(next) => {
                setDenomCounts({});
                setCashCounted(next);
              }}
              label="เงินสดที่นับได้จริงในลิ้นชัก (กดแป้นตัวเลข)"
              targetAmount={summary?.cashExpected ?? 0}
              targetLabel="ตรงยอดระบบ"
            />
          )}

          {showFastCounter && countMode === "notes" && (
            <FastCashCounter
              counts={denomCounts}
              targetAmount={summary?.cashExpected ?? 0}
              title="เครื่องคิดเลขคัดแบงค์ & เหรียญในเก๊ะ"
              onChange={(next, sumBaht) => {
                setDenomCounts(next);
                setCashCounted(String(sumBaht));
              }}
            />
          )}

          <div className="grid grid-cols-1 min-w-0 gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-semibold text-[#94A3B8]">
              เงินสดที่นับได้จริงในเก๊ะ (บาท)
              <input
                type="number"
                min={0}
                max={1000000}
                value={cashCounted}
                onChange={(e) => {
                  setCashCounted(e.target.value);
                  setDenomCounts({});
                }}
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-mono text-lg font-extrabold tabular-nums text-[var(--fy-fg)] focus:border-[#A6FF00] focus:outline-none"
                id="shift-cash-input"
              />
              {countedNum > 0 && <ThaiCashBreakdownStrip amount={countedNum} maxChips={5} size="xs" className="mt-1" />}
            </label>
            <div className="flex flex-col justify-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 py-2.5">
              <span className="text-[11px] text-[#94A3B8]">ส่วนต่างเงินสด (นับจริง − ต้องมีในเก๊ะ)</span>
              <span
                className={`price mt-0.5 text-xl font-extrabold tabular-nums ${
                  diff === 0
                    ? "text-[#00A651]"
                    : diff > 0
                      ? "text-[#FFC400]"
                      : "text-rose-400"
                }`}
                id="shift-cash-diff"
              >
                {diff === 0 ? "ตรงเป๊ะ ฿0" : diff > 0 ? `เงินเกิน +฿${diff}` : `เงินขาด -฿${Math.abs(diff)}`}
              </span>
              {diff !== 0 && (
                <ThaiCashBreakdownStrip amount={Math.abs(diff)} maxChips={3} size="xs" className="mt-1.5" />
              )}
            </div>
          </div>

          <label className="grid gap-1 text-xs font-semibold text-[#94A3B8]">
            หมายเหตุส่งกะ (เช่น ของใกล้หมด, เงินทอนสำรอง)
            <input
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="พิมพ์หมายเหตุถึงเจ้าของร้านหรือกะถัดไป..."
              className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] focus:border-[#A6FF00] focus:outline-none sm:text-sm"
              id="shift-note-input"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              id="shift-close-submit"
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#A6FF00] bg-[#A6FF00] px-5 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95 disabled:opacity-45"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <BadgeIcon name="ui-shift" size="xs" />}
              <span>ยืนยันปิดกะ &amp; ส่งสรุปเข้า Telegram อัตโนมัติ</span>
            </button>
            <button
              id="shift-telegram-send"
              type="button"
              className="jg-clean-btn !min-h-[44px] !px-4 !text-xs"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                void staffTelegramTest({ data: { token } })
                  .then((r) => {
                    playSfx("save");
                    setToast({ msg: r.sent > 0 ? `ส่งแจ้งเตือนสรุปกะเข้า Telegram (${r.sent} แชท) แล้ว` : "คัดลอกสรุปกะพร้อมส่งแชทแล้ว" });
                    if (r.sent === 0) void copySummary(lastClosed);
                  })
                  .catch(() => {
                    void copySummary(lastClosed);
                  });
              }}
            >
              <BadgeIcon name="ui-telegram" size="xs" />
              <span>ส่งสรุป Telegram</span>
            </button>
            {lastClosed && (
              <span className="text-xs font-semibold tabular-nums text-[#00A651]" id="shift-closed-badge">
                ปิดกะล่าสุด #{lastClosed.id} แล้ว · ยอด ฿{lastClosed.grandTotal}
              </span>
            )}
          </div>
        </form>

        <section className="fy-card p-4 xl:col-span-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">สินค้าขายดีในกะนี้</p>
          {!summary?.topItems.length ? (
            <div className="mt-4 flex flex-col items-center justify-center gap-2 py-4 text-center">
              <img
                src="/brand/mascot/3064.png"
                alt="ยังไม่มีรายการขาย"
                width={900}
                height={900}
                loading="lazy"
                decoding="async"
                className="h-20 w-20 object-contain"
              />
              <p className="text-xs text-[#94A3B8]">ยังไม่มีรายการขายในกะนี้</p>
            </div>
          ) : (
            <ul className="mt-2.5 divide-y divide-[var(--fy-border)] text-sm">
              {summary.topItems.map((it) => (
                <li key={it.name} className="flex items-center justify-between gap-2 py-2">
                  <span className="truncate font-medium">
                    {it.name} <span className="text-xs text-[#94A3B8]">×{it.qty}</span>
                  </span>
                  <span className="price text-sm font-bold text-[#FFC400]">฿{it.revenue}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Past Shift Closes History */}
      <section className="fy-card p-4" id="shift-history">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]">
          <History size={14} /> ประวัติการปิดกะล่าสุด (ละเอียดรายกะ)
        </p>
        {!summary?.recentCloses.length ? (
          <p className="mt-3 text-xs text-[var(--fy-fg-m)]">ยังไม่มีประวัติการปิดกะ</p>
        ) : (
          <div className="mt-2.5 grid grid-cols-1 min-w-0 gap-2.5">
            {summary.recentCloses.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-start justify-between gap-2.5 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 py-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-black text-emerald-700 dark:text-emerald-300">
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
                  {c.note && (
                    <p className="mt-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-200/90">
                      หมายเหตุ: {c.note}
                    </p>
                  )}
                  {c.cashCounted > 0 && <ThaiCashBreakdownStrip amount={c.cashCounted} maxChips={5} size="xs" className="mt-1.5" />}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold ${
                      c.cashDiff === 0
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : c.cashDiff > 0
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                          : "bg-rose-500/15 text-rose-700 dark:text-rose-400"
                    }`}
                  >
                    {c.cashDiff === 0 ? "ตรงเป๊ะ" : c.cashDiff > 0 ? `+฿${c.cashDiff}` : `-฿${Math.abs(c.cashDiff)}`}
                  </span>
                  <span className="price text-base font-extrabold text-emerald-700 dark:text-amber-300">
                    ฿{c.grandTotal.toLocaleString("th-TH")}
                  </span>
                  <button
                    type="button"
                    onClick={() => printReport(c)}
                    className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !px-3"
                    aria-label={`พิมพ์ใบสรุปกะ ${c.id}`}
                  >
                    <Printer size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
