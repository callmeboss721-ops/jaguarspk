import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ArrowDownToLine, ClipboardCheck, Loader2, PackagePlus, RefreshCw, Send, Trash2 } from "lucide-react";
import { staffMoveStock, staffStockOverview, type StockOverview } from "@/lib/stock-api";

type Toast = { msg: string; error?: boolean } | null;
type Mode = "receive" | "adjust" | "waste";

const MODE_META: Record<Mode, { label: string; icon: typeof PackagePlus; hint: string; ok: string }> = {
  receive: { label: "รับเข้า", icon: ArrowDownToLine, hint: "จำนวนที่รับเพิ่ม", ok: "รับของเข้าแล้ว" },
  adjust: { label: "นับใหม่", icon: ClipboardCheck, hint: "จำนวนที่นับได้จริง", ok: "ปรับสต๊อกแล้ว" },
  waste: { label: "ตัดเสีย", icon: Trash2, hint: "จำนวนที่เสีย/หาย", ok: "ตัดของเสียแล้ว" },
};
const KIND_TH: Record<string, string> = { receive: "รับเข้า", sale: "ขาย", adjust: "นับใหม่", waste: "ตัดเสีย", restore: "คืนสต๊อก" };

function fmt(iso: string) {
  try {
    return new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short", timeZone: "Asia/Bangkok" }).format(new Date(iso));
  } catch {
    return iso.slice(5, 16);
  }
}

