import { useCallback, useEffect, useState } from "react";
import { EcosystemFilterBar } from "@/components/ui/ecosystem-filter-bar";
import { BadgeIcon, productBadgeIconName } from "@/components/ui/badge-icon";
import { useEcosystemFilter } from "@/lib/ecosystem-filter";
import { staffDeletePerk, staffPerksList, staffRecordPerk, type PerksListResult } from "@/lib/perks-api";
import { staffStockOverview } from "@/lib/stock-api";
import type { StockRow } from "@/lib/stock.server";
import { playSfx, unlockSfx } from "@/lib/sfx";

type Toast = { msg: string; error?: boolean } | null;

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
  const [stock, setStock] = useState<StockRow[]>([]);
  const [itemId, setItemId] = useState("red");
  const [qty, setQty] = useState("1");
  const [emp, setEmp] = useState("นอต");
  const [payMethod, setPayMethod] = useState<"cash" | "qr" | "deduct">("cash");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [res, ov] = await Promise.all([
        staffPerksList({
          data: {
            token,
            preset: eco.query.preset,
            from: eco.query.from,
            to: eco.query.to,
            granularity: eco.query.granularity,
            kind: "staff_buy",
            employee: eco.query.employee,
            category: eco.query.category,
          },
        }),
        stock.length ? Promise.resolve(null) : staffStockOverview({ data: { token } }),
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

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const q = Math.max(1, Math.floor(Number(qty) || 0));
    setBusy(true);
    try {
      unlockSfx();
      const res = await staffRecordPerk({
        data: {
          token,
          kind: "staff_buy",
          itemId,
          qty: q,
          employeeName: emp.trim() || staffName,
          payMethod,
          note: note.trim() || null,
          staffLabel: staffName,
        },
      });
      playSfx(payMethod === "cash" ? "cash" : "qr");
      setToast({ msg: `บันทึกพนงซื้อราคาทุนแล้ว · ยอด ฿${Math.round(res.totalCost)}` });
      setQty("1");
      setNote("");
      await load();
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
      setToast({ msg: "ลบรายการและคืนสต็อกแล้ว" });
      await load();
    } catch (err) {
      onError(err);
    }
  };

  const employees = data?.employees ?? ["นอต", "หนอน"];
  const totalBuy = data?.totalsByKind.staff_buy.cost ?? 0;
  const cashTotal = (data?.rows ?? [])
    .filter((r) => r.payMethod === "cash")
    .reduce((s, r) => s + r.paidAmount, 0);

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" data-panel="staffbuy">
      <EcosystemFilterBar employees={employees} showEmployee showCategory showBranch />

      <div className="rounded-2xl border border-[rgba(0,166,81,0.28)] bg-[#0C1510] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black text-white">พนงซื้อราคาทุน</h3>
            <p className="text-xs text-[#94A3B8]">
              บันทึกการซื้อสินค้าในราคาทุนของพนักงาน แยกหมวดหมู่และยอดรวมตามช่วงเวลา (ตัดสต็อก + ลงบัญชีอัตโนมัติ)
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <span className="flex items-center justify-end gap-1 text-[11px] text-[#94A3B8]">
                <BadgeIcon name="ui-cash" size="2xs" />
                <span>รับเงินสด</span>
              </span>
              <p className="text-base font-black text-[#00A651]">฿{Math.round(cashTotal).toLocaleString("th-TH")}</p>
            </div>
            <div className="text-right">
              <span className="text-[11px] text-[#94A3B8]">ยอดรวมทั้งหมด</span>
              <p className="text-lg font-black text-[#FFC400]">฿{Math.round(totalBuy).toLocaleString("th-TH")}</p>
            </div>
          </div>
        </div>

        <form onSubmit={submit} className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={itemId}
            onChange={(e) => setItemId(e.target.value)}
            className="min-h-[42px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
          >
            {stock.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} (ทุน ฿{Math.round(s.packCost)})
              </option>
            ))}
          </select>

          <input
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            placeholder="จำนวน"
            className="min-h-[42px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
          />

          <input
            type="text"
            list="staffbuy-emp-list"
            value={emp}
            onChange={(e) => setEmp(e.target.value)}
            placeholder="ชื่อพนักงาน"
            className="min-h-[42px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
          />
          <datalist id="staffbuy-emp-list">
            {employees.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>

          <select
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value as "cash" | "qr" | "deduct")}
            className="min-h-[42px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
          >
            <option value="cash">จ่ายเงินสด</option>
            <option value="qr">โอน QR</option>
            <option value="deduct">หักบัญชี/เบิก</option>
          </select>

          <button
            type="submit"
            disabled={busy}
            className="min-h-[42px] rounded-xl bg-[#A6FF00] px-4 text-xs font-black text-[#050816] transition active:scale-95 disabled:opacity-50"
          >
            {busy ? "กำลังบันทึก..." : "+ บันทึกซื้อราคาทุน"}
          </button>
        </form>
      </div>

      <section className="rounded-2xl border border-[rgba(0,166,81,0.22)] bg-[#0C1510] p-4">
        <h4 className="mb-2.5 text-xs font-extrabold text-[#94A3B8]">
          ประวัติพนงซื้อราคาทุน ({data?.rows.length ?? 0})
        </h4>
        <div className="grid gap-2">
          {(data?.rows ?? []).map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#060B08] px-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <BadgeIcon name={productBadgeIconName(r.itemId, r.cat)} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-white">
                    {r.itemName} ×{r.qty}
                  </p>
                  <p className="truncate text-[11px] text-[#94A3B8]">
                    โดย {r.employeeName} · {r.payMethod === "cash" ? "เงินสด" : r.payMethod === "qr" ? "โอน QR" : "หักบัญชี"}
                    {r.note ? ` · ${r.note}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {r.payMethod === "cash" && <BadgeIcon name="ui-cash" size="xs" />}
                {r.payMethod === "qr" && <BadgeIcon name="ui-qr-scan" size="xs" />}
                <span className="text-xs font-black text-[#FFC400]">
                  ฿{Math.round(r.totalCost).toLocaleString("th-TH")}
                </span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void remove(r.id)}
                    aria-label="ลบรายการ"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/30 bg-[#1F0D0D] active:scale-95"
                  >
                    <BadgeIcon name="ui-trash-red" size="xs" />
                  </button>
                )}
              </div>
            </div>
          ))}
          {(!data || data.rows.length === 0) && (
            <p className="py-6 text-center text-xs text-[#94A3B8]">ยังไม่มีรายการในช่วงเวลาที่เลือก</p>
          )}
        </div>
      </section>
    </div>
  );
}
