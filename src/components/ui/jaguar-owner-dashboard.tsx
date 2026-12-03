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
  Play,
  RefreshCw,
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
  XCircle,
  type LucideIcon,
} from "lucide-react";
import {
  staffDashboard,
  staffListOrders,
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
  const OWNER_ONLY: OwnerView[] = ["dash", "menu", "stock", "ledger"];
  const visibleNav = isOwner ? NAV_ITEMS : NAV_ITEMS.filter((i) => !OWNER_ONLY.includes(i.id));
  const [theme, setTheme] = useState<Theme>("dark");
  const [accent, setAccent] = useState("#00a651");
  const [soundOn, setSoundOn] = useState(true);
  const [search, setSearch] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [dash, setDash] = useState<StaffDashboardData | null>(null);
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [hoverBar, setHoverBar] = useState<number | null>(null);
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
        setDash(d);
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
        <div className="grid lg:grid-cols-[232px_minmax(0,1fr)]">
          {/* ── Desktop Sidebar ── */}
          <aside className="hidden flex-col border-r border-[var(--fy-border)] bg-[var(--fy-muted)] p-4 lg:flex">
            <div className="flex items-center gap-2.5 px-2 pb-4">
              <img src="/brand/logo-hd-2026/logo-nav.webp" alt="JAGUAR SPK" className="h-9 w-auto object-contain" />
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide ${
                  isOwner
                    ? "bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40"
                    : "bg-[var(--fy-soft)] text-[var(--fy-fg)]"
                }`}
              >
                {isOwner ? "OWNER · เจ้าของ" : "STAFF · พนักงาน"}
              </span>
            </div>

            <p className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--fy-fg-m)]">เมนูจัดการ</p>
            <nav className="grid gap-1.5" role="tablist" aria-label="เมนูพนักงาน">
              {visibleNav.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={activeView === item.id}
                  className="fy-nav-btn !py-2"
                  onClick={() => onViewChange(item.id)}
                >
                  <img
                    src={item.img}
                    alt=""
                    className="size-7 shrink-0 object-contain drop-shadow-[0_3px_4px_rgb(0_0_0/0.45)]"
                  />
                  <span className="min-w-0 flex-1 text-left leading-tight">
                    <span className="block truncate text-[13px] font-bold">{item.label}</span>
                    <span className={`block truncate text-[10px] ${activeView === item.id ? "text-white/75" : "text-[var(--fy-fg-m)]"}`}>
                      {item.hint}
                    </span>
                  </span>
                  {item.id === "orders" && activeOrders.length > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-400">
                      {activeOrders.length}
                    </span>
                  )}
                </button>
              ))}
            </nav>

            <div className="fy-swirl mt-auto p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider opacity-80">Shift Live</p>
              <p className="mt-1 font-mono text-2xl font-extrabold tracking-tight">{hms(shiftSec)}</p>
              <p className="mt-0.5 truncate text-xs opacity-75">{staffName || "พนักงานกะดึก"}</p>
              <div className="mt-3 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setShiftRunning((r) => !r)}
                  className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-full bg-white/15 px-2.5 text-xs font-bold text-white hover:bg-white/25"
                >
                  {shiftRunning ? <Pause size={13} /> : <Play size={13} />}
                  {shiftRunning ? "พักกะ" : "ต่อกะ"}
                </button>
                <button
                  type="button"
                  onClick={() => onViewChange("shift")}
                  className="inline-flex min-h-9 items-center justify-center rounded-full bg-white px-3 text-xs font-extrabold text-[#0b2616] hover:bg-white/90"
                >
                  ปิดกะ
                </button>
              </div>
            </div>
          </aside>

          {/* ── Main Content Column ── */}
          <div className="min-w-0 p-3.5 sm:p-5">
            {/* Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--fy-border)] pb-3.5">
              <div className="relative min-w-0 flex-1 sm:max-w-xs">
                <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหารหัสออเดอร์ / สินค้า..."
                  className="min-h-11 w-full rounded-full border border-[var(--fy-border)] bg-[var(--fy-card)] pl-9 pr-3.5 text-sm text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:outline-none focus:ring-2 focus:ring-[var(--fy-700)]"
                  id="owner-search"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className="fy-ghost-btn !px-3"
                  onClick={() => void loadData()}
                  disabled={loading}
                  aria-label="รีเฟรชข้อมูล"
                  id="owner-refresh"
                >
                  <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
                </button>

                <button
                  type="button"
                  className="fy-ghost-btn !px-3"
                  onClick={() => {
                    const next = !soundOn;
                    setSoundOn(next);
                    if (next) playOrderChime();
                    setToast({ msg: next ? "เปิดเสียงแจ้งเตือนออเดอร์ใหม่" : "ปิดเสียงแจ้งเตือน" });
                  }}
                  aria-label={soundOn ? "ปิดเสียงแจ้งเตือน" : "เปิดเสียงแจ้งเตือน"}
                  id="owner-sound-toggle"
                >
                  {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
                </button>

                <button
                  type="button"
                  className="fy-ghost-btn !px-3"
                  onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
                  aria-label="สลับโหมดสี"
                  id="owner-theme-toggle"
                >
                  {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
                </button>

                <div className="relative">
                  <button
                    type="button"
                    className="fy-ghost-btn relative !px-3"
                    onClick={() => setNotifOpen((o) => !o)}
                    aria-label="แจ้งเตือนออเดอร์"
                    id="owner-notif"
                  >
                    <Bell size={15} />
                    {activeOrders.length > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-amber-500 text-[10px] font-extrabold text-black">
                        {activeOrders.length}
                      </span>
                    )}
                  </button>
                  {notifOpen && (
                    <div className="fy-card absolute right-0 top-12 z-40 w-64 p-3 text-left">
                      <p className="text-xs font-bold text-[var(--fy-fg-m)]">ออเดอร์ที่รอจัดการ ({activeOrders.length})</p>
                      {activeOrders.length === 0 ? (
                        <p className="mt-2 text-xs text-[var(--fy-fg-m)]">ไม่มีออเดอร์ค้างอยู่</p>
                      ) : (
                        <ul className="mt-2 grid gap-1.5">
                          {activeOrders.slice(0, 5).map((o) => (
                            <li key={o.orderCode}>
                              <button
                                type="button"
                                className="flex w-full items-center justify-between rounded-lg bg-[var(--fy-muted)] px-2.5 py-2 text-xs hover:bg-[var(--fy-soft)]"
                                onClick={() => {
                                  setNotifOpen(false);
                                  onViewChange("orders");
                                }}
                              >
                                <span className="font-mono font-bold">{o.orderCode}</span>
                                <span>฿{o.total} · {STATUS_LABEL[o.status]}</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>

                <button type="button" className="fy-ghost-btn !px-3 text-xs" onClick={onLogout} id="staff-logout">
                  <LogOut size={15} /> <span className="hidden sm:inline">ล็อกเครื่อง</span>
                </button>
              </div>
            </div>

            {/* Mobile / Tablet Visual 3D PNG Nav Grid (unique #staff-tab-* IDs) */}
            <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-1.5 sm:grid-cols-7 lg:hidden" role="tablist">
              {visibleNav.map((item) => {
                const on = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => onViewChange(item.id)}
                    id={`staff-tab-${item.id}`}
                    className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-bold transition ${
                      on ? "bg-gradient-to-b from-[var(--fy-700)] to-[var(--fy-950)] text-white shadow" : "text-[var(--fy-fg-m)]"
                    }`}
                  >
                    <img
                      src={item.img}
                      alt=""
                      className="size-7 object-contain drop-shadow-[0_2px_3px_rgb(0_0_0/0.45)]"
                    />
                    <span className="truncate">{item.short}</span>
                    {item.id === "orders" && activeOrders.length > 0 && (
                      <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-amber-500 text-[9px] font-extrabold text-black">
                        {activeOrders.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Anti-Forget & Gamified Shift Missions Strip */}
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

            {/* ── View Switcher ── */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: E_OUT }}
                className="mt-4"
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
                  <div className="grid gap-4" id="staff-dash-panel">
                    {/* 4 KPI Stat Cards (Fernly style: hero emerald + 3 crisp cards) */}
                    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                      <div className="fy-hero p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold opacity-85">ยอดออเดอร์วันนี้</span>
                          <span className="grid size-7 place-items-center rounded-full bg-white/15">
                            <ArrowUpRight size={14} />
                          </span>
                        </div>
                        <p className="price mt-2 text-3xl font-extrabold" id="dash-revenue-today">
                          ฿{dash?.todayRevenue ?? 0}
                        </p>
                        <p className="mt-1 text-[11px] opacity-80">ส่งแล้ว {dash?.todayDelivered ?? 0} ออเดอร์วันนี้</p>
                      </div>

                      <div className="fy-card p-4">
                        <div className="flex items-center justify-between text-[var(--fy-fg-m)]">
                          <span className="text-xs font-semibold">แต้มที่ปั๊มวันนี้</span>
                          <Stamp size={15} />
                        </div>
                        <p className="mt-2 font-display text-3xl font-extrabold text-[var(--fy-600)]" id="dash-stamps-today">
                          +{dash?.todayStamps ?? 0}
                        </p>
                        <p className="mt-1 text-[11px] text-[var(--fy-fg-m)]">แลกฟรีวันนี้ {dash?.todayRedeems ?? 0} ครั้ง</p>
                      </div>

                      <div className="fy-card p-4">
                        <div className="flex items-center justify-between text-[var(--fy-fg-m)]">
                          <span className="text-xs font-semibold">ออเดอร์กำลังส่ง</span>
                          <Bike size={15} />
                        </div>
                        <p className="mt-2 font-display text-3xl font-extrabold">{dash?.activeOrders ?? 0}</p>
                        <button
                          type="button"
                          onClick={() => onViewChange("orders")}
                          className="mt-1 text-[11px] font-semibold text-[var(--fy-600)] hover:underline"
                        >
                          เปิดบอร์ดออเดอร์ →
                        </button>
                      </div>

                      <div className="fy-card p-4">
                        <div className="flex items-center justify-between text-[var(--fy-fg-m)]">
                          <span className="text-xs font-semibold">สมาชิกทั้งหมด</span>
                          <Users size={15} />
                        </div>
                        <p className="mt-2 font-display text-3xl font-extrabold">{dash?.totalMembers ?? 0}</p>
                        <p className="mt-1 text-[11px] text-[var(--fy-fg-m)]">ระบบสะสม 10 แถม 1</p>
                      </div>
                    </div>

                    {/* Middle Bento Row: 7-Day Analytics Bar Chart + Delivery Donut + Quick Shift */}
                    <div className="grid gap-3 xl:grid-cols-12">
                      <section className="fy-card p-4 xl:col-span-7">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]">
                              <BarChart3 size={14} /> สรุป 7 วันล่าสุด (เวลาไทย)
                            </p>
                            <p className="mt-0.5 text-xs text-[var(--fy-fg-m)]">
                              {hoverBar !== null && dash?.weeklyBars[hoverBar]
                                ? `${dash.weeklyBars[hoverBar].full}: ยอด ฿${dash.weeklyBars[hoverBar].revenue} · ${dash.weeklyBars[hoverBar].orders} ออเดอร์ · +${dash.weeklyBars[hoverBar].stamps} แต้ม`
                                : "แตะหรือชี้ที่แท่งเพื่อดูรายละเอียดแต่ละวัน"}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={exportSalesCsv}
                            className="fy-ghost-btn shrink-0 !min-h-9 !px-3 !text-xs"
                            id="dash-export-csv"
                          >
                            <Download size={13} /> Export CSV
                          </button>
                        </div>

                        <div className="mt-4 grid h-40 grid-cols-7 items-end gap-2 pt-2">
                          {(dash?.weeklyBars ?? []).map((bar, idx) => {
                            const score = bar.revenue || bar.stamps * 50;
                            const pct = score > 0 ? Math.max(18, Math.round((score / maxBar) * 100)) : 14;
                            const isToday = idx === 6;
                            return (
                              <button
                                key={`${bar.day}-${idx}`}
                                type="button"
                                onMouseEnter={() => setHoverBar(idx)}
                                onMouseLeave={() => setHoverBar(null)}
                                onClick={() => setHoverBar(idx)}
                                className="flex h-full flex-col items-center justify-end gap-1.5 focus:outline-none"
                              >
                                <motion.div
                                  initial={{ height: "10%" }}
                                  animate={{ height: `${pct}%` }}
                                  transition={{ duration: 0.45, delay: idx * 0.04, ease: E_OUT }}
                                  className={`w-full max-w-[34px] rounded-full ${
                                    isToday
                                      ? "bg-gradient-to-t from-[var(--fy-950)] to-[var(--fy-600)]"
                                      : score > 0
                                        ? "bg-[var(--fy-700)]/80"
                                        : "fy-hatch"
                                  }`}
                                />
                                <span className={`text-[11px] font-bold ${isToday ? "text-[var(--fy-600)]" : "text-[var(--fy-fg-m)]"}`}>
                                  {bar.day}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </section>

                      {/* Delivery Progress Donut + Shift Card */}
                      <section className="fy-card flex flex-col justify-between p-4 xl:col-span-5">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]">อัตราการส่งสำเร็จ</p>
                          <span className="rounded-full bg-[var(--fy-soft)] px-2.5 py-0.5 text-xs font-bold">
                            {orders.filter((o) => o.status === "delivered").length}/{orders.filter((o) => o.status !== "cancelled").length}
                          </span>
                        </div>
                        <div className="my-3 flex items-center gap-4">
                          <svg viewBox="0 0 100 100" className="size-24 shrink-0 -rotate-90">
                            <circle cx="50" cy="50" r="40" fill="none" stroke="var(--fy-border)" strokeWidth="10" />
                            <circle
                              cx="50"
                              cy="50"
                              r="40"
                              fill="none"
                              stroke="var(--fy-700)"
                              strokeWidth="10"
                              strokeLinecap="round"
                              strokeDasharray={`${(completionPct / 100) * 251.2} 251.2`}
                            />
                          </svg>
                          <div>
                            <p className="font-display text-3xl font-extrabold">{completionPct}%</p>
                            <p className="text-xs text-[var(--fy-fg-m)]">ออเดอร์ที่ส่งถึงหน้าบ้านแล้ว</p>
                            <button
                              type="button"
                              onClick={() => onViewChange("stamp")}
                              className="fy-pill-btn mt-2.5 !min-h-9 !px-3.5 !text-xs"
                            >
                              <Stamp size={13} /> ไปหน้าสแกน QR
                            </button>
                          </div>
                        </div>
                      </section>
                    </div>

                    {/* Bottom Bento Row: Top Regulars + Recent Stamp Feed */}
                    <div className="grid gap-3 xl:grid-cols-2">
                      <section className="fy-card p-4">
                        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]">
                          <Users size={14} /> ลูกค้าประจำ (Top Members)
                        </p>
                        {!dash?.topMembers.length ? (
                          <p className="mt-3 text-sm text-[var(--fy-fg-m)]">ยังไม่มีสมาชิกในระบบ</p>
                        ) : (
                          <ul className="mt-2.5 divide-y divide-[var(--fy-border)]" id="dash-top-members">
                            {dash.topMembers.map((m, i) => (
                              <li key={m.memberCode} className="flex items-center justify-between gap-2 py-2">
                                <button
                                  type="button"
                                  className="min-h-11 text-left hover:underline"
                                  onClick={() => onPickMember(m.memberCode)}
                                >
                                  <p className="font-mono text-sm font-bold">
                                    #{i + 1} {m.memberCode}
                                  </p>
                                  <p className="text-xs text-[var(--fy-fg-m)]">
                                    กระท่อม {m.kratomPoints}/10 · กัญชา {m.cannabisPoints}/10
                                  </p>
                                </button>
                                <span className="rounded-full bg-[var(--fy-soft)] px-2.5 py-1 text-xs font-bold">
                                  รวม {m.totalStamps} แต้ม
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>

                      <section className="fy-card p-4">
                        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]">
                          <ClipboardList size={14} /> ประวัติปั๊มแต้มล่าสุด
                        </p>
                        {!dash?.recentEvents.length ? (
                          <p className="mt-3 text-sm text-[var(--fy-fg-m)]">ยังไม่มีรายการปั๊มแต้ม</p>
                        ) : (
                          <ul className="mt-2.5 divide-y divide-[var(--fy-border)] text-sm">
                            {dash.recentEvents.map((ev) => (
                              <li key={ev.id} className="flex items-center justify-between gap-2 py-2">
                                <span className="truncate">
                                  <b className="font-mono text-xs">{ev.memberCode}</b>{" "}
                                  <span className="font-bold text-[var(--fy-600)]">
                                    {ev.delta > 0 ? `+${ev.delta}` : ev.delta}
                                  </span>{" "}
                                  ({ev.kind === "kratom" ? "กระท่อม" : "กัญชา"})
                                  {ev.staffLabel ? <span className="text-[var(--fy-fg-m)]"> · {ev.staffLabel}</span> : null}
                                </span>
                                <span className="shrink-0 text-xs text-[var(--fy-fg-m)]">{fmtTime(ev.createdAt)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>
                    </div>
                  </div>
                )}

                {activeView === "orders" && (
                  <div className="grid gap-3" id="staff-orders-panel">
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-[var(--fy-fg-m)]">
                        บอร์ดออเดอร์ ({filteredOrders.length} รายการ)
                      </p>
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
                          return (
                            <div
                              key={col.id}
                              className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3"
                            >
                              <div className="mb-2.5 flex items-center justify-between px-1">
                                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                                  <span className="size-2.5 rounded-full" style={{ background: col.dot }} />
                                  {col.label}
                                </span>
                                <span className="rounded-full bg-[var(--fy-card)] px-2 py-0.5 text-xs font-bold text-[var(--fy-fg-m)]">
                                  {colOrders.length}
                                </span>
                              </div>

                              <div className="grid gap-2.5">
                                {colOrders.length === 0 ? (
                                  <p className="rounded-xl border border-dashed border-[var(--fy-border)] py-6 text-center text-xs text-[var(--fy-fg-m)]">
                                    ไม่มีออเดอร์ในช่องนี้
                                  </p>
                                ) : (
                                  colOrders.map((o) => {
                                    const isBusy = busyCode === o.orderCode;
                                    return (
                                      <article
                                        key={o.orderCode}
                                        className="fy-card p-3.5"
                                        id={`staff-order-${o.orderCode}`}
                                      >
                                        <div className="flex items-start justify-between gap-2">
                                          <div>
                                            <p className="font-mono text-sm font-extrabold text-[var(--fy-600)]">
                                              {o.orderCode}
                                            </p>
                                            <p className="flex items-center gap-1 text-[11px] text-[var(--fy-fg-m)]">
                                              <Clock size={11} /> {fmtTime(o.createdAt)} {o.area ? `· ${o.area}` : ""}
                                            </p>
                                          </div>
                                          <span className="price text-base font-extrabold">฿{o.total}</span>
                                        </div>

                                        <ul className="mt-2 space-y-0.5 text-xs">
                                          {o.items.map((it, idx) => (
                                            <li key={`${it.id}-${idx}`} className="flex justify-between gap-2">
                                              <span className="truncate">
                                                {it.name} <span className="text-[var(--fy-fg-m)]">×{it.qty}</span>
                                              </span>
                                              <span className="shrink-0 text-[var(--fy-fg-m)]">฿{it.price * it.qty}</span>
                                            </li>
                                          ))}
                                        </ul>

                                        {(o.status === "received" || o.status === "delivering") && (
                                          <div className="mt-3 flex items-center gap-1.5 border-t border-[var(--fy-border)] pt-2.5">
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
                  <StaffMenuPanel token={token} onError={onError} setToast={setToast} />
                )}

                {activeView === "stock" && (
                  <StaffStockPanel token={token} staffName={staffName} onError={onError} setToast={setToast} />
                )}

                {activeView === "ledger" && (
                  <StaffLedgerPanel token={token} staffName={staffName} onError={onError} setToast={setToast} />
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
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
