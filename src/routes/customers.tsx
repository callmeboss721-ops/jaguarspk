import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, Loader2, RefreshCw, Search, Stamp, Users, Wallet } from "lucide-react";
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
  relativeTime,
} from "@/components/admin/admin-ui";
import { readStaffSession } from "@/components/staff-gate";
import { staffCustomerDetail, staffListCustomers, type CustomerDetail, type CustomerRow } from "@/lib/admin-api";

export const Route = createFileRoute("/customers")({
  head: () => ({ meta: [{ title: "ลูกค้า & ประวัติซื้อ · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: CustomersPage,
});

const ORDER_STATUS: Record<string, { label: string; tone: "gold" | "sky" | "emerald" | "rose" }> = {
  received: { label: "รอจัดส่ง", tone: "gold" },
  delivering: { label: "กำลังส่ง", tone: "sky" },
  delivered: { label: "ส่งแล้ว", tone: "emerald" },
  cancelled: { label: "ยกเลิก", tone: "rose" },
};

function CustomersPage() {
  const token = readStaffSession()?.token ?? "";
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      setCustomers(await staffListCustomers({ data: { token } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดรายชื่อลูกค้าไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.memberCode.toLowerCase().includes(q) ||
        (c.name ?? "").toLowerCase().includes(q) ||
        (c.email ?? "").toLowerCase().includes(q),
    );
  }, [customers, search]);

  const stats = useMemo(() => {
    const spend = customers.reduce((s, c) => s + c.spend, 0);
    const repeat = customers.filter((c) => c.orderCount > 1).length;
    const recent = customers.filter((c) => c.lastOrderAt && Date.now() - Date.parse(c.lastOrderAt) < 30 * 86_400_000).length;
    return { spend, repeat, recent, avg: customers.length ? Math.round(spend / customers.length) : 0 };
  }, [customers]);

  const toggle = async (customer: CustomerRow) => {
    if (openId === customer.userId) {
      setOpenId(null);
      setDetail(null);
      return;
    }
    setOpenId(customer.userId);
    setDetail(null);
    setDetailLoading(true);
    setError(null);
    try {
      setDetail(await staffCustomerDetail({ data: { token, userId: customer.userId } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดประวัติลูกค้าไม่สำเร็จ");
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <AdminShell>
      <PageHeader
        kicker="Customers"
        title="ลูกค้า & ประวัติซื้อ"
        description="รายชื่อสมาชิกที่ลงทะเบียน แต้มสะสม ยอดใช้จ่าย และประวัติการสั่งซื้อ"
        actions={
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-bold text-ink transition hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> รีเฟรช
          </button>
        }
      />

      {error && <div className="mb-4"><InlineError message={error} /></div>}

      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        <StatCard label="สมาชิกทั้งหมด" value={formatNumber(customers.length)} hint={`ซื้อใน 30 วัน ${stats.recent} คน`} icon={Users} tone="emerald" />
        <StatCard label="ยอดซื้อรวม" value={formatBaht(stats.spend)} hint="ไม่รวมออเดอร์ยกเลิก" icon={Wallet} tone="sky" />
        <StatCard label="ลูกค้าซื้อซ้ำ" value={formatNumber(stats.repeat)} hint="สั่งมากกว่า 1 ครั้ง" icon={RefreshCw} tone="gold" />
        <StatCard label="ยอดเฉลี่ยต่อคน" value={formatBaht(stats.avg)} hint="ตลอดอายุสมาชิก" icon={Stamp} tone="violet" />
      </div>

      <AdminCard className="p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <SearchBox value={search} onChange={setSearch} placeholder="ค้นหาชื่อ เบอร์/อีเมล หรือรหัสสมาชิก..." />
          <span className="text-[11px] text-muted">แสดง {filtered.length} จาก {customers.length} คน</span>
        </div>

        {loading && customers.length === 0 ? (
          <Spinner />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={customers.length === 0 ? "ยังไม่มีสมาชิก" : "ไม่พบลูกค้า"}
            hint={customers.length === 0 ? "สมาชิกที่ลงทะเบียนผ่านหน้าร้านจะแสดงที่นี่" : "ลองล้างคำค้นหา"}
            icon={Search}
          />
        ) : (
          <ul className="grid gap-2">
            {filtered.map((c) => {
              const open = openId === c.userId;
              return (
                <li key={c.userId} className="rounded-xl border border-white/10 bg-white/[0.03]">
                  <button
                    type="button"
                    onClick={() => void toggle(c)}
                    aria-expanded={open}
                    className="flex w-full items-center gap-2.5 p-2.5 text-left"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-500/15 font-display text-xs font-black text-em-hi">
                      {(c.name || c.memberCode).trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-ink">{c.name || c.memberCode}</p>
                      <p className="truncate font-mono text-[10px] text-muted">
                        {c.memberCode}
                        {c.email ? ` · ${c.email}` : ""}
                      </p>
                    </div>
                    <div className="hidden shrink-0 text-right sm:block">
                      <p className="text-xs font-bold text-ink">{formatBaht(c.spend)}</p>
                      <p className="text-[10px] text-muted">{c.orderCount} ออเดอร์</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Pill tone="emerald">💧 {c.kratom}</Pill>
                      <Pill tone="violet">🌿 {c.cannabis}</Pill>
                    </div>
                    <ChevronDown size={15} className={`shrink-0 text-muted transition ${open ? "rotate-180" : ""}`} />
                  </button>

                  {open && (
                    <div className="border-t border-white/5 px-2.5 pb-2.5 pt-2">
                      <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                        <DetailStat label="ยอดซื้อรวม" value={formatBaht(c.spend)} />
                        <DetailStat label="จำนวนออเดอร์" value={formatNumber(c.orderCount)} />
                        <DetailStat label="แต้มสะสมทั้งหมด" value={`${formatNumber(c.totalStamps)} แต้ม`} />
                        <DetailStat label="ใช้ล่าสุด" value={relativeTime(c.lastOrderAt ?? c.lastStampAt)} />
                      </div>

                      <p className="mt-2.5 text-[10px] font-bold uppercase tracking-wider text-muted">ประวัติการสั่งซื้อ</p>
                      {detailLoading ? (
                        <div className="flex items-center gap-2 py-3 text-xs text-muted">
                          <Loader2 size={14} className="animate-spin" /> กำลังโหลดประวัติ...
                        </div>
                      ) : detail && detail.customer.userId === c.userId ? (
                        detail.orders.length === 0 ? (
                          <p className="py-2 text-xs text-muted">ยังไม่มีออเดอร์</p>
                        ) : (
                          <ul className="mt-1.5 grid gap-1.5">
                            {detail.orders.map((o) => {
                              const meta = ORDER_STATUS[o.status] ?? { label: o.status, tone: "slate" as const };
                              return (
                                <li key={`${o.orderCode}-${o.createdAt}`} className="rounded-lg border border-white/5 bg-black/20 px-2 py-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[11px] font-bold text-ink">{o.orderCode}</span>
                                    <div className="flex items-center gap-1.5">
                                      <Pill tone={meta.tone}>{meta.label}</Pill>
                                      <span className="font-mono text-[11px] font-bold text-em-hi">{formatBaht(o.total)}</span>
                                    </div>
                                  </div>
                                  <p className="mt-0.5 truncate text-[10px] text-muted">
                                    {formatDateTime(o.createdAt)} ·{" "}
                                    {o.items.map((i) => `${i.name} ×${i.qty}`).join(", ") || "ไม่มีรายการ"}
                                  </p>
                                </li>
                              );
                            })}
                          </ul>
                        )
                      ) : (
                        <p className="py-2 text-xs text-muted">—</p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </AdminCard>
    </AdminShell>
  );
}

function DetailStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white/5 px-2 py-1.5">
      <p className="text-[9px] uppercase tracking-wider text-muted">{label}</p>
      <p className="truncate text-[11px] font-bold text-ink">{value}</p>
    </div>
  );
}
