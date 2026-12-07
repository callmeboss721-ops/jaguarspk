import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BarChart3, Download, RefreshCw, ShoppingBag, Stamp, Wallet } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import {
  AdminCard,
  BarChart,
  EmptyState,
  HorizontalBars,
  InlineError,
  PageHeader,
  Pill,
  Spinner,
  StatCard,
  Tabs,
  formatBaht,
  formatNumber,
} from "@/components/admin/admin-ui";
import { readStaffSession } from "@/components/staff-gate";
import { staffSalesReport, type SalesReport } from "@/lib/admin-api";
import { playSfx, unlockSfx } from "@/lib/sfx";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [{ title: "วิเคราะห์ยอดขาย · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: ReportsPage,
});

type Metric = "revenue" | "orders";

const STATUS_LABEL: Record<string, string> = {
  received: "รอจัดส่ง",
  delivering: "กำลังส่ง",
  delivered: "ส่งถึงแล้ว",
  cancelled: "ยกเลิก",
};

function ReportsPage() {
  const token = readStaffSession()?.token ?? "";
  const [report, setReport] = useState<SalesReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [metric, setMetric] = useState<Metric>("revenue");

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      setReport(await staffSalesReport({ data: { token } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดรายงานไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const bars = useMemo(
    () =>
      (report?.days ?? []).map((d) => ({
        label: d.label,
        value: metric === "revenue" ? d.revenue : d.orders,
        hint: `${d.label} · ${d.orders} ออเดอร์ · ${formatBaht(d.revenue)}`,
      })),
    [report, metric],
  );

  const statusTotal = useMemo(() => {
    const s = report?.statusCounts;
    return s ? s.received + s.delivering + s.delivered + s.cancelled : 0;
  }, [report]);

  const channelTotal = useMemo(() => {
    const c = report?.channels;
    return c ? c.cash + c.qr + c.delivery : 0;
  }, [report]);

  const exportCsv = () => {
    if (!report) return;
    unlockSfx();
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["วันที่", "รายได้ (บาท)", "ออเดอร์", "แต้มที่ปั๊ม"],
      ...report.days.map((d) => [d.date, d.revenue, d.orders, d.stamps]),
      [],
      ["สินค้า", "จำนวนที่ขาย", "รายได้ (บาท)"],
      ...report.topProducts.map((p) => [p.name, p.qty, p.revenue]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jaguar-spk-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    playSfx("save");
  };

  return (
    <AdminShell>
      <PageHeader
        kicker="วิเคราะห์ยอดขาย"
        title="วิเคราะห์ยอดขาย"
        description="รายได้รายวัน สินค้าขายดี และแนวโน้มออเดอร์ย้อนหลัง 14–30 วัน"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportCsv}
              disabled={!report}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 text-xs font-bold text-ink transition hover:bg-white/10 disabled:opacity-50"
            >
              <Download size={14} /> ส่งออก CSV
            </button>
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
          </div>
        }
      />

      {error && <div className="mb-4"><InlineError message={error} /></div>}

      {loading && !report ? (
        <Spinner />
      ) : !report ? (
        <AdminCard><EmptyState title="ยังไม่มีข้อมูลรายงาน" hint="เริ่มมีออเดอร์แล้วรายงานจะแสดงที่นี่" icon={BarChart3} /></AdminCard>
      ) : (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
            <StatCard label="รายได้ 30 วัน" value={formatBaht(report.totals.revenue)} hint={`${formatNumber(report.totals.orders)} ออเดอร์`} icon={Wallet} tone="emerald" />
            <StatCard label="ยอดเฉลี่ยต่อบิล" value={formatBaht(report.totals.avgOrder)} hint="ไม่รวมออเดอร์ยกเลิก" icon={ShoppingBag} tone="sky" />
            <StatCard label="แต้มที่ปั๊ม" value={formatNumber(report.totals.stamps)} hint={`แลกรางวัล ${formatNumber(report.totals.redeems)} ครั้ง`} icon={Stamp} tone="violet" />
            <StatCard label="สินค้าขายดี" value={report.topProducts[0]?.name ?? "—"} hint={report.topProducts[0] ? `${formatNumber(report.topProducts[0].qty)} ชิ้น` : "ยังไม่มีข้อมูล"} icon={BarChart3} tone="gold" />
          </div>

          <AdminCard className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-ink">แนวโน้ม 14 วัน</h2>
                <p className="text-[11px] text-muted">รายได้และจำนวนออเดอร์รายวัน (เวลาไทย)</p>
              </div>
              <Tabs<Metric>
                value={metric}
                onChange={setMetric}
                options={[
                  { id: "revenue", label: "รายได้" },
                  { id: "orders", label: "ออเดอร์" },
                ]}
              />
            </div>
            <BarChart
              data={bars}
              accent={metric === "revenue" ? "emerald" : "sky"}
              formatValue={(n) => (metric === "revenue" ? formatBaht(n) : `${formatNumber(n)} ออเดอร์`)}
              height={168}
            />
            <div className="mt-3 flex flex-wrap gap-3 border-t border-white/5 pt-2.5 text-[11px] text-muted">
              <span>รวม 14 วัน: <b className="text-ink">{formatBaht(report.days.reduce((s, d) => s + d.revenue, 0))}</b></span>
              <span>ออเดอร์: <b className="text-ink">{formatNumber(report.days.reduce((s, d) => s + d.orders, 0))}</b></span>
              <span>แต้ม: <b className="text-ink">{formatNumber(report.days.reduce((s, d) => s + d.stamps, 0))}</b></span>
            </div>
          </AdminCard>

          <div className="grid gap-4 xl:grid-cols-2">
            <AdminCard className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-base font-extrabold text-ink">สินค้าขายดี</h2>
                <Pill tone="emerald">30 วัน</Pill>
              </div>
              {report.topProducts.length === 0 ? (
                <EmptyState title="ยังไม่มีข้อมูลสินค้า" hint="จะคำนวณจากรายการในออเดอร์" icon={ShoppingBag} />
              ) : (
                <HorizontalBars
                  data={report.topProducts.map((p) => ({
                    label: p.name,
                    value: p.qty,
                    sub: formatBaht(p.revenue),
                  }))}
                  formatValue={(n) => `${formatNumber(n)} ชิ้น`}
                />
              )}
            </AdminCard>

            <AdminCard className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-base font-extrabold text-ink">สถานะออเดอร์</h2>
                <Pill tone="sky">30 วัน</Pill>
              </div>
              <ul className="grid gap-2">
                {(["delivered", "delivering", "received", "cancelled"] as const).map((key) => {
                  const n = report.statusCounts[key];
                  const pct = statusTotal > 0 ? Math.round((n / statusTotal) * 100) : 0;
                  const color =
                    key === "delivered"
                      ? "from-emerald-600 to-emerald-400"
                      : key === "delivering"
                        ? "from-sky-500 to-cyan-400"
                        : key === "received"
                          ? "from-amber-500 to-orange-400"
                          : "from-rose-600 to-rose-400";
                  return (
                    <li key={key} className="grid gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-ink">{STATUS_LABEL[key]}</span>
                        <span className="font-mono text-[11px] text-muted">{formatNumber(n)} · {pct}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/5">
                        <div className={`h-full rounded-full bg-gradient-to-r ${color}`} style={{ width: `${Math.max(n > 0 ? 3 : 0, pct)}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </AdminCard>
          </div>

          <AdminCard className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-ink">ช่องทางชำระเงิน</h2>
              <span className="text-[10px] uppercase tracking-wider text-muted">30 วัน</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { label: "เงินสดหน้าร้าน", value: report.channels.cash, cls: "from-emerald-600 to-emerald-400" },
                { label: "โอน / QR", value: report.channels.qr, cls: "from-sky-500 to-cyan-400" },
                { label: "เดลิเวอรี่", value: report.channels.delivery, cls: "from-amber-500 to-yellow-400" },
              ].map((c) => {
                const pct = channelTotal > 0 ? Math.round((c.value / channelTotal) * 100) : 0;
                return (
                  <div key={c.label} className="rounded-xl border border-white/5 bg-white/[0.03] p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-muted">{c.label}</p>
                    <p className="font-mono text-base font-black text-ink">{formatBaht(c.value)}</p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/5">
                      <div className={`h-full rounded-full bg-gradient-to-r ${c.cls}`} style={{ width: `${Math.max(c.value > 0 ? 3 : 0, pct)}%` }} />
                    </div>
                    <p className="mt-1 text-[10px] text-muted">{pct}% ของยอดรวม</p>
                  </div>
                );
              })}
            </div>
          </AdminCard>
        </div>
      )}
    </AdminShell>
  );
}
