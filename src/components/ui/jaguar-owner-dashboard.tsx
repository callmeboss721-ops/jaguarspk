/**
 * JAGUAR SPK — Owner & Staff Command Dashboard
 * Built in the Fernly dashboard design language (emerald accent mixing, hero KPI card,
 * swirl shift timer, interactive 7-day bar chart, Kanban order board, live menu editor)
 * wired directly to JAGUAR SPK's real Postgres database & server functions.
 */
import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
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
import { JaguarPosCounter } from "@/components/ui/jaguar-pos-counter";
import { StaffLayout } from "@/components/staff-layout";
import { JaguarOwnerExecutive } from "@/components/ui/jaguar-owner-executive";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";

const StaffMenuPanel = lazy(() => import("@/components/staff-panels").then((m) => ({ default: m.StaffMenuPanel })));
const StaffStockPanel = lazy(() => import("@/components/stock-panel").then((m) => ({ default: m.StaffStockPanel })));
const StaffLedgerPanel = lazy(() => import("@/components/ledger-panel").then((m) => ({ default: m.StaffLedgerPanel })));
const StaffVaultPanel = lazy(() => import("@/components/vault-panel").then((m) => ({ default: m.StaffVaultPanel })));
const JaguarShiftClose = lazy(() => import("@/components/ui/jaguar-shift-close").then((m) => ({ default: m.JaguarShiftClose })));