export function StaffStockPanel({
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
  const [data, setData] = useState<StockOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<{ id: string; mode: Mode } | null>(null);
  const [amount, setAmount] = useState("");
  const [cost, setCost] = useState("");
  const [low, setLow] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await staffStockOverview({ data: { token } }));
    } catch (e) {
      onError(e);
    } finally {
      setLoading(false);
    }
  }, [token, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  const nameOf = (id: string) => data?.items.find((i) => i.id === id)?.name ?? id;
  const tracked = data?.items.filter((i) => i.tracked) ?? [];
  const lowItems = tracked.filter((i) => i.qty <= i.low);

  const submit = async () => {
    if (!open) return;
    setBusy(true);
    try {
      await staffMoveStock({
        data: {
          token,
          itemId: open.id,
          kind: open.mode,
          amount: Number(amount),
          cost: cost === "" ? undefined : Number(cost),
          low: low === "" ? undefined : Number(low),
          staffLabel: staffName || undefined,
        },
      });
      setToast({ msg: MODE_META[open.mode].ok });
      setOpen(null);
      setAmount("");
      setCost("");
      setLow("");
      await load();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4" id="staff-stock-panel">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="stk-stat"><span>ติดตามอยู่</span><b>{tracked.length}<small>/{data?.items.length ?? 0}</small></b></div>
        <div className={`stk-stat ${lowItems.length ? "is-warn" : ""}`}><span>ใกล้หมด</span><b>{lowItems.length}</b></div>
        <div className="stk-stat"><span>มูลค่าต้นทุน</span><b>฿{(data?.value ?? 0).toLocaleString("th-TH")}</b></div>
        <div className="stk-stat"><span>Telegram</span><b className="!text-base">{data?.telegram.configured ? `${data.telegram.linked} แชทเชื่อมแล้ว` : "ยังไม่ตั้งค่า"}</b></div>
      </div>

      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg">สต๊อกสินค้า</h3>
        <button type="button" className="fy-btn-ghost inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs" onClick={() => void load()} aria-label="รีเฟรช">
          {loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} รีเฟรช
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {(data?.items ?? []).map((it) => {
          const pct = it.tracked ? Math.min(100, Math.round((it.qty / Math.max(it.low * 4, 20)) * 100)) : 0;
          const state = !it.tracked ? "off" : it.qty <= 0 ? "out" : it.qty <= it.low ? "low" : "ok";
          const isOpen = open?.id === it.id;
          return (
            <article key={it.id} className={`stk-card is-${state}`}>
              <div className="stk-top">
                <img src={it.image} alt="" width={64} height={64} className="stk-img" loading="lazy" />
                <div className="min-w-0 flex-1">
                  <p className="stk-name">{it.name}</p>
                  <p className="stk-sub">
                    <code>{it.id}</code> · ฿{it.price}
                    {it.cost > 0 && <> · ทุน ฿{it.cost}</>}
                  </p>
                </div>
                <div className="stk-qty">
                  <b>{it.tracked ? it.qty : "—"}</b>
                  <span>{state === "off" ? "ไม่ติดตาม" : state === "out" ? "หมด" : state === "low" ? "ใกล้หมด" : "คงเหลือ"}</span>
                </div>
              </div>
              <div className="stk-meter" aria-hidden><i style={{ width: `${pct}%` }} /></div>
              <div className="stk-actions">
                {(Object.keys(MODE_META) as Mode[]).map((m) => {
                  const Icon = MODE_META[m].icon;
                  return (
                    <button
                      key={m}
                      type="button"
                      className={isOpen && open?.mode === m ? "is-on" : ""}
                      onClick={() => {
                        setOpen(isOpen && open?.mode === m ? null : { id: it.id, mode: m });
                        setAmount("");
                        setCost(it.cost ? String(it.cost) : "");
                        setLow(it.tracked ? String(it.low) : "");
                      }}
                    >
                      <Icon size={14} /> {MODE_META[m].label}
                    </button>
                  );
                })}
              </div>
              {isOpen && open && (
                <form
                  className="stk-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submit();
                  }}
                >
                  <label>
                    {MODE_META[open.mode].hint}
                    <input inputMode="numeric" autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="0" required />
                  </label>
                  {open.mode !== "waste" && (
                    <>
                      <label>
                        ต้นทุน/หน่วย ฿
                        <input inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value.replace(/\D/g, ""))} placeholder="0" />
                      </label>
                      <label>
                        เตือนเมื่อเหลือ ≤
                        <input inputMode="numeric" value={low} onChange={(e) => setLow(e.target.value.replace(/\D/g, ""))} placeholder="5" />
                      </label>
                    </>
                  )}
                  <button type="submit" disabled={busy || amount === ""} className="stk-save">
                    {busy ? <Loader2 size={15} className="animate-spin" /> : null} บันทึก
                  </button>
                </form>
              )}
            </article>
          );
        })}
      </div>

      {lowItems.length > 0 && (
        <p className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-500">
          <AlertTriangle size={16} /> ใกล้หมด: {lowItems.map((i) => `${i.name} (${i.qty})`).join(", ")}
        </p>
      )}

      <section className="fy-card p-4">
        <h3 className="mb-2 font-display text-base">ความเคลื่อนไหวล่าสุด</h3>
        {data && data.moves.length === 0 && <p className="text-sm text-[var(--fy-fg-m)]">ยังไม่มีรายการ — กด “รับเข้า” เพื่อเริ่มติดตามสต๊อก</p>}
        <ul className="divide-y divide-[var(--fy-border)]">
          {data?.moves.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2 text-sm">
              <span className={`stk-delta ${m.delta >= 0 ? "is-plus" : "is-minus"}`}>{m.delta >= 0 ? "+" : ""}{m.delta}</span>
              <span className="min-w-0 flex-1 truncate">{nameOf(m.itemId)} <em className="not-italic text-[var(--fy-fg-m)]">· {KIND_TH[m.kind]}{m.ref ? ` · ${m.ref}` : ""}</em></span>
              <span className="text-xs text-[var(--fy-fg-m)]">→ {m.qtyAfter} · {fmt(m.at)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="fy-card p-4">
        <h3 className="mb-1 flex items-center gap-2 font-display text-base"><Send size={16} /> บอท Telegram</h3>
        <p className="mb-2 text-sm text-[var(--fy-fg-m)]">
          {data?.telegram.configured
            ? "เปิดแชทกับบอท แล้วพิมพ์ /login ตามด้วย PIN พนักงาน เพื่อรับแจ้งเตือนออเดอร์/สต๊อกใกล้หมด และสั่งงานได้"
            : "ตั้งค่า TELEGRAM_BOT_TOKEN และ TELEGRAM_WEBHOOK_SECRET ใน environment แล้วตั้ง webhook ไปที่ /api/telegram"}
        </p>
        <div className="grid gap-1 text-xs sm:grid-cols-2">
          {["/stock ดูสต๊อก", "/low ใกล้หมด", "/add red 24 รับของเข้า", "/sell red 2 ตัดขาย", "/set red 10 นับใหม่", "/today ยอดวันนี้", "/orders ออเดอร์ค้าง", "/done SPK-XXXX ปิดออเดอร์"].map((c) => (
            <code key={c} className="rounded-md bg-[var(--fy-muted)] px-2 py-1">{c}</code>
          ))}
        </div>
      </section>
    </div>
  );
}
