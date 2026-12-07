import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bike, CheckCircle2, ClipboardList, Loader2, RefreshCw, Search, Store, XCircle } from "lucide-react";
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
  formatDateTime,
  formatNumber,
} from "@/components/admin/admin-ui";
import { readStaffSession } from "@/components/staff-gate";
import { staffListOrders, staffUpdateOrderStatus, type OrderStatus, type OrderView } from "@/lib/ops-api";
import { playSfx, unlockSfx } from "@/lib/sfx";

export const Route = createFileRoute("/orders")({
  head: () => ({ meta: [{ title: "จัดการออเดอร์ · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: OrdersPage,
});

const STATUS_META: Record<OrderStatus, { label: string; tone: "gold" | "sky" | "emerald" | "rose"; bar: string }> = {
  received: { label: "รอจัดส่ง", tone: "gold", bar: "from-amber-500 to-orange-400" },
  delivering: { label: "กำลังส่ง", tone: "sky", bar: "from-sky-500 to-cyan-400" },
  delivered: { label: "ส่งถึงแล้ว", tone: "emerald", bar: "from-emerald-600 to-teal-400" },
  cancelled: { label: "ยกเลิก", tone: "rose", bar: "from-rose-600 to-rose-400" },
};

type Filter = "all" | OrderStatus;

function OrdersPage() {
  const session = readStaffSession();
  const token = session?.token ?? "";
  const staffName = (() => {
    try {
      return sessionStorage.getItem("jg-staff-name") ?? "";
    } catch {
      return "";
    }
  })();

  const [orders, setOrders] = useState<OrderView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      setOrders(await staffListOrders({ data: { token } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดออเดอร์ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const c = { all: orders.length, received: 0, delivering: 0, delivered: 0, cancelled: 0 };
    for (const o of orders) c[o.status] += 1;
    return c;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter !== "all" && o.status !== filter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        (o.area ?? "").toLowerCase().includes(q) ||
        (o.note ?? "").toLowerCase().includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [orders, filter, search]);

  const setStatus = async (orderCode: string, status: OrderStatus) => {
    unlockSfx();
    setBusy(orderCode);
    setError(null);
    try {
      const updated = await staffUpdateOrderStatus({
        data: { token, orderCode, status, staffLabel: staffName || undefined },
      });
      setOrders((prev) => prev.map((o) => (o.orderCode === orderCode ? updated : o)));
      playSfx(status === "delivered" ? "cashier" : status === "cancelled" ? "remove" : "stamp");
    } catch (e) {
      playSfx("error");
      setError(e instanceof Error ? e.message : "อัปเดตสถานะไม่สำเร็จ");
    } finally {
      setBusy(null);
    }
  };

  const revenue = orders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0);

  return (
    <AdminShell>
      <PageHeader
        kicker="จัดการออเดอร์"
        title="จัดการออเดอร์"
        description="ติดตามออเดอร์เข้าใหม่ อัปเดตสถานะจัดส่ง และดูรายละเอียดสำหรับเตรียมสินค้า"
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
        <StatCard label="ออเดอร์ทั้งหมด" value={formatNumber(counts.all)} hint={`${counts.delivered} ส่งสำเร็จ`} icon={ClipboardList} tone="emerald" />
        <StatCard label="รอจัดส่ง" value={formatNumber(counts.received)} hint="ต้องเตรียมของและเรียกไรเดอร์" icon={Store} tone="gold" />
        <StatCard label="กำลังส่ง" value={formatNumber(counts.delivering)} hint="อยู่ระหว่างทางถึงลูกค้า" icon={Bike} tone="sky" />
        <StatCard label="ยอดรวมในระบบ" value={formatBaht(revenue)} hint="ไม่รวมออเดอร์ที่ยกเลิก" icon={CheckCircle2} tone="violet" />
      </div>

      <AdminCard className="p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <SearchBox value={search} onChange={setSearch} placeholder="ค้นหารหัสออเดอร์ / สินค้า / โซนส่ง..." />
          <span className="text-[11px] text-muted">แสดง {filtered.length} จาก {orders.length} รายการ</span>
        </div>
        <Tabs<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { id: "all", label: "ทั้งหมด", count: counts.all },
            { id: "received", label: "รอจัดส่ง", count: counts.received },
            { id: "delivering", label: "กำลังส่ง", count: counts.delivering },
            { id: "delivered", label: "ส่งถึงแล้ว", count: counts.delivered },
            { id: "cancelled", label: "ยกเลิก", count: counts.cancelled },
          ]}
        />

        <div className="mt-3">
          {loading && orders.length === 0 ? (
            <Spinner />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="ไม่พบออเดอร์"
              hint={search ? "ลองล้างคำค้นหาหรือเปลี่ยนตัวกรองสถานะ" : "ออเดอร์ใหม่จะปรากฏที่นี่ทันที"}
              icon={Search}
            />
          ) : (
            <ul className="grid grid-cols-1 min-w-0 gap-2.5 xl:grid-cols-2">
              {filtered.map((o) => {
                const meta = STATUS_META[o.status];
                const isBusy = busy === o.orderCode;
                return (
                  <li key={o.orderCode} className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                    <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${meta.bar}`} />
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/5 font-mono text-[11px] font-black text-ink">
                          {o.orderCode.replace(/^SPK-/, "")}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-extrabold text-ink">{o.area || "เดลิเวอรี่หน้าร้าน"}</p>
                          <p className="font-mono text-[10px] text-muted">#{o.orderCode} · {formatDateTime(o.createdAt)}</p>
                        </div>
                      </div>
                      <Pill tone={meta.tone}>{meta.label}</Pill>
                    </div>

                    <ul className="mt-2.5 grid grid-cols-1 min-w-0 gap-1 border-t border-white/5 pt-2 text-xs">
                      {o.items.map((it, idx) => (
                        <li key={`${it.id}-${idx}`} className="flex justify-between gap-2">
                          <span className="min-w-0 truncate text-ink">
                            {it.name} <span className="text-muted">×{it.qty}</span>
                          </span>
                          <span className="shrink-0 font-mono text-[11px] text-muted">{formatBaht(it.price * it.qty)}</span>
                        </li>
                      ))}
                    </ul>

                    {o.note && (
                      <p className="mt-2 rounded-lg bg-white/5 px-2.5 py-1 text-[11px] text-muted">หมายเหตุ: {o.note}</p>
                    )}

                    <div className="mt-2.5 flex items-end justify-between gap-2 border-t border-white/5 pt-2">
                      <div>
                        <p className="text-[10px] text-muted">
                          {o.items.reduce((s, i) => s + i.qty, 0)} ชิ้น {o.staffLabel ? `· โดย ${o.staffLabel}` : ""}
                        </p>
                        <p className="font-mono text-base font-black text-em-hi">{formatBaht(o.total)}</p>
                      </div>
                      <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                        {o.status === "received" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void setStatus(o.orderCode, "delivering")}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/15 px-3 text-xs font-bold text-sky-300 transition hover:bg-sky-500/25 disabled:opacity-50"
                          >
                            {isBusy ? <Loader2 size={13} className="animate-spin" /> : <Bike size={13} />} เริ่มส่ง
                          </button>
                        )}
                        {o.status === "delivering" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void setStatus(o.orderCode, "delivered")}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 text-xs font-bold text-em-hi transition hover:bg-emerald-500/25 disabled:opacity-50"
                          >
                            {isBusy ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} ส่งถึงแล้ว
                          </button>
                        )}
                        {(o.status === "received" || o.status === "delivering") && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void setStatus(o.orderCode, "cancelled")}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/10 px-3 text-xs font-bold text-muted transition hover:border-rose-400/30 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-50"
                          >
                            <XCircle size={13} /> ยกเลิก
                          </button>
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
