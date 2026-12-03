import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, Camera, CheckCircle2, Loader2, ScanLine, Trash2, TrendingUp } from "lucide-react";
import {
  EXPENSE_CATS,
  staffAddEntry,
  staffDeleteEntry,
  staffLedgerSummary,
  staffMatchOrders,
  type LedgerSummary,
  type OrderMatch,
  type Range,
} from "@/lib/ledger-api";
import { ocrSlip, type SlipInfo } from "@/lib/slip-ocr";

type Toast = { msg: string; error?: boolean } | null;
const baht = (n: number) => `฿${Math.round(n).toLocaleString("th-TH")}`;
const RANGES: { id: Range; label: string }[] = [
  { id: "today", label: "วันนี้" },
  { id: "7d", label: "7 วัน" },
  { id: "30d", label: "30 วัน" },
];
const POLL_MS = 4000;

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
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const [range, setRange] = useState<Range>("today");
  const [s, setS] = useState<LedgerSummary | null>(null);
  const [flash, setFlash] = useState(0);
  const lastVersion = useRef("");
  const [live, setLive] = useState(true);

  // expense form
  const [exAmt, setExAmt] = useState("");
  const [exCat, setExCat] = useState<string>(EXPENSE_CATS[0]);
  const [exNote, setExNote] = useState("");
  const [busy, setBusy] = useState(false);

  // slip
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrPct, setOcrPct] = useState(0);
  const [slip, setSlip] = useState<SlipInfo | null>(null);
  const [slipAmt, setSlipAmt] = useState("");
  const [slipRef, setSlipRef] = useState("");
  const [matches, setMatches] = useState<OrderMatch[]>([]);
  const [linkOrder, setLinkOrder] = useState<string>("");
  const [preview, setPreview] = useState<string | null>(null);

  const load = useCallback(
    async (quiet = false) => {
      try {
        const d = await staffLedgerSummary({ data: { token, range } });
        setLive(true);
        if (d.version !== lastVersion.current) {
          if (lastVersion.current) setFlash((f) => f + 1);
          lastVersion.current = d.version;
        }
        setS(d);
      } catch (e) {
        setLive(false);
        if (!quiet) onError(e);
      }
    },
    [token, range, onError],
  );

  useEffect(() => {
    lastVersion.current = "";
    void load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void load(true);
    }, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  const addExpense = async () => {
    setBusy(true);
    try {
      await staffAddEntry({ data: { token, kind: "expense", amount: Number(exAmt), category: exCat, note: exNote, staffLabel: staffName || undefined } });
      setExAmt("");
      setExNote("");
      setToast({ msg: "บันทึกรายจ่ายแล้ว" });
      await load(true);
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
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
      if (info.amount) setMatches(await staffMatchOrders({ data: { token, amount: info.amount } }).catch(() => []));
      if (info.amount == null) setToast({ msg: "อ่านยอดไม่ชัด กรุณากรอกยอดเอง", error: true });
    } catch (e) {
      setToast({ msg: `OCR ไม่สำเร็จ: ${e instanceof Error ? e.message : "ลองถ่ายใหม่"}`, error: true });
      setSlip({ amount: null, ref: null, bank: null, dateIso: null, raw: "" });
    } finally {
      setOcrBusy(false);
    }
  };

  const confirmSlip = async () => {
    if (!slip) return;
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
      setToast({ msg: linkOrder ? `ยืนยันการโอน ${linkOrder} แล้ว` : "บันทึกรายรับจากสลิปแล้ว" });
      setSlip(null);
      setPreview(null);
      setMatches([]);
      await load(true);
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  const maxBar = Math.max(1, ...(s?.days.map((d) => Math.max(d.income, d.expense)) ?? [1]));

  return (
    <div className="grid gap-4" id="staff-ledger-panel">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {RANGES.map((r) => (
            <button key={r.id} type="button" onClick={() => setRange(r.id)} className={`led-chip ${range === r.id ? "is-on" : ""}`}>
              {r.label}
            </button>
          ))}
        </div>
        <span className={`led-live ${live ? "" : "is-off"}`}><i />{live ? "สด · อัปเดตอัตโนมัติ" : "ขาดการเชื่อมต่อ"}</span>
      </div>

      <div key={flash} className="led-kpis">
        <div className="led-kpi is-in"><ArrowDownCircle size={18} /><span>รายรับ</span><b>{baht(s?.income ?? 0)}</b><small>{s?.orderCount ?? 0} ออเดอร์</small></div>
        <div className="led-kpi is-out"><ArrowUpCircle size={18} /><span>รายจ่าย</span><b>{baht(s?.expense ?? 0)}</b><small>{s?.expenseByCat[0] ? `สูงสุด ${s.expenseByCat[0].cat}` : "—"}</small></div>
        <div className={`led-kpi is-net ${(s?.net ?? 0) < 0 ? "is-neg" : ""}`}><TrendingUp size={18} /><span>คงเหลือสุทธิ</span><b>{baht(s?.net ?? 0)}</b><small>เงินสด {baht(s?.incomeByMethod.cash ?? 0)} · โอน {baht(s?.incomeByMethod.qr ?? 0)}</small></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="led-card">
          <h3><ScanLine size={16} /> สแกนสลิปลูกค้าโอน (OCR)</h3>
          <label className="led-drop">
            {ocrBusy ? <Loader2 className="animate-spin" size={22} /> : <Camera size={22} />}
            <span>{ocrBusy ? `กำลังอ่านสลิป ${Math.round(ocrPct * 100)}%` : "ถ่าย/เลือกรูปสลิป"}</span>
            <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={ocrBusy} onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {slip && (
            <div className="led-slip">
              {preview && <img src={preview} alt="สลิป" className="led-slip-img" />}
              <div className="grid flex-1 gap-2">
                <p className="text-xs text-muted">{slip.bank ?? "ไม่ทราบธนาคาร"}{slip.dateIso ? ` · ${tm(slip.dateIso)}` : ""} — ตรวจและแก้ได้ก่อนบันทึก</p>
                <label>ยอดโอน ฿<input inputMode="decimal" value={slipAmt} onChange={(e) => setSlipAmt(e.target.value.replace(/[^\d.]/g, ""))} /></label>
                <label>เลขอ้างอิง (กันบันทึกซ้ำ)<input value={slipRef} onChange={(e) => setSlipRef(e.target.value.toUpperCase())} /></label>
                {matches.length > 0 && (
                  <div className="grid gap-1">
                    <p className="text-xs text-em-hi">พบออเดอร์ยอดตรงกัน — เลือกเพื่อยืนยันการจ่าย</p>
                    {matches.map((m) => (
                      <button key={m.code} type="button" className={`led-match ${linkOrder === m.code ? "is-on" : ""}`} onClick={() => setLinkOrder(linkOrder === m.code ? "" : m.code)}>
                        {linkOrder === m.code && <CheckCircle2 size={14} />} {m.code} · {baht(m.total)} · {tm(m.at)}
                      </button>
                    ))}
                  </div>
                )}
                <button type="button" className="led-save" disabled={busy || !(Number(slipAmt) > 0)} onClick={() => void confirmSlip()}>
                  {busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} {linkOrder ? `ยืนยันจ่าย ${linkOrder}` : "บันทึกเป็นรายรับ"}
                </button>
              </div>
            </div>
          )}
          <p className="mt-2 text-[11px] text-muted">อ่านบนเครื่องเอง ไม่ส่งรูปออกนอกร้าน · ตรวจยอดให้ตรงกับสลิปทุกครั้ง · สลิปซ้ำจะถูกกันอัตโนมัติ</p>
        </section>

        <section className="led-card">
          <h3><ArrowUpCircle size={16} /> บันทึกรายจ่าย</h3>
          <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); void addExpense(); }}>
            <div className="flex flex-wrap gap-1.5">
              {EXPENSE_CATS.map((c) => (
                <button key={c} type="button" className={`led-chip ${exCat === c ? "is-on" : ""}`} onClick={() => setExCat(c)}>{c}</button>
              ))}
            </div>
            <label>จำนวนเงิน ฿<input inputMode="decimal" value={exAmt} onChange={(e) => setExAmt(e.target.value.replace(/[^\d.]/g, ""))} placeholder="0" required /></label>
            <label>รายละเอียด<input value={exNote} onChange={(e) => setExNote(e.target.value)} placeholder="เช่น ซื้อขวด 100 ใบ" maxLength={120} /></label>
            <button type="submit" className="led-save is-out" disabled={busy || !(Number(exAmt) > 0)}>{busy ? <Loader2 size={15} className="animate-spin" /> : null} บันทึกรายจ่าย</button>
          </form>
          {s && s.expenseByCat.length > 0 && (
            <ul className="mt-3 grid gap-1 text-xs">
              {s.expenseByCat.map((c) => (
                <li key={c.cat} className="flex justify-between"><span className="text-muted">{c.cat}</span><b>{baht(c.amount)}</b></li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="led-card">
        <h3>7 วันล่าสุด</h3>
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
        <p className="mt-1 text-[11px] text-muted"><span className="text-em-hi">■</span> รับ <span className="text-[#ff9d6b]">■</span> จ่าย</p>
      </section>

      <section className="led-card">
        <h3>รายการล่าสุด (สด)</h3>
        {s && s.feed.length === 0 && <p className="text-sm text-muted">ยังไม่มีรายการในช่วงนี้</p>}
        <ul className="led-feed">
          {s?.feed.map((f) => (
            <li key={f.key} className={f.kind}>
              <span className="dot" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{f.label}{!f.counted && <em className="ml-1 text-[10px] font-normal text-muted">(ยืนยันออเดอร์)</em>}</p>
                <p className="truncate text-[11px] text-muted">{f.sub} · {tm(f.at)}</p>
              </div>
              <b className={f.kind === "income" ? "text-em-hi" : "text-[#ff9d6b]"}>{f.kind === "income" ? "+" : "−"}{baht(f.amount)}</b>
              {f.id != null && (
                <button type="button" aria-label="ลบรายการ" className="led-del" onClick={async () => { if (!confirm("ลบรายการนี้?")) return; try { await staffDeleteEntry({ data: { token, id: f.id as number } }); await load(true); } catch (e) { onError(e); } }}>
                  <Trash2 size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
