import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2, Package, PackageX, RefreshCw, Search, ToggleLeft, ToggleRight, TriangleAlert } from "lucide-react";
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
  Tabs,
  formatBaht,
  formatNumber,
} from "@/components/admin/admin-ui";
import { readStaffSession } from "@/components/staff-gate";
import { staffStockOverview, type StockOverview } from "@/lib/stock-api";
import { getMenuOverrides } from "@/lib/ops-api";
import { staffSetProductAvailability } from "@/lib/admin-api";
import { playSfx, unlockSfx } from "@/lib/sfx";

export const Route = createFileRoute("/products")({
  head: () => ({ meta: [{ title: "สินค้า & สต๊อกขาย · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: ProductsPage,
});

type StockItem = StockOverview["items"][number];
type CatFilter = "all" | "bottle" | "flower" | "smoke";

const CAT_LABEL: Record<string, string> = {
  bottle: "น้ำ / ขวด",
  flower: "ดอก / กัญชา",
  smoke: "อุปกรณ์ / อื่นๆ",
};

function statusOf(item: StockItem, inStock: boolean) {
  if (!inStock) return { label: "ปิดการขาย", tone: "slate" as const };
  if (!item.tracked) return { label: "พร้อมขาย", tone: "emerald" as const };
  if (item.qty <= 0) return { label: "สินค้าหมด", tone: "rose" as const };
  if (item.qty <= item.low) return { label: "ใกล้หมด", tone: "gold" as const };
  return { label: "พร้อมขาย", tone: "emerald" as const };
}

function ProductsPage() {
  const session = readStaffSession();
  const token = session?.token ?? "";
  const isOwner = session?.role === "owner" || session?.token.startsWith("owner.");

  const [items, setItems] = useState<StockItem[]>([]);
  const [stockState, setStockState] = useState<Map<string, boolean>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState<CatFilter>("all");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [stock, ov] = await Promise.all([staffStockOverview({ data: { token } }), getMenuOverrides()]);
      setItems(stock.items);
      setStockState(new Map(ov.map((o) => [o.id, o.inStock])));
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดสินค้าไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const isOnSale = (item: StockItem) => stockState.get(item.id) ?? true;

  const counts = useMemo(() => {
    let onSale = 0;
    let offSale = 0;
    let low = 0;
    let out = 0;
    for (const item of items) {
      const on = stockState.get(item.id) ?? true;
      if (on) onSale++;
      else offSale++;
      if (item.tracked && item.qty <= 0) out++;
      else if (item.tracked && item.qty <= item.low) low++;
    }
    return { onSale, offSale, low, out };
  }, [items, stockState]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== "all" && item.cat !== filter) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.id.toLowerCase().includes(q);
    });
  }, [items, filter, search]);

  const toggle = async (item: StockItem) => {
    unlockSfx();
    const next = !(stockState.get(item.id) ?? true);
    setBusy(item.id);
    setError(null);
    try {
      await staffSetProductAvailability({ data: { token, id: item.id, inStock: next } });
      setStockState((prev) => {
        const nextMap = new Map(prev);
        nextMap.set(item.id, next);
        return nextMap;
      });
      playSfx("save");
    } catch (e) {
      playSfx("error");
      setError(e instanceof Error ? e.message : "อัปเดตสถานะสินค้าไม่สำเร็จ");
    } finally {
      setBusy(null);
    }
  };

  return (
    <AdminShell>
      <PageHeader
        kicker="จัดการสินค้า"
        title="สินค้า & สถานะการขาย"
        description="ดูสินค้าทั้งหมดในเมนู ตรวจสต๊อกคงเหลือ และเปิด/ปิดการขายรายรายการ"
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
        <StatCard label="สินค้าทั้งหมด" value={formatNumber(items.length)} hint="รวมเมนูมาตรฐานและเมนูเพิ่มเอง" icon={Package} tone="emerald" />
        <StatCard label="เปิดขายอยู่" value={formatNumber(counts.onSale)} hint={`ปิดการขาย ${counts.offSale} รายการ`} icon={ToggleRight} tone="sky" />
        <StatCard label="ใกล้หมด" value={formatNumber(counts.low)} hint="ต่ำกว่าเกณฑ์ขั้นต่ำ" icon={TriangleAlert} tone="gold" />
        <StatCard label="สินค้าหมด" value={formatNumber(counts.out)} hint="ควรเติมสต๊อกก่อนขาย" icon={PackageX} tone="rose" />
      </div>

      <AdminCard className="p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <SearchBox value={search} onChange={setSearch} placeholder="ค้นหาชื่อหรือรหัสสินค้า..." />
          <Link
            to="/inventory"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
            }}
            className="inline-flex min-h-[44px] items-center px-2 text-xs font-bold text-em-hi no-underline"
          >
            ไปที่คลังสินค้า / เติมสต๊อก →
          </Link>
        </div>
        <Tabs<CatFilter>
          value={filter}
          onChange={setFilter}
          options={[
            { id: "all", label: "ทั้งหมด", count: items.length },
            { id: "bottle", label: CAT_LABEL.bottle, count: items.filter((i) => i.cat === "bottle").length },
            { id: "flower", label: CAT_LABEL.flower, count: items.filter((i) => i.cat === "flower").length },
            { id: "smoke", label: CAT_LABEL.smoke, count: items.filter((i) => i.cat === "smoke").length },
          ]}
        />

        <div className="mt-3">
          {loading && items.length === 0 ? (
            <Spinner />
          ) : filtered.length === 0 ? (
            <EmptyState title="ไม่พบสินค้า" hint="ลองเปลี่ยนหมวดหรือคำค้นหา" icon={Search} />
          ) : (
            <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((item) => {
                const on = isOnSale(item);
                const status = statusOf(item, on);
                const isBusy = busy === item.id;
                return (
                  <li key={item.id} className="flex gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
                    <img
                      src={item.image}
                      alt=""
                      aria-hidden="true"
                      width={72}
                      height={72}
                      loading="lazy"
                      decoding="async"
                      className="size-16 shrink-0 rounded-xl bg-black/30 object-cover"
                      onError={(e) => (e.currentTarget.style.opacity = "0.3")}
                    />
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div className="min-w-0">
                        <div className="flex items-start justify-between gap-1.5">
                          <p className="min-w-0 truncate font-display text-sm font-extrabold text-ink">{item.name}</p>
                          <Pill tone={status.tone}>{status.label}</Pill>
                        </div>
                        <p className="truncate text-[10px] text-muted">
                          {CAT_LABEL[item.cat] ?? item.cat} · <span className="font-mono">{item.id}</span>
                        </p>
                      </div>
                      <div className="mt-1.5 flex items-end justify-between gap-2">
                        <div>
                          <p className="font-mono text-sm font-black text-em-hi">{formatBaht(item.price)}</p>
                          <p className="text-[10px] text-muted">
                            {item.tracked ? `คงเหลือ ${formatNumber(item.qty)} ชิ้น` : "ไม่ติดตามสต๊อก"}
                          </p>
                        </div>
                        {isOwner ? (
                          <button
                            type="button"
                            onClick={() => void toggle(item)}
                            disabled={isBusy}
                            aria-pressed={on}
                            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50 ${
                              on
                                ? "border-emerald-400/30 bg-emerald-500/15 text-em-hi hover:bg-emerald-500/25"
                                : "border-white/10 bg-white/5 text-muted hover:text-ink"
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : on ? (
                              <ToggleRight size={15} />
                            ) : (
                              <ToggleLeft size={15} />
                            )}
                            {on ? "เปิดขาย" : "ปิดขาย"}
                          </button>
                        ) : (
                          <span className="text-[10px] text-muted">เจ้าของเท่านั้น</span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </AdminCard>
    </AdminShell>
  );
}
