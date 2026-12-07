import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  Loader2,
  PackagePlus,
  RefreshCw,
  Search,
  TriangleAlert,
  Warehouse,
} from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import {
  AdminCard,
  EmptyState,
  InlineError,
  PageHeader,
  Pill,
  SearchBox,
  Spinner,
  StatCard,
  formatBaht,
  formatDateTime,
  formatNumber,
} from "@/components/admin/admin-ui";
import { readStaffSession } from "@/components/staff-gate";
import { staffMoveStock, staffStockOverview, type StockOverview } from "@/lib/stock-api";
import { playSfx, unlockSfx } from "@/lib/sfx";

export const Route = createFileRoute("/inventory")({
  head: () => ({ meta: [{ title: "คลังสินค้า · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: InventoryPage,
});

type StockItem = StockOverview["items"][number];
type StockMove = StockOverview["moves"][number];

const MOVE_LABEL: Record<string, string> = {
  receive: "รับเข้า",
  sale: "ขายออก",
  adjust: "นับใหม่",
  waste: "ตัดเสีย",
  restore: "คืนสต๊อก",
};

function statusOf(item: StockItem) {
  if (!item.tracked) return { label: "ไม่ติดตาม", tone: "slate" as const };
  if (item.qty <= 0) return { label: "หมด", tone: "rose" as const };
  if (item.qty <= item.low) return { label: "ใกล้หมด", tone: "gold" as const };
  return { label: "ปกติ", tone: "emerald" as const };
}

function InventoryPage() {
  const session = readStaffSession();
  const token = session?.token ?? "";
  const isOwner = session?.role === "owner" || session?.token?.startsWith("owner.");
  const staffName = (() => {
    try {
      return sessionStorage.getItem("jg-staff-name") ?? "";
    } catch {
      return "";
    }
  })();

  const [overview, setOverview] = useState<StockOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [amounts, setAmounts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      setOverview(await staffStockOverview({ data: { token } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดสต๊อกไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const items = useMemo(() => overview?.items ?? [], [overview]);
  const lowItems = useMemo(() => items.filter((i) => i.tracked && i.qty <= i.low), [items]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => i.name.toLowerCase().includes(q) || i.id.toLowerCase().includes(q));
  }, [items, search]);

  const stats = useMemo(() => {
    const tracked = items.filter((i) => i.tracked);
    return {
      tracked: tracked.length,
      low: lowItems.filter((i) => i.qty > 0).length,
      out: lowItems.filter((i) => i.qty <= 0).length,
      value: overview?.value ?? 0,
    };
  }, [items, lowItems, overview]);

  const move = async (item: StockItem, kind: "receive" | "adjust") => {
    unlockSfx();
    const raw = amounts[item.id] ?? (kind === "receive" ? "10" : String(item.qty));
    const amount = Math.floor(Number(raw));
    if (!Number.isFinite(amount) || amount < 0 || (kind === "receive" && amount < 1)) {
      playSfx("error");
      setError("จำนวนไม่ถูกต้อง");
      return;
    }
    setBusy(item.id);
    setError(null);
    try {
      await staffMoveStock({ data: { token, itemId: item.id, kind, amount, staffLabel: staffName || undefined } });
      playSfx("save");
      await load();
    } catch (e) {
      playSfx("error");
      setError(e instanceof Error ? e.message : "อัปเดตสต๊อกไม่สำเร็จ");
    } finally {
      setBusy(null);
    }
  };

  return (
    <AdminShell>
      <PageHeader
        kicker="คลังสินค้า"
        title="คลังสินค้า"
        description="ตรวจจำนวนคงเหลือ แจ้งเตือนของใกล้หมด และบันทึกรับเข้า/นับสต๊อกใหม่"
        actions={
          <button
            type="button"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              void load();
            }}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 text-xs font-bold text-ink transition hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> รีเฟรช
          </button>
        }
      />

      {error && <div className="mb-4"><InlineError message={error} /></div>}

      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        <StatCard label="รายการที่ติดตาม" value={formatNumber(stats.tracked)} hint={`จากสินค้าทั้งหมด ${items.length} รายการ`} icon={Warehouse} tone="sky" />
        <StatCard label="ใกล้หมด" value={formatNumber(stats.low)} hint="ต่ำกว่าเกณฑ์ขั้นต่ำ" icon={TriangleAlert} tone="gold" />
        <StatCard label="หมดสต๊อก" value={formatNumber(stats.out)} hint="ต้องเติมก่อนเปิดขาย" icon={Boxes} tone="rose" />
        <StatCard label="มูลค่าสต๊อก" value={formatBaht(stats.value)} hint="คำนวณจากต้นทุนต่อหน่วย" icon={PackagePlus} tone="emerald" />
      </div>

      {loading && !overview ? (
        <Spinner />
      ) : (
        <div className="grid gap-4">
          {lowItems.length > 0 && (
            <AdminCard className="border-amber-400/25 p-3.5">
              <div className="mb-2.5 flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-lg bg-amber-400/15 text-gold">
                  <TriangleAlert size={15} />
                </span>
                <div>
                  <h2 className="font-display text-sm font-extrabold text-ink">แจ้งเตือนสต๊อกใกล้หมด</h2>
                  <p className="text-[11px] text-muted">{lowItems.length} รายการควรเติมของ</p>
                </div>
              </div>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {lowItems.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-ink">{item.name}</p>
                      <p className="font-mono text-[10px] text-muted">เหลือ {item.qty} · เกณฑ์ {item.low}</p>
                    </div>
                    {isOwner ? (
                      <button
                        type="button"
                        disabled={busy === item.id}
                        onClick={() => void move(item, "receive")}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/15 px-3 text-xs font-bold text-gold transition hover:bg-amber-400/25 disabled:opacity-50"
                      >
                        {busy === item.id ? <Loader2 size={13} className="animate-spin" /> : <PackagePlus size={13} />} +10
                      </button>
                    ) : (
                      <Pill tone="gold">{item.qty <= 0 ? "หมด" : "ใกล้หมด"}</Pill>
                    )}
                  </li>
                ))}
              </ul>
            </AdminCard>
          )}

          <AdminCard className="p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <SearchBox value={search} onChange={setSearch} placeholder="ค้นหาสินค้าในคลัง..." />
              <span className="text-[11px] text-muted">{isOwner ? "เจ้าของสามารถรับเข้า/นับสต๊อกได้" : "อ่านอย่างเดียว"}</span>
            </div>
            {filtered.length === 0 ? (
              <EmptyState title="ไม่พบสินค้า" hint="ลองล้างคำค้นหา" icon={Search} />
            ) : (
              <ul className="grid gap-2">
                {filtered.map((item) => {
                  const status = statusOf(item);
                  const isBusy = busy === item.id;
                  return (
                    <li key={item.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <img
                            src={item.image}
                            alt=""
                            aria-hidden="true"
                            width={44}
                            height={44}
                            loading="lazy"
                            decoding="async"
                            className="size-10 shrink-0 rounded-lg bg-black/30 object-cover"
                            onError={(e) => (e.currentTarget.style.opacity = "0.3")}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-ink">{item.name}</p>
                            <p className="font-mono text-[10px] text-muted">
                              {item.id} · {formatBaht(item.price)} · ต้นทุน {formatBaht(item.cost)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            <p className="font-mono text-sm font-black text-ink">{item.tracked ? formatNumber(item.qty) : "—"}</p>
                            <p className="text-[10px] text-muted">{item.tracked ? `เกณฑ์ ${item.low}` : "ไม่ติดตาม"}</p>
                          </div>
                          <Pill tone={status.tone}>{status.label}</Pill>
                        </div>
                      </div>

                      {isOwner && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-white/5 pt-2">
                          <input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            aria-label={`จำนวน ${item.name}`}
                            value={amounts[item.id] ?? ""}
                            placeholder={item.tracked ? String(item.qty) : "0"}
                            onChange={(e) => setAmounts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                            className="min-h-[44px] w-24 rounded-xl border border-white/10 bg-black/25 px-3 text-base font-bold text-ink placeholder:text-muted focus:border-emerald-400/50 focus:outline-none sm:text-xs"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void move(item, "receive")}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 text-xs font-bold text-em-hi transition hover:bg-emerald-500/25 disabled:opacity-50"
                          >
                            {isBusy ? <Loader2 size={13} className="animate-spin" /> : <ArrowUpRight size={13} />} รับเข้า
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void move(item, "adjust")}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-bold text-muted transition hover:text-ink disabled:opacity-50"
                          >
                            <ArrowDownRight size={13} /> ตั้งจำนวน
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </AdminCard>

          <AdminCard className="p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="font-display text-sm font-extrabold text-ink">ความเคลื่อนไหวสต๊อกล่าสุด</h2>
              <span className="text-[11px] font-semibold text-muted">รายการล่าสุด</span>
            </div>
            {(overview?.moves.length ?? 0) === 0 ? (
              <EmptyState title="ยังไม่มีการเคลื่อนไหว" hint="การรับเข้า ขายออก และนับสต๊อกจะแสดงที่นี่" icon={Boxes} />
            ) : (
              <ul className="divide-y divide-white/5">
                {overview!.moves.slice(0, 18).map((m: StockMove) => (
                  <li key={m.id} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">
                        {MOVE_LABEL[m.kind] ?? m.kind} · <span className="font-mono text-[11px]">{m.itemId}</span>
                      </p>
                      <p className="truncate text-[10px] text-muted">
                        {formatDateTime(m.at)}
                        {m.staff ? ` · ${m.staff}` : ""}
                        {m.note ? ` · ${m.note}` : ""}
                      </p>
                    </div>
                    <span className={`shrink-0 font-mono text-[11px] font-bold ${m.delta > 0 ? "text-em-hi" : "text-rose-300"}`}>
                      {m.delta > 0 ? "+" : ""}
                      {m.delta} → {m.qtyAfter}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </AdminCard>
        </div>
      )}
    </AdminShell>
  );
}
