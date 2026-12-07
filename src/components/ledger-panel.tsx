import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, Camera, CheckCircle2, Download, Loader2, Lock, PieChart as PieIcon, ScanLine, TrendingUp, X } from "lucide-react";
import {
  EXPENSE_CATS,
  staffAddEntry,
  staffDeleteEntry,
  staffLedgerSummary,
  staffMatchOrders,
  staffUpdateEntry,
  type LedgerSummary,
  type OrderMatch,
  type Range,
} from "@/lib/ledger-api";
import { staffUpdateOrder } from "@/lib/ops-api";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { ocrSlip, type SlipInfo } from "@/lib/slip-ocr";
import { TransactionHistoryList, type TxEditPayload } from "@/components/ui/transaction-history";
import { ThaiCashBreakdownStrip } from "@/components/ui/thai-cash";
import { JaguarDonutChart } from "@/components/ui/jaguar-donut-chart";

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
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  canEdit?: boolean;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const [range, setRange] = useState<Range>("today");
  const [s, setS] = useState<LedgerSummary | null>(null);
  const [flash, setFlash] = useState(0);
  const lastVersion = useRef("");
  const inFlightRef = useRef(false);
  const reqSeqRef = useRef(0);
  const [live, setLive] = useState(true);

  // expense form
  const [exAmt, setExAmt] = useState("");
  const [exCat, setExCat] = useState<string>(EXPENSE_CATS[0]);
  const [exNote, setExNote] = useState("");
  const [busy, setBusy] = useState(false);
  const submitLockRef = useRef(false);

  // slip
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrPct, setOcrPct] = useState(0);
  const [slip, setSlip] = useState<SlipInfo | null>(null);
  const [slipAmt, setSlipAmt] = useState("");
  const [slipRef, setSlipRef] = useState("");
  const [matches, setMatches] = useState<OrderMatch[]>([]);
  const [linkOrder, setLinkOrder] = useState<string>("");
  const [preview, setPreview] = useState<string | null>(null);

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
        const d = await staffLedgerSummary({ data: { token, range } });
        if (seq !== reqSeqRef.current) return;
        setLive(true);
        if (d.version !== lastVersion.current) {
          if (lastVersion.current) setFlash((f) => f + 1);
          lastVersion.current = d.version;
        }
        setS(d);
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

  const addExpense = async () => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    unlockSfx();
    setBusy(true);
    try {
      await staffAddEntry({
        data: { token, kind: "expense", amount: Number(exAmt), category: exCat, note: exNote, staffLabel: staffName || undefined },
      });
      setExAmt("");
      setExNote("");
      playSfx("save");
      setToast({ msg: "บันทึกรายจ่ายแล้ว" });
      await load(true);
    } catch (e) {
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
    setLinkOrder("");
    setPreview(URL.createObjectURL(file));
    setOcrBusy(true);
    setOcrPct(0);
    try {
      const info = await ocrSlip(file, setOcrPct);
      setSlip(info);
      setSlipAmt(info.amount != null ? String(info.amount) : "");
      setSlipRef(info.ref ?? "");
      if (info.amount) {
        playSfx("stamp");
        setMatches(await staffMatchOrders({ data: { token, amount: info.amount } }).catch(() => []));
      }
      if (info.amount == null) {
        playSfx("error");
        setToast({ msg: "อ่านยอดไม่ชัด กรุณากรอกยอดเอง", error: true });
      }
    } catch (e) {
      playSfx("error");
      setToast({ msg: `อ่านสลิปไม่สำเร็จ: ${e instanceof Error ? e.message : "ลองถ่ายใหม่"}`, error: true });
      setSlip({ amount: null, ref: null, bank: null, dateIso: null, raw: "" });
    } finally {
      setOcrBusy(false);
    }
  };

  const confirmSlip = async () => {
    if (!slip || submitLockRef.current) return;
    submitLockRef.current = true;
    unlockSfx();
    setBusy(true);
    try {
      await staffAddEntry({
        data: {
          token,
          kind: "income",
          amount: Number(slipAmt),
          method: "transfer",
          category: "ลูกค้าโอน",
          orderCode: linkOrder || undefined,
          staffLabel: staffName || undefined,
          slip: { ref: slipRef || null, bank: slip.bank, at: slip.dateIso },
        },
      });
      playSfx("cashier");
      setToast({ msg: linkOrder ? `ยืนยันการโอน ${linkOrder} แล้ว` : "บันทึกรายรับจากสลิปแล้ว" });
      setSlip(null);
      setPreview(null);
      setMatches([]);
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
    setLinkOrder("");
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
    playSfx("save");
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
              className={`led-chip !min-h-[44px] px-3.5 whitespace-nowrap ${range === r.id ? "is-on" : ""}`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportLedgerCsv}
            disabled={!s?.feed?.length}
            id="ledger-export-csv"
            className="led-chip !min-h-[44px] px-3.5 inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40"
          >
            <Download size={14} /> ส่งออก CSV
          </button>
          <span className={`led-live whitespace-nowrap ${live ? "" : "is-off"}`}>
            <i />
            {live ? "สด · อัปเดตอัตโนมัติ" : "ขาดการเชื่อมต่อ"}
          </span>
        </div>
      </div>

      <div key={flash} className="led-kpis">
        <div className="led-kpi is-in"><ArrowDownCircle size={18} /><span>รายรับ</span><b>{baht(s?.income ?? 0)}</b><small>{s?.orderCount ?? 0} ออเดอร์</small></div>
        <div className="led-kpi is-out"><ArrowUpCircle size={18} /><span>รายจ่าย</span><b>{baht(s?.expense ?? 0)}</b><small>{s?.expenseByCat[0] ? `สูงสุด ${s.expenseByCat[0].cat}` : "—"}</small></div>
        <div className={`led-kpi is-net ${(s?.net ?? 0) < 0 ? "is-neg" : ""}`}><TrendingUp size={18} /><span>คงเหลือสุทธิ</span><b>{baht(s?.net ?? 0)}</b><small>เงินสด {baht(s?.incomeByMethod.cash ?? 0)} · โอน {baht(s?.incomeByMethod.qr ?? 0)}</small></div>
      </div>

      {!canEdit ? (
        <div
          className="fy-card flex flex-wrap items-center justify-between gap-2 border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200"
          id="ledger-readonly-banner"
        >
          <span className="inline-flex items-center gap-1.5 font-extrabold">
            <Lock size={14} /> โหมดพนักงาน: ดูสรุปบัญชีและรายการธุรกรรมได้ครบทุกจุด
          </span>
          <span className="text-[var(--fy-fg-m)]">การเพิ่ม/แก้ไข/ลบรายการบัญชี สงวนสิทธิ์เฉพาะเจ้าของร้าน (PIN เจ้าของร้าน)</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-2">
          <section className="led-card">
            <h3>
              <ScanLine size={16} className="text-emerald-600 dark:text-emerald-400" /> สแกนสลิปลูกค้าโอนอัตโนมัติ
            </h3>
            <label className="led-drop">
              {ocrBusy ? <Loader2 className="animate-spin" size={22} /> : <Camera size={22} />}
              <span>{ocrBusy ? `กำลังอ่านสลิป ${Math.round(ocrPct * 100)}%` : "ถ่าย/เลือกรูปสลิป"}</span>
              <input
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
            {slip && (
              <div className="led-slip">
                {preview && <img src={preview} alt="สลิป" decoding="async" className="led-slip-img" />}
                <div className="grid flex-1 gap-2">
                  <p className="text-xs text-[var(--fy-fg-m)]">
                    {slip.bank ?? "ไม่ทราบธนาคาร"}
                    {slip.dateIso ? ` · ${tm(slip.dateIso)}` : ""} — ตรวจและแก้ได้ก่อนบันทึก
                  </p>
                  <label>
                    ยอดโอน ฿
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
                        พบออเดอร์ยอดตรงกัน — เลือกเพื่อยืนยันการจ่าย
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
                          }}
                        >
                          {linkOrder === m.code && <CheckCircle2 size={14} />} {m.code} · {baht(m.total)} · {tm(m.at)}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-2">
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
                      {linkOrder ? `ยืนยันจ่าย ${linkOrder}` : "บันทึกเป็นรายรับ"}
                    </button>
                  </div>
                </div>
              </div>
            )}
            <p className="mt-2 text-[11px] text-[var(--fy-fg-m)]">
              อ่านบนเครื่องเอง ไม่ส่งรูปออกนอกร้าน · ตรวจยอดให้ตรงกับสลิปทุกครั้ง · สลิปซ้ำจะถูกกันอัตโนมัติ
            </p>
          </section>

          <section className="led-card">
            <h3>
              <ArrowUpCircle size={16} className="text-rose-600 dark:text-rose-400" /> บันทึกรายจ่าย
            </h3>
            <form
              className="grid gap-2"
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
                    className={`led-chip !min-h-[44px] px-3.5 ${exCat === c ? "is-on" : ""}`}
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
                จำนวนเงิน ฿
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
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-amber-500/35 bg-amber-500/12 px-3 py-2 font-mono text-xs font-bold text-amber-800 active:scale-95 dark:text-amber-200"
                  >
                    +{v}
                  </button>
                ))}
              </div>
              <label>
                รายละเอียด
                <input
                  value={exNote}
                  onChange={(e) => setExNote(e.target.value)}
                  placeholder="เช่น ซื้อขวด 100 ใบ"
                  maxLength={120}
                  className="min-h-[44px] text-base sm:text-sm"
                />
              </label>
              <button type="submit" className="led-save is-out" disabled={busy || !(Number(exAmt) > 0)}>
                {busy ? <Loader2 size={15} className="animate-spin" /> : null} บันทึกรายจ่าย
              </button>
            </form>
          </section>
        </div>
      )}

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
