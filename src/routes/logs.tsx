import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Bot,
  ClipboardList,
  RefreshCw,
  ScrollText,
  Search,
  Stamp,
  Store,
  TriangleAlert,
  Wallet,
  Warehouse,
  type LucideIcon,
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
  Tabs,
  formatDateTime,
  formatNumber,
  relativeTime,
} from "@/components/admin/admin-ui";
import { readStaffSession } from "@/components/staff-gate";
import { staffSystemLogs, type LogEntry, type LogLevel, type LogType } from "@/lib/admin-api";
import { playSfx, unlockSfx } from "@/lib/sfx";

export const Route = createFileRoute("/logs")({
  head: () => ({ meta: [{ title: "บันทึกระบบ · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: LogsPage,
});

type TypeFilter = "all" | LogType;
type LevelFilter = "all" | LogLevel;

const TYPE_META: Record<LogType, { label: string; icon: LucideIcon; cls: string }> = {
  order: { label: "ออเดอร์", icon: ClipboardList, cls: "bg-amber-400/15 text-gold" },
  stock: { label: "สต๊อก", icon: Warehouse, cls: "bg-sky-500/15 text-sky-300" },
  stamp: { label: "แต้ม", icon: Stamp, cls: "bg-violet-500/15 text-violet-300" },
  ledger: { label: "บัญชี", icon: Wallet, cls: "bg-emerald-500/15 text-em-hi" },
  shift: { label: "ปิดกะ", icon: Store, cls: "bg-rose-500/15 text-rose-300" },
  bot: { label: "บอท", icon: Bot, cls: "bg-cyan-500/15 text-cyan-300" },
};

function LogsPage() {
  const token = readStaffSession()?.token ?? "";
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [type, setType] = useState<TypeFilter>("all");
  const [level, setLevel] = useState<LevelFilter>("all");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      setEntries(await staffSystemLogs({ data: { token } }));
    } catch (e) {
      playSfx("error");
      setError(e instanceof Error ? e.message : "โหลดบันทึกระบบไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<TypeFilter, number> = { all: entries.length, order: 0, stock: 0, stamp: 0, ledger: 0, shift: 0, bot: 0 };
    for (const e of entries) c[e.type] += 1;
    return c;
  }, [entries]);

  const issues = useMemo(() => entries.filter((e) => e.level !== "info").length, [entries]);
  const errors = useMemo(() => entries.filter((e) => e.level === "error").length, [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (type !== "all" && e.type !== type) return false;
      if (level !== "all" && e.level !== level) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.detail.toLowerCase().includes(q) ||
        (e.actor ?? "").toLowerCase().includes(q)
      );
    });
  }, [entries, type, level, search]);

  return (
    <AdminShell>
      <PageHeader
        kicker="บันทึกระบบ"
        title="บันทึกระบบ"
        description="กิจกรรมล่าสุดจากออเดอร์ สต๊อก แต้ม บัญชี ปิดกะ และการทำงานของบอท"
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
        <StatCard label="กิจกรรมที่บันทึก" value={formatNumber(entries.length)} hint="120 รายการล่าสุด" icon={ScrollText} tone="emerald" />
        <StatCard label="ต้องตรวจสอบ" value={formatNumber(issues)} hint="รายการระดับเตือน/ผิดพลาด" icon={TriangleAlert} tone="gold" />
        <StatCard label="ข้อผิดพลาด" value={formatNumber(errors)} hint="เช่น เงินสดในกะขาด" icon={TriangleAlert} tone="rose" />
        <StatCard label="กิจกรรมล่าสุด" value={relativeTime(entries[0]?.at)} hint={entries[0] ? formatDateTime(entries[0].at) : "ยังไม่มีข้อมูล"} icon={Bot} tone="sky" />
      </div>

      <AdminCard className="p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <SearchBox value={search} onChange={setSearch} placeholder="ค้นหากิจกรรม รหัสออเดอร์ หรือพนักงาน..." />
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: "all", label: "ทั้งหมด" },
                { id: "warn", label: "เตือน" },
                { id: "error", label: "ผิดพลาด" },
              ] as { id: LevelFilter; label: string }[]
            ).map((l) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={level === l.id}
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setLevel(l.id);
                }}
                className={`min-h-[44px] rounded-full border px-3.5 text-xs font-bold transition ${
                  level === l.id
                    ? "border-amber-400/40 bg-amber-400/15 text-gold"
                    : "border-white/10 bg-white/5 text-muted hover:text-ink"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <Tabs<TypeFilter>
          value={type}
          onChange={setType}
          options={[
            { id: "all", label: "ทั้งหมด", count: counts.all },
            { id: "order", label: TYPE_META.order.label, count: counts.order },
            { id: "stock", label: TYPE_META.stock.label, count: counts.stock },
            { id: "stamp", label: TYPE_META.stamp.label, count: counts.stamp },
            { id: "ledger", label: TYPE_META.ledger.label, count: counts.ledger },
            { id: "shift", label: TYPE_META.shift.label, count: counts.shift },
            { id: "bot", label: TYPE_META.bot.label, count: counts.bot },
          ]}
        />

        <div className="mt-3">
          {loading && entries.length === 0 ? (
            <Spinner />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="ไม่พบบันทึก"
              hint={search || type !== "all" || level !== "all" ? "ลองล้างตัวกรองหรือคำค้นหา" : "กิจกรรมของร้านจะแสดงที่นี่"}
              icon={Search}
            />
          ) : (
            <ul className="grid gap-1.5">
              {filtered.map((e) => {
                const meta = TYPE_META[e.type];
                const Icon = meta.icon;
                const border =
                  e.level === "error"
                    ? "border-l-rose-400"
                    : e.level === "warn"
                      ? "border-l-amber-400"
                      : "border-l-white/10";
                return (
                  <li key={e.id} className={`flex items-start gap-2.5 rounded-xl border border-white/5 border-l-2 ${border} bg-white/[0.03] px-2.5 py-2`}>
                    <span className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg ${meta.cls}`}>
                      <Icon size={13} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="min-w-0 truncate text-xs font-bold text-ink">{e.title}</p>
                        <Pill tone={e.level === "error" ? "rose" : e.level === "warn" ? "gold" : "slate"}>
                          {e.level === "error" ? "ผิดพลาด" : e.level === "warn" ? "เตือน" : meta.label}
                        </Pill>
                      </div>
                      <p className="truncate text-[11px] text-muted">{e.detail}</p>
                      <p className="mt-0.5 text-[10px] text-muted">
                        {formatDateTime(e.at)}
                        {e.actor ? ` · โดย ${e.actor}` : ""}
                      </p>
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