export type OwnerView = "stamp" | "pos" | "dash" | "orders" | "shift" | "menu" | "stock" | "ledger" | "vault" | "settings";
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
  {
    name: "เขียวมรกต · เรียกทรัพย์ & ปิดบิลไว",
    psych: "กระตุ้นความมั่นใจ สดชื่น เหมาะกับช่วงเร่งยอดขายหน้าร้าน",
    hex: "#059669",
  },
  {
    name: "น้ำเงินคราม · สมาธิ & วิเคราะห์แม่นยำ",
    psych: "สร้างความสงบ น่าเชื่อถือ เหมาะกับตอนตรวจบัญชีและนับสต๊อก",
    hex: "#4f46e5",
  },
  {
    name: "ทองอำพัน · พลังงาน & กระตุ้นยอด",
    psych: "ดึงดูดสายตา ตื่นตัวคึกคัก เหมาะกับช่วงพีคดึกและจัดโปรโมชั่น",
    hex: "#d97706",
  },
  {
    name: "ฟ้าน้ำทะเล · สบายตาลดความล้ากะดึก",
    psych: "ลดความตึงเครียดของสายตา เหมาะกับพนักงานเฝ้ากะดึกยาว 24 ชม.",
    hex: "#0284c7",
  },
  {
    name: "ม่วงอเมทิสต์ · พรีเมียม & ผ่อนคลาย",
    psych: "เสริมอารมณ์ลักชัวรีและคิดสร้างสรรค์ เหมาะกับดูแลลูกค้า VIP",
    hex: "#7c3aed",
  },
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
  --fy-400:color-mix(in oklab,var(--fy-a) 60%,#fff);--fy-100:color-mix(in oklab,var(--fy-a) 10%,#fff);
  --fy-bg:#f4f7f5;--fy-muted:#ecf2ef;--fy-card:#ffffff;--fy-fg:#0b1310;
  --fy-fg-m:#52655d;--fy-border:#d7e3dd;--fy-hatch:#94a3b8;
  --fy-soft:var(--fy-100);--fy-deep:color-mix(in srgb,var(--fy-950) 58%,#000);
  --fy-swirl:color-mix(in srgb,var(--fy-400) 24%,transparent);
  --fy-shadow:0 1px 2px rgb(6 24 16/.06),0 10px 24px -14px rgb(6 24 16/.12);
  color:var(--fy-fg);
  background:
    radial-gradient(65% 32% at 8% 0%,rgb(16 185 129/.10),transparent 65%),
    radial-gradient(55% 28% at 92% 0%,rgb(245 158 11/.09),transparent 65%),
    var(--fy-bg);
  border-radius:1.35rem;
  border:1px solid var(--fy-border);box-shadow:var(--fy-shadow);
}
.fy-root.fy-dark{
  --fy-bg:#070d0a;--fy-muted:#101a15;--fy-card:#131f19;--fy-fg:#f4f8f6;
  --fy-fg-m:#96aba1;--fy-border:#23362c;--fy-hatch:#55665c;
  --fy-soft:color-mix(in oklab,var(--fy-a) 22%,#131f19);
  --fy-shadow:0 1px 2px rgb(0 0 0/.45),0 18px 36px -18px rgb(0 0 0/.82);
  background:
    radial-gradient(60% 35% at 10% 0%,rgb(16 185 129/.16),transparent 65%),
    radial-gradient(50% 30% at 90% 0%,rgb(245 158 11/.12),transparent 65%),
    var(--fy-bg);
}
.fy-card{
  background:var(--fy-card);
  border:1px solid var(--fy-border);
  border-radius:1rem;
  box-shadow:inset 0 1px 0 rgb(255 255 255/.12),var(--fy-shadow);
}
.fy-hero{position:relative;overflow:hidden;color:#f1f8f3;border-radius:1rem;
  background:linear-gradient(135deg,var(--fy-800) 0%,var(--fy-950) 100%);
  box-shadow:0 14px 30px -16px color-mix(in srgb,var(--fy-950) 75%,transparent)}
.fy-hero::after{content:"";position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(90% 80% at 100% 100%,color-mix(in srgb,var(--fy-400) 30%,transparent),transparent 60%)}
.fy-swirl{position:relative;isolation:isolate;overflow:hidden;color:#eef6f1;border-radius:1rem;background:var(--fy-deep)}
.fy-hatch{background:repeating-linear-gradient(-45deg,var(--fy-hatch) 0 2.5px,transparent 2.5px 7px);
  box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--fy-hatch) 38%,transparent)}
.fy-pill-btn{display:inline-flex;align-items:center;justify-content:center;gap:0.4rem;
  min-height:2.5rem;padding:0 1rem;border-radius:0.75rem;font-size:0.8rem;font-weight:700;
  color:#ffffff;background:#059669;
  transition:transform 150ms ease,background 150ms ease}
.fy-pill-btn:hover{background:#047857}
.fy-pill-btn:active{transform:scale(0.98)}
.fy-ghost-btn{display:inline-flex;align-items:center;justify-content:center;gap:0.4rem;
  min-height:2.5rem;padding:0 0.85rem;border-radius:0.75rem;font-size:0.8rem;font-weight:600;
  color:var(--fy-fg);background:var(--fy-card);border:1px solid var(--fy-border)}
.fy-ghost-btn:hover{background:var(--fy-muted)}
.fy-nav-btn{position:relative;display:flex;align-items:center;gap:0.65rem;width:100%;
  min-height:2.6rem;padding:0.45rem 0.75rem;border-radius:0.75rem;font-size:0.82rem;font-weight:600;
  color:var(--fy-fg-m);transition:color 150ms ease,background 150ms ease}
.fy-nav-btn:hover{color:var(--fy-fg);background:var(--fy-muted)}
.fy-root .led-chip{min-height:2.2rem;padding:0 0.85rem;border-radius:0.75rem;font-size:0.75rem;font-weight:700;color:var(--fy-fg);background:var(--fy-card);border:1px solid var(--fy-border);box-shadow:none}
.fy-root .led-chip.is-on{background:#059669;border-color:#059669;color:#ffffff;box-shadow:0 4px 12px rgb(5 150 105/.25)}
.fy-root .led-live{color:#059669;font-weight:700}
.fy-root.fy-dark .led-live{color:#34d399}
.fy-root .led-kpi{background:var(--fy-card);color:var(--fy-fg);border:1px solid var(--fy-border);box-shadow:var(--fy-shadow)}
.fy-root .led-kpi span,.fy-root .led-kpi small{color:var(--fy-fg-m)}
.fy-root .led-kpi b{color:#059669}
.fy-root.fy-dark .led-kpi b{color:#34d399}
.fy-root .led-kpi.is-out b{color:#e11d48}
.fy-root.fy-dark .led-kpi.is-out b{color:#fb7185}
.fy-root .led-kpi.is-net b{color:var(--fy-fg)}
.fy-root .led-kpi.is-neg b{color:#e11d48}
.fy-root .led-card{background:var(--fy-card);color:var(--fy-fg);border:1px solid var(--fy-border);box-shadow:var(--fy-shadow);border-radius:1rem}
.fy-root .led-card h3{color:var(--fy-fg);font-weight:800}
.fy-root .led-card label{color:var(--fy-fg-m);font-weight:600}
.fy-root .led-card input:not([type="file"]){color:var(--fy-fg);background:var(--fy-muted);border:1px solid var(--fy-border);box-shadow:none}
.fy-root .led-drop{border-color:color-mix(in srgb,#059669 45%,transparent);color:#059669;background:color-mix(in srgb,#059669 8%,transparent);font-weight:700}
.fy-root.fy-dark .led-drop{color:#34d399}
.fy-root .led-match{color:var(--fy-fg);background:var(--fy-muted);border:1px solid var(--fy-border);box-shadow:none}
.fy-root .led-match.is-on{background:#059669;border-color:#059669;color:#fff}
.fy-root .led-save{border-radius:0.75rem;background:#059669;box-shadow:none}
.fy-root .led-save.is-out{background:#e11d48}
.fy-root .led-bar{color:var(--fy-fg-m);font-weight:600}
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
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem("jg-pos-theme");
      if (saved === "dark" || saved === "light") return saved;
      const bkkHour = Number(
        new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Bangkok" }).format(
          new Date(),
        ),
      );
      return bkkHour >= 22 || bkkHour < 6 ? "dark" : "light";
    } catch {
      return "light";
    }
  });
  const [orderFilter, setOrderFilter] = useState<"all" | "cash" | "qr" | "bottle" | "flower" | "smoke">("all");
  const [accent, setAccent] = useState<string>(() => {
    try {
      const saved = localStorage.getItem("jg-pos-accent");
      return saved && /^#[0-9a-fA-F]{6}$/.test(saved) ? saved : "#059669";
    } catch {
      return "#059669";
    }
  });
  const [soundOn, setSoundOn] = useState(true);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [dash, setDash] = useState<StaffDashboardData | null>(null);
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<{ code: string; total: string; area: string; note: string } | null>(null);
  const [shiftRunning, setShiftRunning] = useState(true);
  const [, setShiftClosedToday] = useState(false);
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
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderCode.toLowerCase().includes(q) ||
        (o.area ?? "").toLowerCase().includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q)),
    );
  }, [orders, deferredSearch]);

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
        className={`fy-root ${theme === "dark" ? "fy-dark" : ""} min-h-dvh !rounded-none !border-0 md:min-h-0 md:!rounded-[1.35rem] md:!border overflow-x-clip`}
        style={{ "--fy-a": accent } as CSSProperties}
        id="owner-dashboard"
      >
        <StaffLayout
          isOwner={isOwner}
          activeView={activeView}
          onViewChange={onViewChange}
          staffName={staffName}
          shiftTime="00:00:00"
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
          onToggleTheme={() =>
            setTheme((t) => {
              const next = t === "dark" ? "light" : "dark";
              try {
                localStorage.setItem("jg-pos-theme", next);
              } catch {}
              return next;
            })
          }
          activeOrders={activeOrders}
          todayRevenue={dash?.todayRevenue}
          todayStamps={dash?.todayStamps}
          onLogout={onLogout}
        >
          {/* ── Live Incoming Order Sticky Alert Banner (1-Tap Accept from any tab) ── */}
          {activeView !== "orders" && (() => {
            const receivedOrders = orders.filter((o) => o.status === "received");
            const first = receivedOrders[0];
            if (!first) return null;
            return (
              <div
                id="staff-incoming-order-banner"
                className="mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border-2 border-amber-400/80 bg-gradient-to-r from-[#1a1305] via-[#0c2919] to-[#081d12] px-3.5 py-2.5 text-white shadow-[0_10px_28px_-10px_rgba(245,158,11,0.5)]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full border border-amber-400/80 bg-amber-500/20">
                    <span className="absolute inset-0 animate-ping rounded-full bg-amber-400/35" aria-hidden="true" />
                    <img src="/brand/staff/nav-png/orders.png" alt="" className="relative size-6 object-contain" />
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-xs font-black text-amber-300 sm:text-sm">
                      <span>ออเดอร์ใหม่รอรับ {receivedOrders.length} บิล</span>
                      <span className="rounded-md bg-amber-400/20 px-1.5 py-0.5 font-mono text-[11px] text-amber-200">
                        {first.orderCode}
                      </span>
                    </p>
                    <p className="truncate text-[11px] text-emerald-100/90">
                      ฿{first.total.toLocaleString("th-TH")} · {first.items.map((i) => `${i.name} ×${i.qty}`).join(", ")}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyCode === first.orderCode}
                    onClick={() => void setOrderStatus(first.orderCode, "delivering")}
                    id="incoming-banner-accept"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-3 text-xs font-black text-zinc-950 shadow transition active:scale-95 disabled:opacity-60"
                  >
                    <Bike size={14} /> ออกส่งเลย
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewChange("orders")}
                    className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-2.5 text-xs font-bold text-white transition hover:bg-white/20"
                  >
                    ดูบิล
                  </button>
                </div>
              </div>
            );
          })()}

          {/* ── Instant View Switcher (with Suspense for lazy-loaded secondary panels) ── */}
          <Suspense
            fallback={
              <div className="flex justify-center py-12 text-[var(--fy-fg-m)]">
                <Loader2 className="animate-spin" />
              </div>
            }
          >
            <div>
              {activeView === "stamp" && (
                <div className="grid gap-3.5">
                  <MedallionSectionHeader
                    icon="/brand/staff/nav-png/stamp.png"
                    title="สะสมแต้ม & สมาชิก VIP"
                    subtitle="JAGUAR SPK · LOYALTY STAMP CONSOLE"
                    badge="10 แถม 1"
                  />
                  {stampConsole}
                </div>
              )}

              {activeView === "pos" && (
                <JaguarPosCounter
                  token={token}
                  staffName={staffName}
                  search={deferredSearch}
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
              <div className="grid gap-3.5" id="staff-orders-panel">
                <MedallionSectionHeader
                  icon="/brand/staff/nav-png/orders.png"
                  title="ออเดอร์ & จัดส่ง · Live Dispatch"
                  subtitle="JAGUAR SPK · 24H MIDNIGHT ORDERS"
                  badge={`${filteredOrders.length} บิล`}
                />
                {/* Live Cash vs QR vs Total Strip */}
                {(() => {
                  const nonCancelled = filteredOrders.filter((o) => o.status !== "cancelled");
                  let cashSum = 0;
                  let qrSum = 0;
                  let otherSum = 0;
                  for (const o of nonCancelled) {
                    const a = o.area || "";
                    if (/qr|โอน/i.test(a)) qrSum += o.total;
                    else if (/เงินสด|cash/i.test(a)) cashSum += o.total;
                    else otherSum += o.total;
                  }
                  const totalSum = cashSum + qrSum + otherSum;
                  return (
                    <div className="grid grid-cols-3 gap-2" id="orders-live-cash-strip">
                      <div className="fy-card flex items-center gap-2 p-2.5 sm:p-3">
                        <img src="/brand/pos/pos-pay-cash-2026.webp" alt="" className="size-8 shrink-0 object-contain" />
                        <div className="min-w-0">
                          <p className="truncate text-[10px] font-bold text-[var(--fy-fg-m)]">เงินสด</p>
                          <p className="truncate font-mono text-sm font-black text-emerald-600 dark:text-emerald-400 sm:text-base">
                            ฿{cashSum.toLocaleString("th-TH")}
                          </p>
                        </div>
                      </div>
                      <div className="fy-card flex items-center gap-2 p-2.5 sm:p-3">
                        <img src="/brand/pos/pos-pay-qr-2026.webp" alt="" className="size-8 shrink-0 object-contain" />
                        <div className="min-w-0">
                          <p className="truncate text-[10px] font-bold text-[var(--fy-fg-m)]">โอน / QR</p>
                          <p className="truncate font-mono text-sm font-black text-sky-600 dark:text-sky-400 sm:text-base">
                            ฿{qrSum.toLocaleString("th-TH")}
                          </p>
                        </div>
                      </div>
                      <div className="fy-card flex items-center gap-2 p-2.5 sm:p-3">
                        <img src="/brand/pos/pos-total-2026.webp" alt="" className="size-8 shrink-0 object-contain" />
                        <div className="min-w-0">
                          <p className="truncate text-[10px] font-bold text-[var(--fy-fg-m)]">รวม ({nonCancelled.length})</p>
                          <p className="truncate font-mono text-sm font-black text-[var(--fy-fg)] sm:text-base">
                            ฿{totalSum.toLocaleString("th-TH")}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* 1-Row 3D PNG Order Filter Bar + Refresh */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 snap-x gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {(
                      [
                        { id: "all", label: "ทั้งหมด", img: "/brand/pos/pos-cat-all.webp" },
                        { id: "cash", label: "เงินสด", img: "/brand/pos/pos-pay-cash-2026.webp" },
                        { id: "qr", label: "โอน/QR", img: "/brand/pos/pos-pay-qr-2026.webp" },
                        { id: "bottle", label: "น้ำ 1L", img: "/brand/pos/pos-cat-bottle.webp" },
                        { id: "flower", label: "ดอก", img: "/brand/pos/pos-cat-flower.webp" },
                        { id: "smoke", label: "บุหรี่", img: "/brand/pos/pos-cat-smoke.webp" },
                      ] as const
                    ).map((f) => {
                      const on = orderFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setOrderFilter(f.id)}
                          className={`inline-flex min-h-[44px] shrink-0 snap-start items-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold transition ${
                            on
                              ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                              : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg)] hover:bg-[var(--fy-muted)]"
                          }`}
                        >
                          <img src={f.img} alt="" className="size-4.5 shrink-0 object-contain" />
                          <span>{f.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className="fy-ghost-btn shrink-0 !min-h-[44px] !px-3 !text-xs"
                    onClick={() => void loadData()}
                    disabled={loading}
                    id="staff-orders-refresh"
                  >
                    <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                  </button>
                </div>

                {/* POSNova Order Card Grid (Clean 3-Column Card Grid with Brand 3D PNG Icon + Payment Pill + Total) */}
                {loading && orders.length === 0 ? (
                  <div className="flex justify-center py-10 text-[var(--fy-fg-m)]">
                    <Loader2 className="animate-spin" />
                  </div>
                ) : filteredOrders.filter((o) => o.status !== "cancelled").length === 0 ? (
                  <div className="fy-card p-10 text-center text-sm text-[var(--fy-fg-m)]">
                    ยังไม่มีรายการออเดอร์ในขณะนี้
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {filteredOrders
                      .filter((o) => {
                        if (o.status === "cancelled") return false;
                        if (orderFilter === "all") return true;
                        const a = o.area || "";
                        const n = o.items.map((i) => `${i.id} ${i.name}`.toLowerCase()).join(" ");
                        if (orderFilter === "cash") return /เงินสด|cash/i.test(a);
                        if (orderFilter === "qr") return /qr|โอน/i.test(a);
                        if (orderFilter === "bottle") return /red|silver|kai|สูตร|1l|กระท่อม|น้ำ/.test(n);
                        if (orderFilter === "flower") return /king|superboof|mochi|miami|trim|ดอก|กัญชา|1g|3g/.test(n);
                        if (orderFilter === "smoke") return /smoke|บุหรี่|กรองทิพย์|สายฝน|vess|texas/.test(n);
                        return true;
                      })
                      .map((o, orderIdx) => {
                        const isBusy = busyCode === o.orderCode;
                        const isEditingThis = editingOrder?.code === o.orderCode;
                        const names = o.items.map((i) => `${i.id} ${i.name}`.toLowerCase()).join(" ");
                        const hasBottle = /red|silver|kai|สูตร|1l|กระท่อม|น้ำ/.test(names);
                        const hasFlower = /king|superboof|mochi|miami|trim|ดอก|กัญชา|1g|3g/.test(names);
                        const hasSmoke = /smoke|บุหรี่|กรองทิพย์|สายฝน|มารl|marlboro|lm|winston/.test(names);
                        const catCount = Number(hasBottle) + Number(hasFlower) + Number(hasSmoke);
                        const orderCat =
                          catCount > 1 || /combo|คอมโบ|เซต/.test(names)
                            ? "combo"
                            : hasFlower
                              ? "flower"
                              : hasSmoke
                                ? "smoke"
                                : "bottle";
                        const catStyle =
                          orderCat === "flower"
                            ? {
                                bar: "from-purple-500 to-fuchsia-500",
                                box: "bg-purple-500/15 ring-1 ring-purple-500/30",
                                img: "/brand/pos/pos-cat-flower.webp",
                              }
                            : orderCat === "smoke"
                              ? {
                                  bar: "from-sky-500 to-cyan-400",
                                  box: "bg-sky-500/15 ring-1 ring-sky-500/30",
                                  img: "/brand/menu/smoke-kruengthip.webp",
                                }
                              : orderCat === "combo"
                                ? {
                                    bar: "from-amber-500 to-orange-500",
                                    box: "bg-amber-500/15 ring-1 ring-amber-500/30",
                                    img: "/brand/pos/pos-cat-combo.webp",
                                  }
                                : {
                                    bar: "from-emerald-500 to-teal-400",
                                    box: "bg-emerald-500/15 ring-1 ring-emerald-500/30",
                                    img: "/brand/pos/pos-cat-bottle.webp",
                                  };
                        const areaStr = o.area || "เดลิเวอรี่";
                        const payBadge = /qr|โอน/i.test(areaStr)
                          ? { label: "โอน/QR", img: "/brand/pos/pos-pay-qr-2026.webp", cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300" }
                          : /เงินสด|cash/i.test(areaStr)
                            ? { label: "เงินสด", img: "/brand/pos/pos-pay-cash-2026.webp", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" }
                            : { label: "ส่งดึก", img: "/brand/staff/nav-png/orders.png", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300" };
                        const statusMeta =
                          o.status === "received"
                            ? {
                                pill: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
                                text: "รอส่ง",
                              }
                            : o.status === "delivering"
                              ? {
                                  pill: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
                                  text: "กำลังส่ง",
                                }
                              : {
                                  pill: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                                  text: "สำเร็จ",
                                };

                        return (
                          <article
                            key={o.orderCode}
                            className="fy-card relative flex flex-col justify-between overflow-hidden p-3.5 sm:p-4"
                            id={`staff-order-${o.orderCode}`}
                          >
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${catStyle.bar}`}
                            />
                            <div>
                              {/* Top Row: Brand 3D PNG Icon + Single-Row Channel/Code + Status Pill */}
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <span
                                    className={`grid size-11 shrink-0 place-items-center overflow-hidden rounded-2xl p-1 ${catStyle.box}`}
                                  >
                                    <img src={catStyle.img} alt="" className="size-9 rounded-lg object-contain" />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono text-xs font-black text-[var(--fy-fg)]">
                                        JSPK-{orderIdx + 1}
                                      </span>
                                      <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${payBadge.cls}`}>
                                        <img src={payBadge.img} alt="" className="size-3.5 shrink-0 object-contain" />
                                        {payBadge.label}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--fy-fg-m)]">
                                      {fmtTime(o.createdAt)} · #{o.orderCode}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1.5">
                                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.pill}`}>
                                    ● {statusMeta.text}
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
                                      className="fy-ghost-btn !size-7 !min-h-7 !p-0"
                                      aria-label={`แก้ไขบิล ${o.orderCode}`}
                                      id={`order-edit-btn-${o.orderCode}`}
                                    >
                                      <Pencil size={12} />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* 3-Step Order Status Stepper: รับบิล → กำลังส่ง → สำเร็จ */}
                              {(() => {
                                const stepIdx = o.status === "delivered" ? 2 : o.status === "delivering" ? 1 : 0;
                                const steps = ["รับบิล", "กำลังส่ง", "สำเร็จ"];
                                return (
                                  <div className="mt-2.5 flex items-center gap-1.5" aria-label="สถานะออเดอร์ 3 ขั้น">
                                    {steps.map((lbl, idx) => {
                                      const done = idx <= stepIdx;
                                      return (
                                        <div key={lbl} className="flex flex-1 items-center gap-1">
                                          <span
                                            className={`size-2 shrink-0 rounded-full transition ${
                                              done
                                                ? idx === 2
                                                  ? "bg-emerald-500 shadow-[0_0_6px_rgb(16_185_129/0.7)]"
                                                  : idx === 1
                                                    ? "bg-sky-500 shadow-[0_0_6px_rgb(14_165_233/0.7)]"
                                                    : "bg-amber-500 shadow-[0_0_6px_rgb(245_158_11/0.7)]"
                                                : "bg-[var(--fy-border)]"
                                            }`}
                                          />
                                          <span
                                            className={`truncate text-[10px] font-bold ${
                                              done ? "text-[var(--fy-fg)]" : "text-[var(--fy-fg-m)] opacity-65"
                                            }`}
                                          >
                                            {lbl}
                                          </span>
                                          {idx < 2 && (
                                            <span
                                              className={`h-0.5 flex-1 rounded-full ${
                                                idx < stepIdx
                                                  ? "bg-gradient-to-r from-amber-500 via-sky-500 to-emerald-500"
                                                  : "bg-[var(--fy-border)]"
                                              }`}
                                            />
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                );
                              })()}

                              {/* Items List with Mini Category 3D PNG Icon right after each item name */}
                              <ul className="mt-3 space-y-1.5 border-t border-[var(--fy-border)] pt-2.5 text-xs">
                                {o.items.map((it, idx) => {
                                  const s = `${it.id} ${it.name}`.toLowerCase();
                                  const miniImg = /combo|คอมโบ|เซต/.test(s)
                                    ? "/brand/pos/pos-cat-combo.webp"
                                    : /king|superboof|mochi|miami|trim|ดอก|กัญชา|1g|3g/.test(s)
                                      ? "/brand/pos/pos-cat-flower.webp"
                                      : /smoke|บุหรี่|กรองทิพย์|สายฝน|vess|texas/.test(s)
                                        ? "/brand/pos/pos-cat-smoke.webp"
                                        : "/brand/pos/pos-cat-bottle.webp";
                                  return (
                                    <li key={`${it.id}-${idx}`} className="flex items-center justify-between gap-2">
                                      <span className="inline-flex min-w-0 items-center gap-1.5">
                                        <span className="truncate font-semibold">{it.name}</span>
                                        <img src={miniImg} alt="" className="size-4 shrink-0 object-contain" />
                                        <span className="shrink-0 text-[var(--fy-fg-m)]">×{it.qty}</span>
                                      </span>
                                      <span className="shrink-0 font-mono font-semibold text-[var(--fy-fg-m)]">
                                        ฿{it.price * it.qty}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                              {o.note && (
                                <p className="mt-2 rounded-lg bg-[var(--fy-muted)] px-2.5 py-1 text-[11px] text-[var(--fy-fg-m)]">
                                  หมายเหตุ: {o.note}
                                </p>
                              )}
                            </div>

                            {/* Inline Edit Form (Owner Only) */}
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
                                className="mt-3 grid gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-2.5 text-xs"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-bold">แก้ไขบิล {o.orderCode}</span>
                                  <button type="button" onClick={() => setEditingOrder(null)}>
                                    <X size={13} />
                                  </button>
                                </div>
                                <div className="grid grid-cols-2 gap-1.5">
                                  <label className="grid gap-0.5 text-[10px] text-[var(--fy-fg-m)]">
                                    ยอดสุทธิ (฿)
                                    <input
                                      type="number"
                                      min={0}
                                      value={editingOrder.total}
                                      onChange={(e) => setEditingOrder({ ...editingOrder, total: e.target.value })}
                                      className="min-h-8 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 font-mono text-xs font-bold"
                                    />
                                  </label>
                                  <label className="grid gap-0.5 text-[10px] text-[var(--fy-fg-m)]">
                                    ช่องทาง/โซนส่ง
                                    <input
                                      type="text"
                                      value={editingOrder.area}
                                      onChange={(e) => setEditingOrder({ ...editingOrder, area: e.target.value })}
                                      className="min-h-8 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 text-xs"
                                    />
                                  </label>
                                </div>
                                <label className="grid gap-0.5 text-[10px] text-[var(--fy-fg-m)]">
                                  หมายเหตุ
                                  <input
                                    type="text"
                                    value={editingOrder.note}
                                    onChange={(e) => setEditingOrder({ ...editingOrder, note: e.target.value })}
                                    className="min-h-8 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 text-xs"
                                  />
                                </label>
                                <button type="submit" disabled={isBusy} className="fy-pill-btn !min-h-8 !text-xs">
                                  <Save size={12} /> บันทึกบิล
                                </button>
                              </form>
                            )}

                            {/* Bottom Total + Action Row */}
                            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--fy-border)] pt-2.5">
                              <div>
                                <span className="text-[11px] text-[var(--fy-fg-m)]">
                                  {o.items.reduce((s, i) => s + i.qty, 0)} ชิ้น · ยอดรวม
                                </span>
                                <p className="font-mono text-base font-black text-emerald-600 dark:text-emerald-400">
                                  ฿{o.total.toLocaleString("th-TH")}
                                </p>
                              </div>

                              {(o.status === "received" || o.status === "delivering") && (
                                <div className="flex items-center gap-1.5">
                                  {o.status === "received" && (
                                    <button
                                      type="button"
                                      className="inline-flex min-h-9 items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3 text-xs font-extrabold text-white shadow-xs transition hover:from-amber-600 hover:to-orange-600 active:scale-95 disabled:opacity-50"
                                      disabled={isBusy}
                                      onClick={() => void setOrderStatus(o.orderCode, "delivering")}
                                      id={`order-ship-${o.orderCode}`}
                                    >
                                      {isBusy ? <Loader2 size={13} className="animate-spin" /> : <Bike size={14} />}
                                      ออกส่ง
                                    </button>
                                  )}
                                  {o.status === "delivering" && (
                                    <button
                                      type="button"
                                      className="fy-pill-btn !min-h-9 !px-3 !text-xs"
                                      disabled={isBusy}
                                      onClick={() => void setOrderStatus(o.orderCode, "delivered")}
                                      id={`order-done-${o.orderCode}`}
                                    >
                                      {isBusy ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={14} />}
                                      ส่งสำเร็จ
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="fy-ghost-btn !size-9 !min-h-9 !p-0 text-rose-600"
                                    disabled={isBusy}
                                    onClick={() => void setOrderStatus(o.orderCode, "cancelled")}
                                    aria-label="ยกเลิกออเดอร์"
                                  >
                                    <XCircle size={15} />
                                  </button>
                                </div>
                              )}
                            </div>
                          </article>
                        );
                      })}
                  </div>
                )}
              </div>
            )}

                {activeView === "menu" && (
                  <div className="grid gap-3.5">
                    <MedallionSectionHeader
                      icon="/brand/staff/nav-png/menu.png"
                      title="จัดการเมนู & ราคา"
                      subtitle="JAGUAR SPK · LIVE CATALOG"
                      badge={isOwner ? "OWNER EDIT" : "VIEW ONLY"}
                    />
                    <StaffMenuPanel token={token} canEdit={isOwner} onError={onError} setToast={setToast} />
                  </div>
                )}

                {activeView === "stock" && (
                  <div className="grid gap-3.5">
                    <MedallionSectionHeader
                      icon="/brand/staff/nav-png/stock.png"
                      title="คลังสินค้า & สต็อก"
                      subtitle="JAGUAR SPK · INVENTORY CONTROL"
                      badge="LIVE STOCK"
                    />
                    <StaffStockPanel
                      token={token}
                      staffName={staffName}
                      search={search}
                      canEdit={isOwner}
                      onError={onError}
                      setToast={setToast}
                    />
                  </div>
                )}

                {activeView === "ledger" && (
                  <div className="grid gap-3.5">
                    <MedallionSectionHeader
                      icon="/brand/staff/nav-png/ledger.png"
                      title="บัญชีรายรับ-รายจ่าย"
                      subtitle="JAGUAR SPK · FINANCIAL LEDGER"
                      badge="REAL-TIME"
                    />
                    <StaffLedgerPanel
                      token={token}
                      staffName={staffName}
                      canEdit={isOwner}
                      onError={onError}
                      setToast={setToast}
                    />
                  </div>
                )}

                {activeView === "vault" && (
                  <div className="grid gap-3.5">
                    <MedallionSectionHeader
                      icon="/brand/staff/nav-png/vault.png"
                      title="ตู้เซฟ & เงินเก็บ"
                      subtitle="JAGUAR SPK · OWNER VAULT"
                      badge="VIP SECURED"
                    />
                    <StaffVaultPanel
                      token={token}
                      staffName={staffName}
                      canEdit={isOwner}
                      onError={onError}
                      setToast={setToast}
                    />
                  </div>
                )}

                {activeView === "settings" && (
                  <div className="grid gap-4" id="staff-settings-panel">
                    <MedallionSectionHeader
                      icon="/brand/staff/nav-png/settings.png"
                      title="ตั้งค่าระบบ & โทนสี"
                      subtitle="JAGUAR SPK · WORKSPACE SETTINGS"
                      badge="AUTO SAVE"
                    />
                    <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
                    <section className="fy-card p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[var(--fy-fg)]">
                          <Palette size={16} className="text-[var(--fy-700)]" /> โทนสีตามหลักจิตวิทยามนุษย์ (Color Psychology)
                        </p>
                        <span className="rounded-full bg-[var(--fy-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--fy-700)]">
                          บันทึกอัตโนมัติ
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--fy-fg-m)]">
                        เลือกบรรยากาศสีหลังบ้านให้ตรงกับโหมดการทำงานของสมองและสายตาในแต่ละช่วงกะ
                      </p>

                      <div className="mt-3.5 grid gap-2">
                        {ACCENTS.map((a) => {
                          const on = accent === a.hex;
                          return (
                            <button
                              key={a.hex}
                              type="button"
                              onClick={() => {
                                setAccent(a.hex);
                                try {
                                  localStorage.setItem("jg-pos-accent", a.hex);
                                } catch {}
                                setToast({ msg: `เปลี่ยนโทนจิตวิทยาสี: ${a.name}` });
                              }}
                              id={`accent-preset-${a.hex.slice(1)}`}
                              className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                                on
                                  ? "border-[var(--fy-700)] bg-[var(--fy-soft)] shadow-xs"
                                  : "border-[var(--fy-border)] bg-[var(--fy-card)] hover:bg-[var(--fy-muted)]"
                              }`}
                            >
                              <span
                                className="grid size-9 shrink-0 place-items-center rounded-xl text-white shadow-sm"
                                style={{ background: a.hex }}
                              >
                                {on ? <CheckCircle2 size={16} /> : <Palette size={15} />}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-display text-xs font-extrabold sm:text-sm">{a.name}</p>
                                <p className="mt-0.5 text-[11px] text-[var(--fy-fg-m)]">{a.psych}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[var(--fy-border)] pt-3.5">
                        <button
                          type="button"
                          onClick={() => {
                            setTheme("light");
                            try {
                              localStorage.setItem("jg-pos-theme", "light");
                            } catch {}
                          }}
                          className={theme === "light" ? "fy-pill-btn w-full" : "fy-ghost-btn w-full"}
                          id="settings-theme-light"
                        >
                          <Sun size={14} /> โหมดสว่าง (ตื่นตัวกลางวัน)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTheme("dark");
                            try {
                              localStorage.setItem("jg-pos-theme", "dark");
                            } catch {}
                          }}
                          className={theme === "dark" ? "fy-pill-btn w-full" : "fy-ghost-btn w-full"}
                          id="settings-theme-dark"
                        >
                          <Moon size={14} /> โหมดมืด (ถนอมสายตากะดึก)
                        </button>
                      </div>
                    </section>

                    <div className="grid content-start gap-4">
                      <section className="fy-card p-4 sm:p-5">
                        <p className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[var(--fy-fg)]">
                          <UserRound size={16} className="text-emerald-600 dark:text-emerald-400" /> ข้อมูลพนักงานกะนี้
                        </p>
                        <label className="mt-3 grid gap-1.5 text-xs text-[var(--fy-fg-m)]">
                          ชื่อพนักงาน (บันทึกในประวัติปั๊มแต้ม, ขาย POS และออเดอร์)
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

                      <section className="fy-card p-4 sm:p-5">
                        <p className="font-display text-sm font-extrabold text-[var(--fy-fg)]">
                          คู่มือสีประจำหมวดของระบบ (จำง่าย ไม่หลงหมวด)
                        </p>
                        <ul className="mt-2.5 grid gap-2 text-xs">
                          <li className="flex items-center gap-2.5 rounded-xl bg-emerald-500/10 px-3 py-2 text-emerald-800 dark:text-emerald-300">
                            <span className="size-2.5 shrink-0 rounded-full bg-emerald-500" />
                            <span><b>เขียวมรกต:</b> น้ำสมุนไพร 1L · ยอดขายสด · ความสดชื่น</span>
                          </li>
                          <li className="flex items-center gap-2.5 rounded-xl bg-purple-500/10 px-3 py-2 text-purple-800 dark:text-purple-300">
                            <span className="size-2.5 shrink-0 rounded-full bg-purple-500" />
                            <span><b>ม่วงอเมทิสต์:</b> ดอกกัญชาคัดเกรด · ผ่อนคลายพรีเมียม</span>
                          </li>
                          <li className="flex items-center gap-2.5 rounded-xl bg-sky-500/10 px-3 py-2 text-sky-800 dark:text-sky-300">
                            <span className="size-2.5 shrink-0 rounded-full bg-sky-500" />
                            <span><b>ฟ้าคูลมิ้นต์:</b> บุหรี่ซอง · โอน QR · กำลังจัดส่ง</span>
                          </li>
                          <li className="flex items-center gap-2.5 rounded-xl bg-amber-500/10 px-3 py-2 text-amber-800 dark:text-amber-300">
                            <span className="size-2.5 shrink-0 rounded-full bg-amber-500" />
                            <span><b>ส้มทองอำพัน:</b> ออเดอร์ด่วน · โปรคอมโบ · ตู้เซฟกำไร</span>
                          </li>
                        </ul>
                      </section>
                    </div>
                    </div>
                  </div>
                )}
          </div>
          </Suspense>
        </StaffLayout>
      </div>
    </MotionConfig>
  );
}
