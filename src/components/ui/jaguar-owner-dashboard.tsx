/**
 * JAGUAR SPK — Owner & Staff Command Dashboard
 * Built in the Fernly dashboard design language (emerald accent mixing, hero KPI card,
 * swirl shift timer, interactive 7-day bar chart, Kanban order board, live menu editor)
 * wired directly to JAGUAR SPK's real Postgres database & server functions.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  Bike,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  LayoutDashboard,
  Loader2,
  LogOut,
  Moon,
  Package,
  Palette,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  Save,
  Search,
  Settings,
  Stamp,
  Store,
  Sun,
  UserRound,
  Users,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import {
  staffDashboard,
  staffListOrders,
  staffUpdateOrder,
  staffUpdateOrderStatus,
  type OrderStatus,
  type OrderView,
  type StaffDashboardData,
} from "@/lib/ops-api";
import { StaffMenuPanel } from "@/components/staff-panels";
import { StaffStockPanel } from "@/components/stock-panel";
import { StaffLedgerPanel } from "@/components/ledger-panel";
import { JaguarPosCounter } from "@/components/ui/jaguar-pos-counter";
import { JaguarShiftClose } from "@/components/ui/jaguar-shift-close";
import { JaguarShiftMissions } from "@/components/ui/jaguar-shift-missions";
import { StaffLayout } from "@/components/staff-layout";
import { JaguarOwnerExecutive } from "@/components/ui/jaguar-owner-executive";

export type OwnerView = "stamp" | "pos" | "dash" | "orders" | "shift" | "menu" | "stock" | "ledger" | "settings";
type Theme = "dark" | "light";

export interface JaguarOwnerDashboardProps {
  token: string;
  staffName: string;
  onStaffNameChange: (name: string) => void;
  onLogout: () => void;
  onError: (e: unknown) => void;
  setToast: (t: { msg: string; error?: boolean } | null) => void;
  onPickMember: (code: string) => void;
  stampConsole: ReactNode;
  activeView: OwnerView;
  onViewChange: (v: OwnerView) => void;
}

const ACCENTS = [
  { name: "Jaguar Emerald", hex: "#00a651" },
  { name: "Forest Deep", hex: "#146c43" },
  { name: "Midnight Teal", hex: "#0f766e" },
  { name: "Royal Gold", hex: "#a16207" },
  { name: "Obsidian Slate", hex: "#334155" },
];

const NAV_ITEMS: { id: OwnerView; label: string; short: string; hint: string; img: string }[] = [
  { id: "stamp", label: "ปั๊มแต้ม QR", short: "ปั๊มแต้ม", hint: "สแกนบัตร 10 แถม 1", img: "/brand/staff/staff-nav-stamp.webp" },
  { id: "pos", label: "ขายหน้าร้าน POS", short: "ขายของ", hint: "คิดเงิน & พิมพ์ใบเสร็จ", img: "/brand/pos/pos-counter-badge.webp" },
  { id: "orders", label: "บอร์ดออเดอร์", short: "ออเดอร์", hint: "รับส่งเดลิเวอรี่", img: "/brand/staff/staff-nav-orders.webp" },
  { id: "dash", label: "แดชบอร์ดเจ้าของ", short: "แดชบอร์ด", hint: "ยอดขาย & ลูกค้าประจำ", img: "/brand/staff/staff-nav-dash.webp" },
  { id: "shift", label: "สรุปปิดกะ", short: "ปิดกะ", hint: "นับเก๊ะ & ส่งยอด", img: "/brand/staff/staff-nav-shift.webp" },
  { id: "menu", label: "จัดการเมนู/ราคา", short: "เมนู/ราคา", hint: "แก้ราคา / ของหมด", img: "/brand/staff/staff-nav-menu.webp" },
  { id: "stock", label: "สต๊อก & รับของ", short: "สต๊อก", hint: "รับเข้า / นับ / บอท Telegram", img: "/brand/staff/staff-nav-orders.webp" },
  { id: "ledger", label: "บัญชี รายรับ-จ่าย", short: "บัญชี", hint: "สรุปสด & สแกนสลิป", img: "/brand/staff/staff-nav-dash.webp" },
  { id: "settings", label: "ตั้งค่าหน้าจอ", short: "ตั้งค่า", hint: "สีธีม & ชื่อพนักงาน", img: "/brand/staff/staff-nav-settings.webp" },
];

const KANBAN_COLS: { id: OrderStatus; label: string; dot: string }[] = [
  { id: "received", label: "รับออเดอร์", dot: "#e8a317" },
  { id: "delivering", label: "กำลังส่ง", dot: "var(--fy-600)" },
  { id: "delivered", label: "ส่งถึงแล้ว", dot: "var(--fy-hatch)" },
];

const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "รับออเดอร์",
  delivering: "กำลังส่ง",
  delivered: "ส่งถึงแล้ว",
  cancelled: "ยกเลิก",
};

const E_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

const hms = (s: number) =>
  [s / 3600, (s % 3600) / 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, "0")).join(":");

function fmtTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
  } catch {
    return iso.slice(11, 16);
  }
}

const FERNLY_STYLE = `
.fy-root{
  --fy-950:color-mix(in srgb,var(--fy-a) 46%,#000);--fy-800:color-mix(in srgb,var(--fy-a) 76%,#000);
  --fy-700:var(--fy-a);--fy-600:color-mix(in oklab,var(--fy-a) 86%,#fff);
  --fy-400:color-mix(in oklab,var(--fy-a) 60%,#fff);--fy-100:color-mix(in oklab,var(--fy-a) 13%,#fff);
  --fy-bg:#eef1ef;--fy-muted:#f5f7f6;--fy-card:#ffffff;--fy-fg:#131a15;
  --fy-fg-m:#5f6b64;--fy-border:#dde3df;--fy-hatch:#8d9a92;
  --fy-soft:var(--fy-100);--fy-deep:color-mix(in srgb,var(--fy-950) 58%,#000);
  --fy-swirl:color-mix(in srgb,var(--fy-400) 24%,transparent);
  --fy-shadow:0 1px 2px rgb(19 26 21/.05),0 10px 24px -12px rgb(19 26 21/.12);
  color:var(--fy-fg);background:var(--fy-bg);border-radius:1.35rem;
  border:1px solid var(--fy-border);box-shadow:var(--fy-shadow);
}
.fy-root.fy-dark{
  --fy-bg:#0a0f0c;--fy-muted:#111914;--fy-card:#16201a;--fy-fg:#eef3ef;
  --fy-fg-m:#96a39b;--fy-border:#233128;--fy-hatch:#55665c;
  --fy-soft:color-mix(in oklab,var(--fy-a) 22%,#16201a);
  --fy-shadow:0 1px 2px rgb(0 0 0/.35),0 16px 32px -16px rgb(0 0 0/.75);
}
.fy-card{background:var(--fy-card);border:1px solid var(--fy-border);border-radius:1.1rem;box-shadow:var(--fy-shadow)}
.fy-hero{position:relative;overflow:hidden;color:#f1f8f3;border-radius:1.1rem;
  background:linear-gradient(135deg,var(--fy-800) 0%,var(--fy-950) 100%);
  box-shadow:0 14px 30px -16px color-mix(in srgb,var(--fy-950) 75%,transparent)}
.fy-hero::after{content:"";position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(90% 80% at 100% 100%,color-mix(in srgb,var(--fy-400) 30%,transparent),transparent 60%)}
.fy-swirl{position:relative;isolation:isolate;overflow:hidden;color:#eef6f1;border-radius:1.1rem;background:var(--fy-deep)}
.fy-swirl::before{content:"";position:absolute;inset:-40%;z-index:-1;background:
  repeating-radial-gradient(circle at 78% 70%,transparent 0 14px,var(--fy-swirl) 15px 16px),
  radial-gradient(70% 60% at 85% 85%,var(--fy-700),transparent 70%),
  radial-gradient(60% 50% at 10% 0%,var(--fy-950),transparent 70%)}
.fy-hatch{background:repeating-linear-gradient(-45deg,var(--fy-hatch) 0 2.5px,transparent 2.5px 7px);
  box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--fy-hatch) 38%,transparent)}
.fy-pill-btn{display:inline-flex;align-items:center;justify-content:center;gap:0.4rem;
  min-height:2.75rem;padding:0 1rem;border-radius:999px;font-size:0.82rem;font-weight:700;
  color:#f2f8f4;background:linear-gradient(180deg,var(--fy-700),var(--fy-950));
  transition:transform 150ms ease,filter 150ms ease}
.fy-pill-btn:hover{filter:brightness(1.08)}
.fy-pill-btn:active{transform:scale(0.97)}
.fy-ghost-btn{display:inline-flex;align-items:center;justify-content:center;gap:0.4rem;
  min-height:2.75rem;padding:0 0.9rem;border-radius:999px;font-size:0.82rem;font-weight:600;
  color:var(--fy-fg);background:var(--fy-card);border:1px solid var(--fy-border)}
.fy-ghost-btn:hover{background:var(--fy-soft)}
.fy-nav-btn{position:relative;display:flex;align-items:center;gap:0.65rem;width:100%;
  min-height:2.75rem;padding:0.5rem 0.8rem;border-radius:0.85rem;font-size:0.85rem;font-weight:600;
  color:var(--fy-fg-m);transition:color 150ms ease,background 150ms ease}
.fy-nav-btn:hover{color:var(--fy-fg);background:var(--fy-soft)}
.fy-nav-btn[aria-selected="true"]{color:#fff;background:linear-gradient(135deg,var(--fy-700),var(--fy-950))}
`;

function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 1174.66]; // A5 -> D6 crisp shop bell
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.34);
    });
    window.setTimeout(() => void ctx.close(), 900);
  } catch {
    // Ignore autoplay blocks
  }
}

export function JaguarOwnerDashboard({
  token,
  staffName,
  onStaffNameChange,
  onLogout,
  onError,
  setToast,
  onPickMember,
  stampConsole,
  activeView,
  onViewChange,
}: JaguarOwnerDashboardProps) {
  const isOwner = token.startsWith("owner.");
  const [theme, setTheme] = useState<Theme>("dark");
  const [accent, setAccent] = useState("#00a651");
  const [soundOn, setSoundOn] = useState(true);
  const [search, setSearch] = useState("");
  const [dash, setDash] = useState<StaffDashboardData | null>(null);
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<{ code: string; total: string; area: string; note: string } | null>(null);
  const [shiftRunning, setShiftRunning] = useState(true);
  const [shiftSec, setShiftSec] = useState(0);
  const [shiftClosedToday, setShiftClosedToday] = useState(false);
  const seenOrderIds = useRef<Set<string> | null>(null);

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const [d, o] = await Promise.all([
          staffDashboard({ data: { token } }),
          staffListOrders({ data: { token } }),
        ]);
        const incoming = o.filter((x) => x.status === "received");
        if (seenOrderIds.current) {
          const fresh = incoming.filter((x) => !seenOrderIds.current!.has(x.orderCode));
          if (fresh.length > 0) {
            if (soundOn) playOrderChime();
            setToast({ msg: `ออเดอร์ใหม่เข้า! ${fresh[0].orderCode} (฿${fresh[0].total})` });
          }
        }
        seenOrderIds.current = new Set(incoming.map((x) => x.orderCode));
        if (d) setDash(d);
        setOrders(o);
      } catch (e) {
        if (!silent) onError(e);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token, onError, soundOn, setToast],
  );

  useEffect(() => {
    void loadData(false);
    const id = window.setInterval(() => void loadData(true), 15_000);
    return () => window.clearInterval(id);
  }, [loadData]);

  const exportSalesCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["รหัสออเดอร์", "เวลา", "สถานะ", "ช่องทาง/ชำระเงิน", "รายการสินค้า", "ยอดรวม (บาท)", "พนักงาน"];
    const rows = orders.map((o) => [
      o.orderCode,
      o.createdAt,
      STATUS_LABEL[o.status],
      o.area ?? "เดลิเวอรี่",
      o.items.map((i) => `${i.name} x${i.qty}`).join(" | "),
      o.total,
      o.staffLabel ?? "",
    ]);
    const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jaguar-spk-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setToast({ msg: `ส่งออกไฟล์ CSV (${orders.length} รายการ) แล้ว` });
  };

  useEffect(() => {
    if (!shiftRunning) return;
    const id = window.setInterval(() => setShiftSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [shiftRunning]);

  const setOrderStatus = async (orderCode: string, status: OrderStatus) => {
    setBusyCode(orderCode);
    try {
      const updated = await staffUpdateOrderStatus({
        data: { token, orderCode, status, staffLabel: staffName },
      });
      setOrders((prev) => prev.map((o) => (o.orderCode === orderCode ? updated : o)));
      setToast({ msg: `${orderCode} → ${STATUS_LABEL[status]}` });
      // Refresh dashboard counts quietly
      staffDashboard({ data: { token } })
        .then(setDash)
        .catch(() => {});
    } catch (e) {
      onError(e);
    } finally {
      setBusyCode(null);
    }
  };

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status === "received" || o.status === "delivering"),
    [orders],
  );

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderCode.toLowerCase().includes(q) ||
        (o.area ?? "").toLowerCase().includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q)),
    );
  }, [orders, search]);

  const completionPct = useMemo(() => {
    const valid = orders.filter((o) => o.status !== "cancelled");
    if (valid.length === 0) return 100;
    const done = valid.filter((o) => o.status === "delivered").length;
    return Math.round((done / valid.length) * 100);
  }, [orders]);

  const maxBar = useMemo(() => {
    if (!dash?.weeklyBars?.length) return 1;
    return Math.max(1, ...dash.weeklyBars.map((b) => b.revenue || b.stamps * 50 || 1));
  }, [dash]);

  return (
    <MotionConfig reducedMotion="user">
      <style>{FERNLY_STYLE}</style>
      <div
        className={`fy-root ${theme === "dark" ? "fy-dark" : ""} overflow-hidden`}
        style={{ "--fy-a": accent } as CSSProperties}
        id="owner-dashboard"
      >
        <StaffLayout
          isOwner={isOwner}
          activeView={activeView}
          onViewChange={onViewChange}
          staffName={staffName}
          shiftTime={hms(shiftSec)}
          shiftRunning={shiftRunning}
          onToggleShift={() => setShiftRunning((r) => !r)}
          search={search}
          onSearchChange={setSearch}
          loading={loading}
          onRefresh={() => void loadData()}
          soundOn={soundOn}
          onToggleSound={() => {
            const next = !soundOn;
            setSoundOn(next);
            if (next) playOrderChime();
            setToast({ msg: next ? "เปิดเสียงแจ้งเตือนออเดอร์ใหม่" : "ปิดเสียงแจ้งเตือน" });
          }}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
          activeOrders={activeOrders}
          todayRevenue={dash?.todayRevenue}
          todayStamps={dash?.todayStamps}
          onLogout={onLogout}
          topStrip={
            <JaguarShiftMissions
              todayStamps={dash?.todayStamps ?? 0}
              todayDelivered={dash?.todayDelivered ?? 0}
              activeOrders={activeOrders.length}
              hasClosedToday={shiftClosedToday}
              onNavigate={onViewChange}
              onAllDone={() => {
                if (soundOn) playOrderChime();
                setToast({ msg: "ครบภารกิจกะนี้ 5/5 แล้ว! เยี่ยมมาก" });
              }}
            />
          }
        >
            {/* ── View Switcher ── */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: E_OUT }}
              >
                {activeView === "stamp" && <div>{stampConsole}</div>}

                {activeView === "pos" && (
                  <JaguarPosCounter
                    token={token}
                    staffName={staffName}
                    search={search}
                    onSaleRecorded={() => void loadData()}
                    onError={onError}
                    setToast={setToast}
                    onGoStamp={onPickMember}
                  />
                )}

                {activeView === "shift" && (
                  <JaguarShiftClose
                    token={token}
                    staffName={staffName}
                    onError={onError}
                    setToast={setToast}
                    onClosed={() => setShiftClosedToday(true)}
                  />
                )}

                {activeView === "dash" && (
                  <JaguarOwnerExecutive
                    isOwner={isOwner}
                    dash={dash}
                    orders={orders}
                    completionPct={completionPct}
                    maxBar={maxBar}
                    onViewChange={onViewChange}
                    onPickMember={onPickMember}
                    onExportCsv={exportSalesCsv}
                    onEditOrder={
                      isOwner
                        ? async (payload) => {
                            if (!payload.item.orderCode) return;
                            try {
                              const updated = await staffUpdateOrder({
                                data: {
                                  token,
                                  orderCode: payload.item.orderCode,
                                  total: payload.amount,
                                  area: payload.area,
                                  note: payload.note,
                                  staffLabel: staffName || undefined,
                                },
                              });
                              setOrders((prev) =>
                                prev.map((x) => (x.orderCode === updated.orderCode ? updated : x)),
                              );
                              setToast({ msg: `แก้ไขบิล ${updated.orderCode} แล้ว` });
                              void loadData(true);
                            } catch (e) {
                              onError(e);
                            }
                          }
                        : undefined
                    }
                  />
                )}

                {activeView === "orders" && (
                  <div className="grid gap-3" id="staff-orders-panel">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-white">
                          บอร์ดออเดอร์แยกสีสถานะ ({filteredOrders.length} รายการ)
                        </p>
                        <p className="text-[11px] text-[var(--fy-fg-m)]">
                          🟡 รับออเดอร์ใหม่ · 💠 กำลังจัดส่ง · 🟢 ส่งสำเร็จแล้ว
                          {!isOwner && " · (แก้ไขยอดบิลสงวนสิทธิ์เฉพาะเจ้าของร้าน)"}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="fy-ghost-btn !min-h-10 !px-3.5 !text-xs"
                        onClick={() => void loadData()}
                        disabled={loading}
                        id="staff-orders-refresh"
                      >
                        <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> รีเฟรช
                      </button>
                    </div>

                    {loading && orders.length === 0 ? (
                      <div className="flex justify-center py-10 text-[var(--fy-fg-m)]">
                        <Loader2 className="animate-spin" />
                      </div>
                    ) : (
                      <div className="grid gap-3 xl:grid-cols-3">
                        {KANBAN_COLS.map((col) => {
                          const colOrders = filteredOrders.filter((o) => o.status === col.id);
                          const colTone =
                            col.id === "received"
                              ? "border-amber-400/35 bg-[#1b1609]/90"
                              : col.id === "delivering"
                                ? "border-cyan-400/35 bg-[#0b1b22]/90"
                                : "border-emerald-400/30 bg-[#0b1c13]/90";
                          return (
                            <div
                              key={col.id}
                              className={`rounded-2xl border p-3 ${colTone}`}
                            >
                              <div className="mb-2.5 flex items-center justify-between px-1">
                                <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-white">
                                  <span className="size-2.5 rounded-full" style={{ background: col.dot }} />
                                  {col.label}
                                </span>
                                <span className="rounded-full bg-black/45 px-2.5 py-0.5 font-mono text-xs font-black text-amber-300">
                                  {colOrders.length}
                                </span>
                              </div>

                              <div className="grid gap-2.5">
                                {colOrders.length === 0 ? (
                                  <p className="rounded-xl border border-dashed border-white/10 py-6 text-center text-xs text-white/45">
                                    ไม่มีออเดอร์ในช่องนี้
                                  </p>
                                ) : (
                                  colOrders.map((o) => {
                                    const isBusy = busyCode === o.orderCode;
                                    const isEditingThis = editingOrder?.code === o.orderCode;
                                    return (
                                      <article
                                        key={o.orderCode}
                                        className="fy-card border-white/12 bg-black/45 p-3.5"
                                        id={`staff-order-${o.orderCode}`}
                                      >
                                        <div className="flex items-start justify-between gap-2">
                                          <div>
                                            <p className="font-mono text-sm font-extrabold text-amber-300">
                                              {o.orderCode}
                                            </p>
                                            <p className="flex items-center gap-1 text-[11px] text-white/65">
                                              <Clock size={11} /> {fmtTime(o.createdAt)} {o.area ? `· ${o.area}` : ""}
                                            </p>
                                          </div>
                                          <div className="flex items-center gap-1.5">
                                            <span className="price text-base font-extrabold text-emerald-300">
                                              ฿{o.total}
                                            </span>
                                            {isOwner && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setEditingOrder(
                                                    isEditingThis
                                                      ? null
                                                      : {
                                                          code: o.orderCode,
                                                          total: String(o.total),
                                                          area: o.area ?? "",
                                                          note: o.note ?? "",
                                                        },
                                                  )
                                                }
                                                className="grid size-7 place-items-center rounded-lg border border-amber-400/40 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25"
                                                aria-label={`แก้ไขบิล ${o.orderCode}`}
                                                id={`order-edit-btn-${o.orderCode}`}
                                              >
                                                <Pencil size={12} />
                                              </button>
                                            )}
                                          </div>
                                        </div>

                                        <ul className="mt-2 space-y-0.5 text-xs text-white/85">
                                          {o.items.map((it, idx) => (
                                            <li key={`${it.id}-${idx}`} className="flex justify-between gap-2">
                                              <span className="truncate">
                                                {it.name} <span className="text-white/50">×{it.qty}</span>
                                              </span>
                                              <span className="shrink-0 font-mono text-white/70">฿{it.price * it.qty}</span>
                                            </li>
                                          ))}
                                        </ul>
                                        {o.note && <p className="mt-1.5 text-[11px] text-amber-200/85">📝 {o.note}</p>}

                                        {/* Inline Order Edit Drawer (Owner Only) */}
                                        {isOwner && isEditingThis && editingOrder && (
                                          <form
                                            onSubmit={async (e) => {
                                              e.preventDefault();
                                              setBusyCode(o.orderCode);
                                              try {
                                                const updated = await staffUpdateOrder({
                                                  data: {
                                                    token,
                                                    orderCode: o.orderCode,
                                                    total: Math.max(0, Number(editingOrder.total) || 0),
                                                    area: editingOrder.area.trim() || null,
                                                    note: editingOrder.note.trim() || null,
                                                    staffLabel: staffName || undefined,
                                                  },
                                                });
                                                setOrders((prev) =>
                                                  prev.map((x) => (x.orderCode === updated.orderCode ? updated : x)),
                                                );
                                                setEditingOrder(null);
                                                setToast({ msg: `บันทึกการแก้ไขบิล ${o.orderCode} แล้ว` });
                                                void loadData(true);
                                              } catch (err) {
                                                onError(err);
                                              } finally {
                                                setBusyCode(null);
                                              }
                                            }}
                                            className="mt-2.5 grid gap-2 rounded-xl border border-amber-400/45 bg-black/75 p-2.5 text-xs"
                                          >
                                            <div className="flex items-center justify-between">
                                              <span className="font-bold text-amber-300">แก้ไขบิล {o.orderCode}</span>
                                              <button type="button" onClick={() => setEditingOrder(null)}>
                                                <X size={13} />
                                              </button>
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5">
                                              <label className="grid gap-0.5 text-[10px] text-white/65">
                                                ยอดสุทธิ (฿)
                                                <input
                                                  type="number"
                                                  min={0}
                                                  value={editingOrder.total}
                                                  onChange={(e) =>
                                                    setEditingOrder({ ...editingOrder, total: e.target.value })
                                                  }
                                                  className="min-h-8 rounded-lg border border-amber-400/40 bg-[#101c15] px-2 font-mono text-xs font-bold text-amber-200"
                                                />
                                              </label>
                                              <label className="grid gap-0.5 text-[10px] text-white/65">
                                                ช่องทาง/โซนส่ง
                                                <input
                                                  type="text"
                                                  value={editingOrder.area}
                                                  onChange={(e) =>
                                                    setEditingOrder({ ...editingOrder, area: e.target.value })
                                                  }
                                                  className="min-h-8 rounded-lg border border-white/15 bg-[#101c15] px-2 text-xs text-white"
                                                />
                                              </label>
                                            </div>
                                            <label className="grid gap-0.5 text-[10px] text-white/65">
                                              หมายเหตุ
                                              <input
                                                type="text"
                                                value={editingOrder.note}
                                                onChange={(e) =>
                                                  setEditingOrder({ ...editingOrder, note: e.target.value })
                                                }
                                                className="min-h-8 rounded-lg border border-white/15 bg-[#101c15] px-2 text-xs text-white"
                                              />
                                            </label>
                                            <button
                                              type="submit"
                                              disabled={isBusy}
                                              className="inline-flex min-h-8 items-center justify-center gap-1 rounded-lg bg-amber-400 px-3 text-xs font-black text-[#052e16]"
                                            >
                                              <Save size={12} /> บันทึกบิล
                                            </button>
                                          </form>
                                        )}

                                        {(o.status === "received" || o.status === "delivering") && (
                                          <div className="mt-3 flex items-center gap-1.5 border-t border-white/10 pt-2.5">
                                            {o.status === "received" && (
                                              <button
                                                type="button"
                                                className="fy-pill-btn flex-1 !min-h-10 !text-xs"
                                                disabled={isBusy}
                                                onClick={() => void setOrderStatus(o.orderCode, "delivering")}
                                                id={`order-ship-${o.orderCode}`}
                                              >
                                                {isBusy ? <Loader2 size={13} className="animate-spin" /> : <Bike size={14} />}
                                                ออกส่งแล้ว
                                              </button>
                                            )}
                                            {o.status === "delivering" && (
                                              <button
                                                type="button"
                                                className="fy-pill-btn flex-1 !min-h-10 !text-xs"
                                                disabled={isBusy}
                                                onClick={() => void setOrderStatus(o.orderCode, "delivered")}
                                                id={`order-done-${o.orderCode}`}
                                              >
                                                {isBusy ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={14} />}
                                                ส่งถึงแล้ว
                                              </button>
                                            )}
                                            <button
                                              type="button"
                                              className="fy-ghost-btn !min-h-10 !px-2.5"
                                              disabled={isBusy}
                                              onClick={() => void setOrderStatus(o.orderCode, "cancelled")}
                                              aria-label="ยกเลิกออเดอร์"
                                            >
                                              <XCircle size={14} />
                                            </button>
                                          </div>
                                        )}
                                      </article>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {activeView === "menu" && (
                  <StaffMenuPanel token={token} canEdit={isOwner} onError={onError} setToast={setToast} />
                )}

                {activeView === "stock" && (
                  <StaffStockPanel
                    token={token}
                    staffName={staffName}
                    search={search}
                    canEdit={isOwner}
                    onError={onError}
                    setToast={setToast}
                  />
                )}

                {activeView === "ledger" && (
                  <StaffLedgerPanel
                    token={token}
                    staffName={staffName}
                    canEdit={isOwner}
                    onError={onError}
                    setToast={setToast}
                  />
                )}

                {activeView === "settings" && (
                  <div className="grid gap-4 sm:grid-cols-2" id="staff-settings-panel">
                    <section className="fy-card p-4">
                      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]">
                        <Palette size={14} /> สีธีมแดชบอร์ด
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {ACCENTS.map((a) => (
                          <button
                            key={a.hex}
                            type="button"
                            onClick={() => setAccent(a.hex)}
                            className={`flex min-h-11 items-center gap-2 rounded-full border px-3 text-xs font-bold ${
                              accent === a.hex ? "border-[var(--fy-700)] bg-[var(--fy-soft)]" : "border-[var(--fy-border)]"
                            }`}
                          >
                            <span className="size-4 rounded-full" style={{ background: a.hex }} />
                            {a.name}
                          </button>
                        ))}
                      </div>
                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => setTheme("dark")}
                          className={theme === "dark" ? "fy-pill-btn flex-1" : "fy-ghost-btn flex-1"}
                        >
                          <Moon size={14} /> โหมดมืด
                        </button>
                        <button
                          type="button"
                          onClick={() => setTheme("light")}
                          className={theme === "light" ? "fy-pill-btn flex-1" : "fy-ghost-btn flex-1"}
                        >
                          <Sun size={14} /> โหมดสว่าง
                        </button>
                      </div>
                    </section>

                    <section className="fy-card p-4">
                      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]">
                        <UserRound size={14} /> ข้อมูลพนักงานกะนี้
                      </p>
                      <label className="mt-3 grid gap-1.5 text-xs text-[var(--fy-fg-m)]">
                        ชื่อพนักงาน (บันทึกในประวัติปั๊มแต้มและออเดอร์)
                        <input
                          type="text"
                          value={staffName}
                          maxLength={40}
                          onChange={(e) => onStaffNameChange(e.target.value)}
                          placeholder="เช่น บอส, แบงค์..."
                          className="min-h-11 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)]"
                        />
                      </label>
                    </section>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
        </StaffLayout>
      </div>
    </MotionConfig>
  );
}
