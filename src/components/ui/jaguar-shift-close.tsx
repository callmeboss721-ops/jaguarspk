import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Bike, Calculator, CheckCircle2, ClipboardCopy, History, Loader2, Printer, RefreshCw, ShieldCheck } from "lucide-react";
import {
  staffCloseShift,
  staffShiftSummary,
  type ShiftCloseRecord,
  type ShiftSummary,
} from "@/lib/ops-api";
import {
  FastCashCounter,
  THAI_DENOMS,
  ThaiCashBreakdownStrip,
  type DenomCounts,
} from "@/components/ui/thai-cash";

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
      setToast({ msg: `บันทึกปิดกะ #${rec.id} เรียบร้อยแล้ว` });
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
      `เงินสด (ระบบ): ฿${s.cashExpected}`,
      `เงินสด (นับจริง): ฿${s.cashCounted} [${diffLabel}]`,
      `โอน / QR: ฿${s.qrTotal}`,
      `เดลิเวอรี่: ฿${s.deliveryTotal}`,
      `ยอดรวมทั้งหมด: ฿${s.grandTotal} (${s.orderCount} บิล)`,
      `ปั๊มแต้ม: +${s.stampCount} · แลกฟรี: ${s.redeemCount}`,
      ...(s.note ? [`หมายเหตุ: ${s.note}`] : []),
    ].join("\n");
  };

  const copySummary = async (rec?: ShiftCloseRecord | null) => {
    try {
      await navigator.clipboard.writeText(buildReportText(rec));
      setToast({ msg: "คัดลอกสรุปปิดกะแล้ว วางส่ง LINE เจ้าของร้านได้เลย" });
    } catch {
      setToast({ msg: "คัดลอกไม่สำเร็จ", error: true });
    }
  };

  const printReport = (rec?: ShiftCloseRecord | null) => {
    const win = window.open("", "_blank", "width=340,height=640");
    if (!win) {
      setToast({ msg: "เบราว์เซอร์บล็อกหน้าต่างพิมพ์", error: true });
      return;
    }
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
      <h1>JAGUAR SPK · SHIFT CLOSE</h1>
      <div>${text}</div>
      ${topRows ? `<hr><p style="margin:0 0 4px;font-weight:700">สินค้าขายดีในกะ</p><table>${topRows}</table>` : ""}
      <script>window.onload=()=>{window.print();}</script></body></html>`);
    win.document.close();
  };

  if (loading && !summary) {
    return (
      <div className="flex justify-center py-10 text-[var(--fy-fg-m)]">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  return (
    <div className="grid gap-4" id="staff-shift-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-display text-base font-extrabold">สรุปยอดปิดกะ (Shift Closing)</p>
          <p className="text-xs text-[var(--fy-fg-m)]">
            นับยอดตั้งแต่ {summary ? fmtDateTime(summary.sinceAt) : "—"} · {summary?.orderCount ?? 0} บิล
            {summary && summary.cancelledCount > 0 ? ` (ยกเลิก ${summary.cancelledCount})` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className="fy-ghost-btn !min-h-10 !px-3 !text-xs" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> อัปเดต
          </button>
          <button
            type="button"
            className="fy-ghost-btn !min-h-10 !px-3 !text-xs"
            onClick={() => void copySummary(lastClosed)}
            id="shift-copy-summary"
          >
            <ClipboardCopy size={14} /> คัดลอกส่ง LINE
          </button>
          <button
            type="button"
            className="fy-ghost-btn !min-h-10 !px-3 !text-xs"
            onClick={() => printReport(lastClosed)}
            id="shift-print-report"
          >
            <Printer size={14} /> พิมพ์ 80mm
          </button>
        </div>
      </div>

      {/* Golden VIP Shift Receipt Card (ใบเสร็จทอง VIP) */}
      <section
        id="golden-vip-shift-card"
        className="relative overflow-hidden rounded-2xl border-2 border-amber-400/75 bg-gradient-to-br from-[#071f13] via-[#0c2d1c] to-[#1a1507] p-4 text-white shadow-[0_16px_38px_-14px_rgb(0_0_0/0.75)] sm:p-5"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-amber-400/20 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-12 -left-8 size-36 rounded-full bg-emerald-500/20 blur-2xl"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/25 pb-3">
          <div className="flex items-center gap-3">
            <img
              src="/icons/icon-192.png"
              alt="JAGUAR SPK"
              className="size-11 rounded-xl border border-amber-400/70 shadow-md"
            />
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-amber-300">
                JAGUAR SPK · GOLDEN SHIFT RECEIPT
              </p>
              <p className="font-display text-base font-extrabold text-white">
                ใบสรุปยอดปิดกะ VIP {lastClosed ? `#${lastClosed.id}` : "(กะปัจจุบัน)"}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold text-emerald-200/80">ยอดรวมสุทธิประจำกะ</p>
            <p className="font-mono text-2xl font-black text-amber-300 sm:text-3xl" id="shift-grand-total">
              ฿{(lastClosed?.grandTotal ?? summary?.grandTotal ?? 0).toLocaleString("th-TH")}
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-black/25 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-emerald-200/80">เงินสดในเก๊ะ</span>
              <img src="/brand/pos/pos-pay-cash-2026.webp" alt="" className="size-5 object-contain" />
            </div>
            <p className="mt-1 font-mono text-lg font-black text-emerald-300" id="shift-cash-expected">
              ฿{(lastClosed?.cashExpected ?? summary?.cashExpected ?? 0).toLocaleString("th-TH")}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/25 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-sky-200/80">โอน / QR</span>
              <img src="/brand/pos/pos-pay-qr-2026.webp" alt="" className="size-5 object-contain" />
            </div>
            <p className="mt-1 font-mono text-lg font-black text-sky-300" id="shift-qr-total">
              ฿{(lastClosed?.qrTotal ?? summary?.qrTotal ?? 0).toLocaleString("th-TH")}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/25 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-amber-200/80">เดลิเวอรี่</span>
              <Bike size={15} className="text-amber-300" />
            </div>
            <p className="mt-1 font-mono text-lg font-black text-amber-200" id="shift-delivery-total">
              ฿{(lastClosed?.deliveryTotal ?? summary?.deliveryTotal ?? 0).toLocaleString("th-TH")}
            </p>
          </div>

          <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-amber-200">ผลต่างเงินสด</span>
              <ShieldCheck size={15} className="text-amber-300" />
            </div>
            <p
              className={`mt-1 font-mono text-lg font-black ${
                (lastClosed?.cashDiff ?? diff) === 0
                  ? "text-emerald-300"
                  : (lastClosed?.cashDiff ?? diff) > 0
                    ? "text-amber-300"
                    : "text-rose-300"
              }`}
            >
              {(lastClosed?.cashDiff ?? diff) === 0
                ? "ตรงเป๊ะ ฿0"
                : `${(lastClosed?.cashDiff ?? diff) > 0 ? "+" : "-"}฿${Math.abs(lastClosed?.cashDiff ?? diff).toLocaleString("th-TH")}`}
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-100/75">
          <span>พนักงาน: <b className="text-white">{lastClosed?.staffLabel || staffName || "กะดึก"}</b></span>
          <span>
            บิลทั้งหมด <b className="text-amber-300">{lastClosed?.orderCount ?? summary?.orderCount ?? 0}</b> · ปั๊มแต้ม{" "}
            <b className="text-emerald-300">+{lastClosed?.stampCount ?? summary?.stampCount ?? 0}</b> · แลกฟรี{" "}
            <b className="text-amber-300">{lastClosed?.redeemCount ?? summary?.redeemCount ?? 0}</b>
          </span>
        </div>
      </section>

      {/* Cash Drawer Count Form + Top Items */}
      <div className="grid gap-3 xl:grid-cols-12">
        <form onSubmit={submitClose} className="fy-card grid gap-3 p-4 xl:col-span-7" id="shift-close-form">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]">
              <ShieldCheck size={14} /> ตรวจนับเงินสดจริง &amp; บันทึกปิดกะ
            </p>
            <button
              type="button"
              onClick={() => setShowFastCounter((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition ${
                showFastCounter
                  ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200"
                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]"
              }`}
              id="shift-toggle-fast-counter"
            >
              <Calculator size={12} /> {showFastCounter ? "ซ่อนแผงนับแบงค์ไว" : "เปิดแผงนับแบงค์ไว"}
            </button>
          </div>

          {showFastCounter && (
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

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              เงินสดที่นับได้จริงในลิ้นชัก (บาท)
              <input
                type="number"
                min={0}
                max={1000000}
                value={cashCounted}
                onChange={(e) => {
                  setCashCounted(e.target.value);
                  setDenomCounts({});
                }}
                className="min-h-11 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-mono text-lg font-extrabold text-[var(--fy-fg)]"
                id="shift-cash-input"
              />
              {countedNum > 0 && <ThaiCashBreakdownStrip amount={countedNum} maxChips={5} size="xs" className="mt-1" />}
            </label>
            <div className="flex flex-col justify-center rounded-xl bg-[var(--fy-muted)] px-3.5 py-2.5">
              <span className="text-[11px] text-[var(--fy-fg-m)]">ส่วนต่างเงินสด (นับจริง − ระบบ)</span>
              <span
                className={`price mt-0.5 text-xl font-extrabold ${
                  diff === 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : diff > 0
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-rose-600 dark:text-rose-400"
                }`}
                id="shift-cash-diff"
              >
                {diff === 0 ? "ตรงเป๊ะ ฿0" : diff > 0 ? `เกิน +฿${diff}` : `ขาด -฿${Math.abs(diff)}`}
              </span>
              {diff !== 0 && (
                <ThaiCashBreakdownStrip amount={Math.abs(diff)} maxChips={3} size="xs" className="mt-1.5" />
              )}
            </div>
          </div>

          <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
            หมายเหตุส่งกะ (เช่น ของใกล้หมด, เงินทอนสำรอง)
            <input
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="พิมพ์หมายเหตุถึงเจ้าของร้านหรือกะถัดไป..."
              className="min-h-11 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)]"
              id="shift-note-input"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button type="submit" disabled={busy} className="fy-pill-btn !min-h-11 !px-5" id="shift-close-submit">
              {busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
              ยืนยันบันทึกปิดกะ
            </button>
            {lastClosed && (
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400" id="shift-closed-badge">
                ปิดกะล่าสุด #{lastClosed.id} แล้ว · ยอด ฿{lastClosed.grandTotal}
              </span>
            )}
          </div>
        </form>

        <section className="fy-card p-4 xl:col-span-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]">สินค้าขายดีในกะนี้</p>
          {!summary?.topItems.length ? (
            <p className="mt-3 text-xs text-[var(--fy-fg-m)]">ยังไม่มีรายการขายในกะนี้</p>
          ) : (
            <ul className="mt-2.5 divide-y divide-[var(--fy-border)] text-sm">
              {summary.topItems.map((it) => (
                <li key={it.name} className="flex items-center justify-between gap-2 py-2">
                  <span className="truncate font-medium">
                    {it.name} <span className="text-xs text-[var(--fy-fg-m)]">×{it.qty}</span>
                  </span>
                  <span className="price text-sm font-bold text-emerald-600 dark:text-amber-400">฿{it.revenue}</span>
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
          <div className="mt-2.5 grid gap-2.5">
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
                  {c.note && <p className="mt-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-200/90">📝 {c.note}</p>}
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
                    className="fy-ghost-btn !min-h-8 !px-2"
                    aria-label={`พิมพ์ใบสรุปกะ ${c.id}`}
                  >
                    <Printer size={13} />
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
