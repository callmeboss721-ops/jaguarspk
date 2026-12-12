import { useCallback, useEffect, useState } from "react";
import { EcosystemFilterBar } from "@/components/ui/ecosystem-filter-bar";
import { BadgeIcon, productBadgeIconName } from "@/components/ui/badge-icon";
import { useEcosystemFilter } from "@/lib/ecosystem-filter";
import { staffDeletePerk, staffPerksList, staffRecordPerk, type PerkKind, type PerksListResult } from "@/lib/perks-api";
import { staffStockOverview } from "@/lib/stock-api";
import type { StockRow } from "@/lib/stock.server";
import { playSfx, unlockSfx } from "@/lib/sfx";

type Toast = { msg: string; error?: boolean } | null;
type PerkTab = "giveaway" | "freebie" | "quota";

const TABS: { id: PerkTab; label: string; desc: string; icon: "ui-crown" | "pt-plus-gold" | "ui-shift" }[] = [
  { id: "giveaway", label: "หมวดแจก", desc: "แจกฟรี / ชิม / การตลาด (ตัดสต็อก + บันทึกต้นทุน)", icon: "ui-crown" },
  { id: "freebie", label: "หมวดแถม", desc: "แถมลูกค้าตามโปรโมชั่น (ตัดสต็อก + ระบุผู้รับ)", icon: "pt-plus-gold" },
  { id: "quota", label: "โควต้า พนง", desc: "โควต้าเบิกใช้ของพนักงาน (ไม่จำกัดเพดาน · บันทึกตามจริง)", icon: "ui-shift" },
];

export function StaffPerksPanel({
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
  const [tab, setTab] = useState<PerkTab>("giveaway");
  const [data, setData] = useState<PerksListResult | null>(null);
  const [stock, setStock] = useState<StockRow[]>([]);
  const [itemId, setItemId] = useState("red");
  const [qty, setQty] = useState("1");
  const [emp, setEmp] = useState("นอต");
  const [recipient, setRecipient] = useState("");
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
            kind: tab,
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
  }, [token, eco.query, tab, stock.length, onError]);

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
          kind: tab as PerkKind,
          itemId,
          qty: q,
          employeeName: emp.trim() || staffName,
          recipient: recipient.trim() || null,
          note: note.trim() || null,
          staffLabel: staffName,
        },
      });
      playSfx("stockOut");
      setToast({ msg: `บันทึกแล้ว · ตัดสต็อก ${q} ชิ้น (ต้นทุน ฿${Math.round(res.totalCost)})` });
      setQty("1");
      setRecipient("");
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

  const tabMeta = TABS.find((t) => t.id === tab) ?? TABS[0];
  const employees = data?.employees ?? ["นอต", "หนอน"];

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" data-panel="perks">
      <EcosystemFilterBar employees={employees} showEmployee showCategory showBranch />

      <div className="grid grid-cols-3 gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              unlockSfx();
              playSfx("filter");
              setTab(t.id);
            }}
            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-xs font-extrabold transition ${
              tab === t.id
                ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                : "border-white/10 bg-[#0C1510] text-[#94A3B8] hover:border-[#00A651]/40 hover:text-white"
            }`}
          >
            <BadgeIcon name={t.icon} size="xs" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      <section className="rounded-2xl border border-[rgba(0,166,81,0.28)] bg-[#0C1510] p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-white">{tabMeta.label}</h3>
            <p className="text-xs text-[#94A3B8]">{tabMeta.desc}</p>
          </div>
          <div className="text-right">
            <span className="text-[11px] text-[#94A3B8]">ต้นทุนรวมช่วงนี้</span>
            <p className="text-lg font-black text-[#FFC400]">
              ฿{Math.round(data?.totalsByKind[tab]?.cost ?? 0).toLocaleString("th-TH")}
            </p>
          </div>
        </div>

        <form onSubmit={submit} className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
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
            list="perks-emp-list"
            value={emp}
            onChange={(e) => setEmp(e.target.value)}
            placeholder="พนักงาน (เช่น นอต / หนอน)"
            className="min-h-[42px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
          />
          <datalist id="perks-emp-list">
            {employees.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>

          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder={tab === "quota" ? "หมายเหตุ (ถ้ามี)" : "ผู้รับ / ลูกค้า (ถ้ามี)"}
            className="min-h-[42px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
          />

          <button
            type="submit"
            disabled={busy}
            className="min-h-[42px] rounded-xl bg-[#A6FF00] px-4 text-xs font-black text-[#050816] transition active:scale-95 disabled:opacity-50"
          >
            {busy ? "กำลังบันทึก..." : `+ บันทึก${tabMeta.label}`}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-[rgba(0,166,81,0.22)] bg-[#0C1510] p-4">
        <h4 className="mb-2.5 text-xs font-extrabold text-[#94A3B8]">
          รายการล่าสุด ({data?.rows.length ?? 0})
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
                    โดย {r.employeeName}
                    {r.recipient ? ` → ${r.recipient}` : ""}
                    {r.note ? ` · ${r.note}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xs font-black text-[#FFC400]">
                  ทุน ฿{Math.round(r.totalCost).toLocaleString("th-TH")}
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
