/**
 * JAGUAR SPK — Owner & Staff Command Dashboard
 * Consolidated 7-workspace command center wired directly to Postgres & server functions.
 */
import "@/styles/backoffice-fy.css";
import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Bike,
  Bot,
  CheckCircle2,
  ClipboardList,
  Link2,
  Loader2,
  MessageSquare,
  Moon,
  Palette,
  Pencil,
  RefreshCw,
  Save,
  ScrollText,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  Stamp,
  Store,
  Sun,
  Trash2,
  TriangleAlert,
  UserRound,
  Volume2,
  VolumeX,
  Wallet,
  Warehouse,
  Webhook,
  X,
  XCircle,
  Zap,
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
import {
  staffBotStatus,
  staffSystemLogs,
  staffTelegramDeleteWebhook,
  staffTelegramSetWebhook,
  staffTelegramTest,
  staffTelegramToggleChat,
  type BotStatus,
  type LogEntry,
  type LogLevel,
  type LogType,
} from "@/lib/admin-api";
import {
  resolveStaffView,
  type LedgerSubTab,
  type LegacyOwnerView,
  type OwnerView,
  type SettingsSubTab,
  type StockSubTab,
} from "@/lib/staff-views";
import { playSfx, unlockSfx, useSfxMuted } from "@/lib/sfx";
import { formatDateTime, formatNumber, relativeTime } from "@/components/admin/admin-ui";
import { StaffLayout } from "@/components/staff-layout";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";

const JaguarPosCounter = lazy(() =>
  import("@/components/ui/jaguar-pos-counter").then((m) => ({ default: m.JaguarPosCounter })),
);
const JaguarOwnerExecutive = lazy(() =>
  import("@/components/ui/jaguar-owner-executive").then((m) => ({ default: m.JaguarOwnerExecutive })),
);
const StaffMenuPanel = lazy(() =>
  import("@/components/staff-panels").then((m) => ({ default: m.StaffMenuPanel })),
);
const StaffStockPanel = lazy(() =>
  import("@/components/stock-panel").then((m) => ({ default: m.StaffStockPanel })),
);
const StaffLedgerPanel = lazy(() =>
  import("@/components/ledger-panel").then((m) => ({ default: m.StaffLedgerPanel })),
);
const StaffVaultPanel = lazy(() =>
  import("@/components/vault-panel").then((m) => ({ default: m.StaffVaultPanel })),
);
const JaguarShiftClose = lazy(() =>
  import("@/components/ui/jaguar-shift-close").then((m) => ({ default: m.JaguarShiftClose })),
);

export type { OwnerView, LegacyOwnerView };
type Theme = "dark" | "light";
type StaffToast = { msg: string; error?: boolean } | null;

export interface JaguarOwnerDashboardProps {
  token: string;
  staffName: string;
  onStaffNameChange: (name: string) => void;
  onLogout: () => void;
  onError: (e: unknown) => void;
  setToast: (t: StaffToast) => void;
  onPickMember: (code: string) => void;
  stampConsole: ReactNode;
  activeView: LegacyOwnerView;
  onViewChange: (v: LegacyOwnerView) => void;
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

const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "รับออเดอร์",
  delivering: "กำลังส่ง",
  delivered: "ส่งถึงแล้ว",
  cancelled: "ยกเลิก",
};

const BOT_COMMANDS = [
  { cmd: "/stock", desc: "การ์ดสต๊อกคงเหลือทั้งหมด" },
  { cmd: "/low", desc: "รายการสินค้าใกล้หมด" },
  { cmd: "/today", desc: "สรุปยอดขายและแต้มของวัน (การ์ด 3D)" },
  { cmd: "/vault", desc: "การ์ดเซฟเก็บกำไร & ยอดกำไรรอตัดโอน" },
  { cmd: "/sweep 1500", desc: "ตัดยอดโอนเก็บกำไรเข้าเซฟ/ธนาคาร" },
  { cmd: "/orders", desc: "ออเดอร์ที่ยังค้างจัดส่ง" },
  { cmd: "/live", desc: "ปักหมุดการ์ดสรุปยอดสด" },
  { cmd: "/exp 350 ค่าขวด", desc: "บันทึกรายจ่ายด่วน" },
  { cmd: "/inc 500 โอนหน้าร้าน", desc: "บันทึกรายรับด่วน" },
  { cmd: "/done SPK-XXXX", desc: "ปิดออเดอร์ว่าส่งแล้ว" },
];

const LOG_TYPE_META: Record<LogType, { label: string; icon: LucideIcon; cls: string }> = {
  order: { label: "ออเดอร์", icon: ClipboardList, cls: "bg-amber-500/15 text-amber-600 dark:text-amber-300" },
  stock: { label: "สต๊อก", icon: Warehouse, cls: "bg-sky-500/15 text-sky-600 dark:text-sky-300" },
  stamp: { label: "แต้ม", icon: Stamp, cls: "bg-violet-500/15 text-violet-600 dark:text-violet-300" },
  ledger: { label: "บัญชี", icon: Wallet, cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" },
  shift: { label: "ปิดกะ", icon: Store, cls: "bg-rose-500/15 text-rose-600 dark:text-rose-300" },
  bot: { label: "บอท", icon: Bot, cls: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300" },
};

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

function SubTabBar<T extends string>({
  ariaLabel,
  value,
  onChange,
  options,
}: {
  ariaLabel: string;
  value: T;
  onChange: (next: T) => void;
  options: { id: T; label: string; img: string }[];
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-1.5"
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              onChange(opt.id);
            }}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-extrabold transition active:scale-[0.98] sm:text-sm ${
              active
                ? "border-emerald-600 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm"
                : "border-transparent bg-[var(--fy-muted)] text-[var(--fy-fg)] hover:border-[var(--fy-border)]"
            }`}
          >
            <span
              className={`inline-flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full border p-0.5 ${
                active
                  ? "border-amber-300 bg-black/25"
                  : "border-amber-400/45 bg-gradient-to-br from-[#071f13] to-[#1a1507]"
              }`}
            >
              <img
                src={opt.img}
                alt=""
                aria-hidden="true"
                width={24}
                height={24}
                decoding="async"
                className="h-full w-full object-contain"
              />
            </span>
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function SettingsBotSubTab({
  token,
  isOwner,
  setToast,
  onError,
}: {
  token: string;
  isOwner: boolean;
  setToast: (t: StaffToast) => void;
  onError: (e: unknown) => void;
}) {
  const [status, setStatus] = useState<BotStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const s = await staffBotStatus({ data: { token, probe: true } });
      setStatus(s);
      setWebhookUrl((prev) => prev || s.webhook?.url || "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดสถานะบอทไม่สำเร็จ");
      playSfx("error");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (key: string, fn: () => Promise<string>, sfxKind: "save" | "remove" = "save") => {
    unlockSfx();
    setBusy(key);
    try {
      const msg = await fn();
      playSfx(sfxKind);
      setToast({ msg });
    } catch (e) {
      onError(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" id="settings-bot-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-extrabold text-[var(--fy-fg)] sm:text-base">
            ตั้งค่าบอท Telegram &amp; การแจ้งเตือนอัตโนมัติ
          </h2>
          <p className="text-xs text-[var(--fy-fg-m)]">
            จัดการการเชื่อมต่อ Webhook แชทพนักงาน และทดสอบการแจ้งเตือนจริงของร้าน
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            unlockSfx();
            playSfx("tap");
            void load();
          }}
          disabled={loading}
          className="fy-ghost-btn !min-h-[44px] !px-3.5 !text-xs"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> รีเฟรชสถานะ
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-200"
        >
          <ShieldAlert size={15} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !status ? (
        <div className="fy-card flex items-center justify-center gap-2 py-10 text-xs text-[var(--fy-fg-m)]">
          <Loader2 size={16} className="animate-spin text-emerald-600" />
          กำลังตรวจสอบการเชื่อมต่อบอท...
        </div>
      ) : !status ? null : (
        <>
          {/* 4 KPI cards */}
          <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
            <div className="fy-card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">สถานะบอท</span>
                <Bot size={15} className={status.configured ? "text-emerald-500" : "text-rose-500"} />
              </div>
              <p className="mt-1 truncate font-display text-base font-black text-[var(--fy-fg)]">
                {status.configured ? "เชื่อมต่อแล้ว" : "ยังไม่ตั้งค่า"}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--fy-fg-m)]">
                {status.bot?.username ? `@${status.bot.username}` : status.configured ? "ตรวจไม่พบชื่อบอท" : "ต้องตั้งค่าโทเคนบอท"}
              </p>
            </div>

            <div className="fy-card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">แชทที่ผูกไว้</span>
                <Link2 size={15} className="text-sky-500" />
              </div>
              <p className="mt-1 truncate font-mono text-base font-black text-[var(--fy-fg)]">
                {formatNumber(status.chats.total)}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--fy-fg-m)]">
                เปิดแจ้งเตือน {formatNumber(status.chats.notifyOn)} แชท
              </p>
            </div>

            <div className="fy-card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">การเชื่อมต่อ Webhook</span>
                <Webhook size={15} className={status.webhook?.url ? "text-emerald-500" : "text-amber-500"} />
              </div>
              <p className="mt-1 truncate font-display text-base font-black text-[var(--fy-fg)]">
                {status.webhook?.url ? "ตั้งค่าแล้ว" : "ยังไม่ตั้ง"}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--fy-fg-m)]">
                {status.webhookSecretSet ? "มีรหัสลับเชื่อมต่อ" : "ยังไม่ตั้งรหัสลับ"}
              </p>
            </div>

            <div className="fy-card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">รออัปเดต</span>
                <MessageSquare size={15} className="text-violet-500" />
              </div>
              <p className="mt-1 truncate font-mono text-base font-black text-[var(--fy-fg)]">
                {formatNumber(status.webhook?.pending ?? 0)}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--fy-fg-m)]">
                {status.draftsAwaiting > 0 ? `รายการรอตรวจ ${status.draftsAwaiting}` : "คิวว่าง"}
              </p>
            </div>
          </div>

          {!status.configured && (
            <div className="fy-card border-rose-500/35 p-3.5">
              <div className="flex items-start gap-2.5">
                <ShieldAlert size={16} className="mt-0.5 shrink-0 text-rose-500" />
                <div className="min-w-0">
                  <p className="font-display text-xs font-extrabold text-[var(--fy-fg)] sm:text-sm">
                    ยังไม่ได้ตั้งค่าโทเคนบอท Telegram
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--fy-fg-m)]">
                    เพิ่มโทเคนจาก BotFather ในตัวแปรระบบของโปรเจกต์เพื่อเปิดใช้งานบอท (หน้าเว็บร้านและหลังบ้านทำงานได้ตามปกติ)
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Webhook + Test Send */}
          <div className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-2">
            <section className="fy-card p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-300">
                    <Webhook size={15} />
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">การเชื่อมต่อ Webhook</h3>
                    <p className="text-[11px] text-[var(--fy-fg-m)]">รับคำสั่งจากแชท Telegram เข้าเซิร์ฟเวอร์ร้าน</p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    status.webhook?.url
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {status.webhook?.url ? "ออนไลน์" : "ยังไม่ตั้ง"}
                </span>
              </div>

              <dl className="grid gap-1.5 text-xs">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--fy-border)] py-1.5">
                  <dt className="text-[var(--fy-fg-m)]">ลิงก์ปัจจุบัน</dt>
                  <dd className="max-w-[65%] truncate font-mono font-semibold text-[var(--fy-fg)]">
                    {status.webhook?.url || "—"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-[var(--fy-border)] py-1.5">
                  <dt className="text-[var(--fy-fg-m)]">รหัสลับเชื่อมต่อ</dt>
                  <dd className="font-semibold text-[var(--fy-fg)]">
                    {status.webhookSecretSet ? "ตั้งค่าแล้ว" : "ยังไม่ตั้งค่า"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <dt className="text-[var(--fy-fg-m)]">ข้อผิดพลาดล่าสุด</dt>
                  <dd className="max-w-[65%] truncate text-right font-semibold text-[var(--fy-fg)]">
                    {status.webhook?.lastError
                      ? `${status.webhook.lastError} (${formatDateTime(status.webhook.lastErrorAt)})`
                      : "ไม่มี"}
                  </dd>
                </div>
              </dl>

              {isOwner ? (
                <div className="mt-3 grid gap-2 border-t border-[var(--fy-border)] pt-3">
                  <label className="grid gap-1 text-xs font-semibold text-[var(--fy-fg-m)]">
                    ลิงก์ Webhook (HTTPS)
                    <input
                      type="url"
                      value={webhookUrl}
                      onChange={(e) => setWebhookUrl(e.target.value)}
                      placeholder="https://jaguarspk-ops.vercel.app/api/telegram"
                      className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:outline-none focus:ring-2 focus:ring-emerald-500 md:text-sm"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void runAction("webhook", async () => {
                          await staffTelegramSetWebhook({ data: { token, url: webhookUrl.trim() } });
                          await load();
                          return "ตั้งค่า Webhook เรียบร้อย";
                        })
                      }
                      disabled={busy !== null || !webhookUrl.trim()}
                      className="fy-pill-btn !min-h-[44px] !px-4 !text-xs disabled:opacity-50"
                    >
                      {busy === "webhook" ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                      บันทึก Webhook
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          "delete",
                          async () => {
                            await staffTelegramDeleteWebhook({ data: { token } });
                            setWebhookUrl("");
                            await load();
                            return "ลบ Webhook แล้ว";
                          },
                          "remove",
                        )
                      }
                      disabled={busy !== null}
                      className="fy-ghost-btn !min-h-[44px] !px-4 !text-xs text-rose-600 dark:text-rose-300 disabled:opacity-50"
                    >
                      {busy === "delete" ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                      ลบ Webhook
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-3 border-t border-[var(--fy-border)] pt-2.5 text-xs text-[var(--fy-fg-m)]">
                  เฉพาะเจ้าของร้านเท่านั้นที่แก้ไข Webhook ได้
                </p>
              )}
            </section>

            <section className="fy-card flex flex-col justify-between p-4">
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                    <Send size={15} />
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">ทดสอบการส่งข้อความ</h3>
                    <p className="text-[11px] text-[var(--fy-fg-m)]">ส่งข้อความทดสอบไปยังแชทที่เปิดแจ้งเตือนทั้งหมด</p>
                  </div>
                </div>

                <dl className="grid gap-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--fy-border)] py-1.5">
                    <dt className="text-[var(--fy-fg-m)]">ชื่อบอท</dt>
                    <dd className="font-semibold text-[var(--fy-fg)]">{status.bot?.name ?? "—"}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--fy-border)] py-1.5">
                    <dt className="text-[var(--fy-fg-m)]">ชื่อบัญชีบอท</dt>
                    <dd className="font-mono font-semibold text-[var(--fy-fg)]">
                      {status.bot?.username ? `@${status.bot.username}` : "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--fy-border)] py-1.5">
                    <dt className="text-[var(--fy-fg-m)]">การ์ดสรุปสดที่ใช้งาน</dt>
                    <dd className="font-semibold text-[var(--fy-fg)]">{formatNumber(status.liveBoards.count)} การ์ด</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 py-1.5">
                    <dt className="text-[var(--fy-fg-m)]">อัปเดตสดล่าสุด</dt>
                    <dd className="font-semibold text-[var(--fy-fg)]">
                      {status.liveBoards.lastUpdatedAt ? relativeTime(status.liveBoards.lastUpdatedAt) : "—"}
                    </dd>
                  </div>
                </dl>
              </div>

              <button
                type="button"
                onClick={() =>
                  void runAction("test", async () => {
                    const r = await staffTelegramTest({ data: { token } });
                    return `ส่งข้อความทดสอบแล้ว ${r.sent}/${r.total} แชท`;
                  })
                }
                disabled={busy !== null || !status.configured || status.chats.notifyOn === 0}
                className="fy-pill-btn mt-4 !min-h-[44px] w-full !text-xs disabled:opacity-50"
              >
                {busy === "test" ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                ส่งข้อความทดสอบ
              </button>
            </section>
          </div>

          {/* Chats + Automations */}
          <div className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-2">
            <section className="fy-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-300">
                  <Link2 size={15} />
                </span>
                <div>
                  <h3 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">แชทที่ผูกกับบอท</h3>
                  <p className="text-[11px] text-[var(--fy-fg-m)]">พนักงานผูกแชทด้วยคำสั่ง /login &lt;PIN&gt;</p>
                </div>
              </div>
              {status.chats.recent.length === 0 ? (
                <p className="rounded-xl bg-[var(--fy-muted)] px-3 py-6 text-center text-xs text-[var(--fy-fg-m)]">
                  ยังไม่มีแชทที่ผูก พิมพ์ /login &lt;PIN&gt; ในแชทบอทเพื่อเชื่อมต่อ
                </p>
              ) : (
                <ul className="grid gap-2">
                  {status.chats.recent.map((c) => (
                    <li
                      key={c.chatId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[var(--fy-fg)]">{c.name || `แชท ${c.chatId}`}</p>
                        <p className="truncate font-mono text-[10px] text-[var(--fy-fg-m)]">
                          {c.chatId} · ผูกเมื่อ {formatDateTime(c.createdAt)}
                        </p>
                      </div>
                      {isOwner ? (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() =>
                            void runAction(`chat-${c.chatId}`, async () => {
                              const nextNotify = !c.notify;
                              await staffTelegramToggleChat({ data: { token, chatId: c.chatId, notify: nextNotify } });
                              setStatus((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      chats: {
                                        ...prev.chats,
                                        notifyOn: prev.chats.notifyOn + (nextNotify ? 1 : -1),
                                        recent: prev.chats.recent.map((x) =>
                                          x.chatId === c.chatId ? { ...x, notify: nextNotify } : x,
                                        ),
                                      },
                                    }
                                  : prev,
                              );
                              return nextNotify ? "เปิดแจ้งเตือนแชทนี้แล้ว" : "ปิดแจ้งเตือนแชทนี้แล้ว";
                            })
                          }
                          aria-pressed={c.notify}
                          className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50 ${
                            c.notify
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
                          }`}
                        >
                          {busy === `chat-${c.chatId}` ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <span
                              className={`size-2 rounded-full ${c.notify ? "bg-emerald-500" : "bg-slate-400"}`}
                              aria-hidden="true"
                            />
                          )}
                          {c.notify ? "แจ้งเตือน" : "ปิดอยู่"}
                        </button>
                      ) : (
                        <span className="rounded-full bg-[var(--fy-card)] px-2.5 py-1 text-[11px] font-bold text-[var(--fy-fg-m)]">
                          {c.notify ? "แจ้งเตือน" : "ปิดอยู่"}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="fy-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
                  <Zap size={15} />
                </span>
                <div>
                  <h3 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">ทริกเกอร์อัตโนมัติ</h3>
                  <p className="text-[11px] text-[var(--fy-fg-m)]">สถานะจากการเชื่อมต่อและกิจกรรมจริงของระบบ</p>
                </div>
              </div>
              <ul className="grid gap-2">
                {status.automations.map((a) => (
                  <li
                    key={a.id}
                    className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 py-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--fy-fg)]">
                        <span
                          className={`size-2 shrink-0 rounded-full ${a.enabled ? "bg-emerald-500" : "bg-amber-400"}`}
                          aria-hidden="true"
                        />
                        {a.label}
                      </p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          a.enabled
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
                        }`}
                      >
                        {a.enabled ? "ทำงาน" : "รอตั้งค่า"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--fy-fg-m)]">{a.description}</p>
                    <p className="mt-0.5 text-[10px] text-[var(--fy-fg-m)]">ล่าสุด: {relativeTime(a.lastAt)}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Commands */}
          <section className="fy-card p-4">
            <div className="mb-2.5 flex items-center gap-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-[var(--fy-muted)] text-[var(--fy-fg-m)]">
                <Settings2 size={15} />
              </span>
              <div>
                <h3 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">คำสั่งบอทที่ใช้บ่อย</h3>
                <p className="text-[11px] text-[var(--fy-fg-m)]">พิมพ์ในแชท Telegram ที่ผูกไว้</p>
              </div>
            </div>
            <ul className="grid grid-cols-1 min-w-0 gap-1.5 sm:grid-cols-2">
              {BOT_COMMANDS.map((c) => (
                <li
                  key={c.cmd}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 py-2"
                >
                  <code className="shrink-0 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    {c.cmd}
                  </code>
                  <span className="min-w-0 truncate text-[11px] text-[var(--fy-fg-m)]">{c.desc}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function SettingsLogsSubTab({ token }: { token: string }) {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<"all" | LogType>("all");
  const [levelFilter, setLevelFilter] = useState<"all" | LogLevel>("all");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      setEntries(await staffSystemLogs({ data: { token } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดบันทึกระบบไม่สำเร็จ");
      playSfx("error");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<"all" | LogType, number> = {
      all: entries.length,
      order: 0,
      stock: 0,
      stamp: 0,
      ledger: 0,
      shift: 0,
      bot: 0,
    };
    for (const e of entries) c[e.type] += 1;
    return c;
  }, [entries]);

  const issues = useMemo(() => entries.filter((e) => e.level !== "info").length, [entries]);
  const errors = useMemo(() => entries.filter((e) => e.level === "error").length, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (typeFilter !== "all" && e.type !== typeFilter) return false;
      if (levelFilter !== "all" && e.level !== levelFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.detail.toLowerCase().includes(q) ||
        (e.actor ?? "").toLowerCase().includes(q)
      );
    });
  }, [entries, typeFilter, levelFilter, query]);

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" id="settings-logs-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-extrabold text-[var(--fy-fg)] sm:text-base">
            บันทึกระบบ &amp; ประวัติการทำงาน
          </h2>
          <p className="text-xs text-[var(--fy-fg-m)]">
            กิจกรรมล่าสุดจากออเดอร์ สต๊อก แต้ม บัญชี ปิดกะ และบอท Telegram (สูงสุด 120 รายการ)
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            unlockSfx();
            playSfx("tap");
            void load();
          }}
          disabled={loading}
          className="fy-ghost-btn !min-h-[44px] !px-3.5 !text-xs"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> รีเฟรชบันทึก
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-200"
        >
          <TriangleAlert size={15} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 KPI cards */}
      <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        <div className="fy-card p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">กิจกรรมที่บันทึก</span>
            <ScrollText size={15} className="text-emerald-500" />
          </div>
          <p className="mt-1 truncate font-mono text-base font-black text-[var(--fy-fg)]">
            {formatNumber(entries.length)}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-[var(--fy-fg-m)]">120 รายการล่าสุด</p>
        </div>
        <div className="fy-card p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">ต้องตรวจสอบ</span>
            <TriangleAlert size={15} className="text-amber-500" />
          </div>
          <p className="mt-1 truncate font-mono text-base font-black text-[var(--fy-fg)]">
            {formatNumber(issues)}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-[var(--fy-fg-m)]">ระดับเตือนและผิดพลาด</p>
        </div>
        <div className="fy-card p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">ข้อผิดพลาด</span>
            <TriangleAlert size={15} className="text-rose-500" />
          </div>
          <p className="mt-1 truncate font-mono text-base font-black text-[var(--fy-fg)]">
            {formatNumber(errors)}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-[var(--fy-fg-m)]">เช่น เงินสดในกะขาด</p>
        </div>
        <div className="fy-card p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">กิจกรรมล่าสุด</span>
            <Bot size={15} className="text-sky-500" />
          </div>
          <p className="mt-1 truncate font-display text-base font-black text-[var(--fy-fg)]">
            {relativeTime(entries[0]?.at)}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-[var(--fy-fg-m)]">
            {entries[0] ? formatDateTime(entries[0].at) : "ยังไม่มีข้อมูล"}
          </p>
        </div>
      </div>

      {/* Filters & Feed */}
      <section className="fy-card p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหากิจกรรม รหัสออเดอร์ หรือพนักงาน..."
              className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-9 pr-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:outline-none focus:ring-2 focus:ring-emerald-500 md:text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "ทั้งหมด" },
                { id: "warn", label: "เตือน" },
                { id: "error", label: "ผิดพลาด" },
              ] as { id: "all" | LogLevel; label: string }[]
            ).map((l) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={levelFilter === l.id}
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setLevelFilter(l.id);
                }}
                className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold transition ${
                  levelFilter === l.id
                    ? "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: "ทั้งหมด" },
              { id: "order", label: LOG_TYPE_META.order.label },
              { id: "stock", label: LOG_TYPE_META.stock.label },
              { id: "stamp", label: LOG_TYPE_META.stamp.label },
              { id: "ledger", label: LOG_TYPE_META.ledger.label },
              { id: "shift", label: LOG_TYPE_META.shift.label },
              { id: "bot", label: LOG_TYPE_META.bot.label },
            ] as { id: "all" | LogType; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={typeFilter === t.id}
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setTypeFilter(t.id);
              }}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                typeFilter === t.id
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg)]"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                  typeFilter === t.id ? "bg-white/20 text-white" : "bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
                }`}
              >
                {counts[t.id]}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-3">
          {loading && entries.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--fy-fg-m)]">
              <Loader2 size={16} className="animate-spin text-emerald-600" />
              กำลังโหลดบันทึกระบบ...
            </div>
          ) : filtered.length === 0 ? (
            <p className="rounded-xl bg-[var(--fy-muted)] px-3 py-8 text-center text-xs text-[var(--fy-fg-m)]">
              {query || typeFilter !== "all" || levelFilter !== "all"
                ? "ไม่พบรายการบันทึกตามเงื่อนไขที่เลือก"
                : "ยังไม่มีบันทึกกิจกรรมในระบบ"}
            </p>
          ) : (
            <ul className="grid grid-cols-1 min-w-0 max-h-[540px] gap-2 overflow-y-auto pr-0.5">
              {filtered.map((e) => {
                const meta = LOG_TYPE_META[e.type];
                const Icon = meta.icon;
                const border =
                  e.level === "error"
                    ? "border-l-rose-500"
                    : e.level === "warn"
                      ? "border-l-amber-500"
                      : "border-l-emerald-500/40";
                return (
                  <li
                    key={e.id}
                    className={`flex items-start gap-2.5 rounded-xl border border-[var(--fy-border)] border-l-2 ${border} bg-[var(--fy-muted)] px-3 py-2.5`}
                  >
                    <span className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg ${meta.cls}`}>
                      <Icon size={13} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="min-w-0 truncate text-xs font-bold text-[var(--fy-fg)]">{e.title}</p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            e.level === "error"
                              ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                              : e.level === "warn"
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
                          }`}
                        >
                          {e.level === "error" ? "ผิดพลาด" : e.level === "warn" ? "เตือน" : meta.label}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-[var(--fy-fg-m)]">{e.detail}</p>
                      <p className="mt-0.5 text-[10px] text-[var(--fy-fg-m)]">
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
      </section>
    </div>
  );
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
  const resolved = resolveStaffView(activeView);
  const canonicalView: OwnerView = resolved.view;

  const [stockTab, setStockTab] = useState<StockSubTab>(
    resolved.view === "stock" && resolved.subTab === "menu" ? "menu" : "stock",
  );
  const [ledgerTab, setLedgerTab] = useState<LedgerSubTab>(
    resolved.view === "ledger" && (resolved.subTab === "vault" || resolved.subTab === "shift")
      ? resolved.subTab
      : "ledger",
  );
  const [settingsTab, setSettingsTab] = useState<SettingsSubTab>("general");
  const skipNextViewSyncRef = useRef(false);

  useEffect(() => {
    if (skipNextViewSyncRef.current) {
      skipNextViewSyncRef.current = false;
      return;
    }
    const r = resolveStaffView(activeView);
    if (r.view === "stock") {
      setStockTab(r.subTab === "menu" ? "menu" : "stock");
    } else if (r.view === "ledger") {
      setLedgerTab(r.subTab === "vault" || r.subTab === "shift" ? r.subTab : "ledger");
    }
  }, [activeView]);

  const handleSelectStockTab = (next: StockSubTab) => {
    setStockTab(next);
    if (activeView === "menu" && next !== "menu") {
      skipNextViewSyncRef.current = true;
      onViewChange("stock");
    }
  };

  const handleSelectLedgerTab = (next: LedgerSubTab) => {
    setLedgerTab(next);
    if ((activeView === "vault" || activeView === "shift") && activeView !== next) {
      skipNextViewSyncRef.current = true;
      onViewChange("ledger");
    }
  };

  const [sfxMuted, toggleSfxMuted] = useSfxMuted();
  useEffect(() => {
    unlockSfx();
  }, []);

  const handleToggleSound = useCallback(() => {
    const willUnmute = sfxMuted;
    toggleSfxMuted();
    setToast({
      msg: willUnmute ? "เปิดเสียงเอฟเฟกต์และแจ้งเตือนออเดอร์แล้ว" : "ปิดเสียงเอฟเฟกต์และแจ้งเตือนแล้ว",
    });
  }, [sfxMuted, toggleSfxMuted, setToast]);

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
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [dash, setDash] = useState<StaffDashboardData | null>(null);
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<{
    code: string;
    total: string;
    area: string;
    note: string;
    status: OrderStatus;
  } | null>(null);
  const seenOrderIds = useRef<Set<string> | null>(null);
  const lastFetchRef = useRef<number>(0);
  const inFlightRef = useRef(false);
  const reqSeqRef = useRef(0);

  const loadData = useCallback(
    async (silent = false) => {
      if (silent && inFlightRef.current) return;
      const seq = ++reqSeqRef.current;
      inFlightRef.current = true;
      if (!silent) setLoading(true);
      try {
        const [d, o] = await Promise.all([
          staffDashboard({ data: { token } }),
          staffListOrders({ data: { token } }),
        ]);
        if (seq !== reqSeqRef.current) return;
        lastFetchRef.current = Date.now();
        const incoming = o.filter((x) => x.status === "received");
        if (seenOrderIds.current) {
          const fresh = incoming.filter((x) => !seenOrderIds.current!.has(x.orderCode));
          if (fresh.length > 0) {
            playSfx("newOrder");
            setToast({ msg: `ออเดอร์ใหม่เข้า! ${fresh[0].orderCode} (฿${fresh[0].total})` });
          }
        }
        seenOrderIds.current = new Set(incoming.map((x) => x.orderCode));
        if (d) setDash(d);
        setOrders(o);
      } catch (e) {
        if (seq !== reqSeqRef.current) return;
        if (!silent) onError(e);
      } finally {
        if (seq === reqSeqRef.current) inFlightRef.current = false;
        if (!silent) setLoading(false);
      }
    },
    [token, onError, setToast],
  );

  // Visibility-aware 15s polling + instant refresh on tab return if >10s elapsed
  useEffect(() => {
    void loadData(false);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadData(true);
      }
    }, 15_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFetchRef.current > 10_000) {
        void loadData(true);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadData]);

  const exportSalesCsv = () => {
    unlockSfx();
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
    // Caller (JaguarOwnerExecutive #dash-export-csv) already triggers playSfx("save")
    setToast({ msg: `ส่งออกไฟล์ CSV (${orders.length} รายการ) แล้ว` });
  };

  const setOrderStatus = async (orderCode: string, status: OrderStatus) => {
    unlockSfx();
    setBusyCode(orderCode);
    try {
      const updated = await staffUpdateOrderStatus({
        data: { token, orderCode, status, staffLabel: staffName },
      });
      setOrders((prev) => prev.map((o) => (o.orderCode === orderCode ? updated : o)));
      playSfx(status === "delivered" ? "cashier" : status === "cancelled" ? "remove" : "stamp");
      setToast({ msg: `${orderCode} → ${STATUS_LABEL[status]}` });
      staffDashboard({ data: { token } })
        .then(setDash)
        .catch(() => {
          /* best-effort KPI refresh; next 15s poll resyncs */
        });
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
    <div
      className={`fy-root ${theme === "dark" ? "fy-dark" : ""} min-h-dvh !rounded-none !border-0 md:min-h-0 md:!rounded-[1.35rem] md:!border overflow-x-clip`}
      style={{ "--fy-a": accent } as CSSProperties}
      id="owner-dashboard"
    >
      <StaffLayout
        isOwner={isOwner}
        activeView={canonicalView}
        onViewChange={onViewChange}
        staffName={staffName}
        shiftRunning
        search={search}
        onSearchChange={setSearch}
        loading={loading}
        onRefresh={() => void loadData()}
        soundOn={!sfxMuted}
        onToggleSound={handleToggleSound}
        theme={theme}
        onToggleTheme={() =>
          setTheme((t) => {
            const next = t === "dark" ? "light" : "dark";
            try {
              localStorage.setItem("jg-pos-theme", next);
            } catch {
              // Ignore storage quota errors
            }
            return next;
          })
        }
        activeOrders={activeOrders}
        todayRevenue={dash?.todayRevenue}
        todayStamps={dash?.todayStamps}
        onLogout={onLogout}
      >
        {/* Live Incoming Order Sticky Alert Banner (1-Tap Accept from any tab) */}
        {canonicalView !== "orders" &&
          (() => {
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
                    <img
                      src="/brand/staff/nav-png/orders.png"
                      alt=""
                      aria-hidden="true"
                      width={24}
                      height={24}
                      decoding="async"
                      className="relative size-6 object-contain"
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-xs font-black text-amber-300 sm:text-sm">
                      <span>ออเดอร์ใหม่รอรับ {receivedOrders.length} บิล</span>
                      <span className="rounded-md bg-amber-400/20 px-1.5 py-0.5 font-mono text-[11px] text-amber-200">
                        {first.orderCode}
                      </span>
                    </p>
                    <p className="truncate text-[11px] text-emerald-100/90">
                      ฿{first.total.toLocaleString("th-TH")} ·{" "}
                      {first.items.map((i) => `${i.name} ×${i.qty}`).join(", ")}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyCode === first.orderCode}
                    onClick={() => void setOrderStatus(first.orderCode, "delivering")}
                    id="incoming-banner-accept"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-3.5 text-xs font-black text-zinc-950 shadow transition active:scale-95 disabled:opacity-60"
                  >
                    <Bike size={14} /> ออกส่งเลย
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      onViewChange("orders");
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
                  >
                    ดูบิล
                  </button>
                </div>
              </div>
            );
          })()}

        {/* Lazy-Loaded Consolidated 7-Workspace View Switcher */}
        <Suspense
          fallback={
            <div
              role="status"
              aria-busy="true"
              aria-label="กำลังโหลดหน้าจอทำงาน"
              className="flex justify-center py-12 text-[var(--fy-fg-m)]"
            >
              <Loader2 className="animate-spin" />
            </div>
          }
        >
          <div className="min-w-0">
            {/* 1. POS */}
            {canonicalView === "pos" && (
              <JaguarPosCounter
                token={token}
                staffName={staffName}
                search={deferredSearch}
                recentOrders={orders}
                onSaleRecorded={() => void loadData()}
                onError={onError}
                setToast={setToast}
                onGoStamp={onPickMember}
              />
            )}

            {/* 2. Orders */}
            {canonicalView === "orders" && (
              <div className="grid min-w-0 grid-cols-1 gap-3.5" id="staff-orders-panel">
                <MedallionSectionHeader
                  icon="/brand/staff/nav-png/orders.png"
                  title="รายการออเดอร์ & จัดส่ง"
                  subtitle="JAGUAR SPK · ออเดอร์สด 24 ชม."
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
                        <img
                          src="/brand/pos/pos-pay-cash-2026.webp"
                          alt=""
                          aria-hidden="true"
                          width={32}
                          height={32}
                          decoding="async"
                          className="size-8 shrink-0 object-contain"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[10px] font-bold text-[var(--fy-fg-m)]">เงินสด</p>
                          <p className="truncate font-mono text-sm font-black text-emerald-600 dark:text-emerald-400 sm:text-base">
                            ฿{cashSum.toLocaleString("th-TH")}
                          </p>
                        </div>
                      </div>
                      <div className="fy-card flex items-center gap-2 p-2.5 sm:p-3">
                        <img
                          src="/brand/pos/pos-pay-qr-2026.webp"
                          alt=""
                          aria-hidden="true"
                          width={32}
                          height={32}
                          decoding="async"
                          className="size-8 shrink-0 object-contain"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[10px] font-bold text-[var(--fy-fg-m)]">โอน / QR</p>
                          <p className="truncate font-mono text-sm font-black text-sky-600 dark:text-sky-400 sm:text-base">
                            ฿{qrSum.toLocaleString("th-TH")}
                          </p>
                        </div>
                      </div>
                      <div className="fy-card flex items-center gap-2 p-2.5 sm:p-3">
                        <img
                          src="/brand/pos/pos-total-2026.webp"
                          alt=""
                          aria-hidden="true"
                          width={32}
                          height={32}
                          decoding="async"
                          className="size-8 shrink-0 object-contain"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[10px] font-bold text-[var(--fy-fg-m)]">
                            รวม ({nonCancelled.length})
                          </p>
                          <p className="truncate font-mono text-sm font-black text-[var(--fy-fg)] sm:text-base">
                            ฿{totalSum.toLocaleString("th-TH")}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* 1-Row Raster Order Filter Bar + Refresh */}
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 snap-x gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {(
                      [
                        { id: "all", label: "ทั้งหมด", img: "/brand/pos/pos-cat-all.webp" },
                        { id: "cash", label: "เงินสด", img: "/brand/pos/pos-pay-cash-2026.webp" },
                        { id: "qr", label: "โอน/QR", img: "/brand/pos/pos-pay-qr-2026.webp" },
                        { id: "bottle", label: "น้ำ 1 ลิตร", img: "/brand/pos/pos-cat-bottle.webp" },
                        { id: "flower", label: "ดอก", img: "/brand/pos/pos-cat-flower.webp" },
                        { id: "smoke", label: "บุหรี่", img: "/brand/pos/pos-cat-smoke.webp" },
                      ] as const
                    ).map((f) => {
                      const on = orderFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            unlockSfx();
                            playSfx("tap");
                            setOrderFilter(f.id);
                          }}
                          className={`inline-flex min-h-[44px] shrink-0 snap-start items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition ${
                            on
                              ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                              : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg)] hover:bg-[var(--fy-muted)]"
                          }`}
                        >
                          <img
                            src={f.img}
                            alt=""
                            aria-hidden="true"
                            width={18}
                            height={18}
                            decoding="async"
                            className="size-4.5 shrink-0 object-contain"
                          />
                          <span>{f.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    aria-label="รีเฟรชรายการออเดอร์"
                    className="fy-ghost-btn shrink-0 !min-h-[44px] !min-w-[44px] !px-3 !text-xs"
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      void loadData();
                    }}
                    disabled={loading}
                    id="staff-orders-refresh"
                  >
                    <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
                  </button>
                </div>

                {/* Order Card Grid */}
                {loading && orders.length === 0 ? (
                  <div className="flex justify-center py-10 text-[var(--fy-fg-m)]">
                    <Loader2 className="animate-spin" />
                  </div>
                ) : filteredOrders.filter((o) => o.status !== "cancelled").length === 0 ? (
                  <div className="fy-card p-10 text-center text-sm text-[var(--fy-fg-m)]">
                    ยังไม่มีรายการออเดอร์ในขณะนี้
                  </div>
                ) : (
                  <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
                        const hasSmoke = /smoke|บุหรี่|กรองทิพย์|สายฝน|vess|texas|มาร์ลโบโร|marlboro|lm|winston/.test(names);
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
                                  img: "/brand/menu/smoke-krongthip.webp",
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
                          ? {
                              label: "โอน/QR",
                              img: "/brand/pos/pos-pay-qr-2026.webp",
                              cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
                            }
                          : /เงินสด|cash/i.test(areaStr)
                            ? {
                                label: "เงินสด",
                                img: "/brand/pos/pos-pay-cash-2026.webp",
                                cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                              }
                            : {
                                label: "ส่งดึก",
                                img: "/brand/staff/nav-png/orders.png",
                                cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
                              };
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
                              {/* Top Row */}
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <span
                                    className={`grid size-11 shrink-0 place-items-center overflow-hidden rounded-2xl p-1 ${catStyle.box}`}
                                  >
                                    <img
                                      src={catStyle.img}
                                      alt=""
                                      aria-hidden="true"
                                      width={36}
                                      height={36}
                                      decoding="async"
                                      className="size-9 rounded-lg object-contain"
                                    />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono text-xs font-black text-[var(--fy-fg)]">
                                        JSPK-{orderIdx + 1}
                                      </span>
                                      <span
                                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${payBadge.cls}`}
                                      >
                                        <img
                                          src={payBadge.img}
                                          alt=""
                                          aria-hidden="true"
                                          width={14}
                                          height={14}
                                          decoding="async"
                                          className="size-3.5 shrink-0 object-contain"
                                        />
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
                                      onClick={() => {
                                        unlockSfx();
                                        playSfx("tap");
                                        setEditingOrder(
                                          isEditingThis
                                            ? null
                                            : {
                                                code: o.orderCode,
                                                total: String(o.total),
                                                area: o.area ?? "",
                                                note: o.note ?? "",
                                                status: o.status,
                                              },
                                        );
                                      }}
                                      className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !p-0"
                                      aria-label={`แก้ไขบิล ${o.orderCode}`}
                                      id={`order-edit-btn-${o.orderCode}`}
                                    >
                                      <Pencil size={15} />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* 3-Step Order Status Stepper */}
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

                              {/* Items List */}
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
                                        <img
                                          src={miniImg}
                                          alt=""
                                          aria-hidden="true"
                                          width={16}
                                          height={16}
                                          decoding="async"
                                          className="size-4 shrink-0 object-contain"
                                        />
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

                            {/* Inline Edit Form (Owner Only) — with status selector & stock restore */}
                            {isOwner && isEditingThis && editingOrder && (
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  unlockSfx();
                                  setBusyCode(o.orderCode);
                                  try {
                                    const updated = await staffUpdateOrder({
                                      data: {
                                        token,
                                        orderCode: o.orderCode,
                                        total: Math.max(0, Number(editingOrder.total) || 0),
                                        area: editingOrder.area.trim() || null,
                                        note: editingOrder.note.trim() || null,
                                        status: editingOrder.status,
                                        staffLabel: staffName || undefined,
                                      },
                                    });
                                    setOrders((prev) =>
                                      prev.map((x) => (x.orderCode === updated.orderCode ? updated : x)),
                                    );
                                    playSfx(editingOrder.status === "cancelled" ? "remove" : "save");
                                    setEditingOrder(null);
                                    setToast({
                                      msg:
                                        editingOrder.status === "cancelled"
                                          ? `ยกเลิกบิล ${o.orderCode} และคืนสต๊อกเรียบร้อย`
                                          : `บันทึกการแก้ไขบิล ${o.orderCode} แล้ว`,
                                    });
                                    void loadData(true);
                                  } catch (err) {
                                    onError(err);
                                  } finally {
                                    setBusyCode(null);
                                  }
                                }}
                                className="mt-3 grid gap-2.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[var(--fy-fg)]">แก้ไขบิล {o.orderCode}</span>
                                  <button
                                    type="button"
                                    aria-label="ปิดฟอร์มแก้ไข"
                                    onClick={() => {
                                      unlockSfx();
                                      playSfx("tap");
                                      setEditingOrder(null);
                                    }}
                                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                                  >
                                    <X size={16} />
                                  </button>
                                </div>

                                <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                  สถานะออเดอร์
                                  <select
                                    name="status"
                                    aria-label="สถานะออเดอร์"
                                    value={editingOrder.status}
                                    onChange={(e) =>
                                      setEditingOrder({ ...editingOrder, status: e.target.value as OrderStatus })
                                    }
                                    className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 text-base font-bold text-[var(--fy-fg)] md:text-sm"
                                  >
                                    <option value="received">รับออเดอร์</option>
                                    <option value="delivering">กำลังส่ง</option>
                                    <option value="delivered">ส่งถึงแล้ว</option>
                                    <option value="cancelled">ยกเลิก (คืนสต๊อก)</option>
                                  </select>
                                </label>

                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                    ยอดสุทธิ (฿)
                                    <input
                                      name="total"
                                      type="number"
                                      min={0}
                                      value={editingOrder.total}
                                      onChange={(e) => setEditingOrder({ ...editingOrder, total: e.target.value })}
                                      className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 font-mono text-base font-bold text-[var(--fy-fg)] md:text-sm"
                                    />
                                  </label>
                                  <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                    ช่องทาง/โซนส่ง
                                    <input
                                      name="area"
                                      type="text"
                                      value={editingOrder.area}
                                      onChange={(e) => setEditingOrder({ ...editingOrder, area: e.target.value })}
                                      className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 text-base text-[var(--fy-fg)] md:text-sm"
                                    />
                                  </label>
                                </div>
                                <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                  หมายเหตุ
                                  <input
                                    name="note"
                                    type="text"
                                    placeholder="หมายเหตุ..."
                                    value={editingOrder.note}
                                    onChange={(e) => setEditingOrder({ ...editingOrder, note: e.target.value })}
                                    className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 text-base text-[var(--fy-fg)] md:text-sm"
                                  />
                                </label>
                                <button type="submit" disabled={isBusy} className="fy-pill-btn !min-h-[44px] !text-sm">
                                  {isBusy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                  บันทึกบิล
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
                                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 text-xs font-extrabold text-white shadow-xs transition hover:from-amber-600 hover:to-orange-600 active:scale-95 disabled:opacity-50"
                                      disabled={isBusy}
                                      onClick={() => void setOrderStatus(o.orderCode, "delivering")}
                                      id={`order-ship-${o.orderCode}`}
                                    >
                                      {isBusy ? <Loader2 size={14} className="animate-spin" /> : <Bike size={14} />}
                                      ออกส่ง
                                    </button>
                                  )}
                                  {o.status === "delivering" && (
                                    <button
                                      type="button"
                                      className="fy-pill-btn !min-h-[44px] !px-3.5 !text-xs"
                                      disabled={isBusy}
                                      onClick={() => void setOrderStatus(o.orderCode, "delivered")}
                                      id={`order-done-${o.orderCode}`}
                                    >
                                      {isBusy ? (
                                        <Loader2 size={14} className="animate-spin" />
                                      ) : (
                                        <CheckCircle2 size={14} />
                                      )}
                                      ส่งสำเร็จ
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !p-0 text-rose-600"
                                    disabled={isBusy}
                                    onClick={() => void setOrderStatus(o.orderCode, "cancelled")}
                                    aria-label="ยกเลิกออเดอร์"
                                  >
                                    <XCircle size={16} />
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

            {/* 3. Stamp / Members — rendered directly (StaffMemberConsole renders its own MedallionSectionHeader) */}
            {canonicalView === "stamp" && stampConsole}

            {/* 4. Dashboard / Executive Analytics (M4 wired with token, setToast, onError) */}
            {canonicalView === "dash" && (
              <JaguarOwnerExecutive
                isOwner={isOwner}
                dash={dash}
                orders={orders}
                completionPct={completionPct}
                maxBar={maxBar}
                onViewChange={onViewChange}
                onPickMember={onPickMember}
                onExportCsv={exportSalesCsv}
                token={token}
                setToast={setToast}
                onError={onError}
                onEditOrder={
                  isOwner
                    ? async (payload) => {
                        if (!payload.item.orderCode) return;
                        unlockSfx();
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
                          playSfx("save");
                          setToast({ msg: `แก้ไขบิล ${updated.orderCode} แล้ว` });
                          void loadData(true);
                        } catch (e) {
                          onError(e);
                          throw e;
                        }
                      }
                    : undefined
                }
              />
            )}

            {/* 5. Consolidated Stock & Menu Workspace */}
            {canonicalView === "stock" && (
              <div className="grid min-w-0 grid-cols-1 gap-3.5" id="staff-stock-panel">
                <MedallionSectionHeader
                  icon={stockTab === "menu" ? "/brand/staff/nav-png/menu.png" : "/brand/staff/nav-png/stock.png"}
                  title={stockTab === "menu" ? "จัดการเมนู & ราคา" : "คลังสินค้า & สต๊อก"}
                  subtitle="JAGUAR SPK · สินค้า คลัง และราคาหน้าร้าน"
                  badge={stockTab === "menu" ? (isOwner ? "แก้ไขได้ (เจ้าของ)" : "ดูอย่างเดียว") : "สต๊อกสด"}
                />
                <SubTabBar<StockSubTab>
                  ariaLabel="หมวดสินค้าและคลัง"
                  value={stockTab}
                  onChange={handleSelectStockTab}
                  options={[
                    { id: "stock", label: "คลังสต๊อก & นับของ", img: "/brand/staff/nav-png/stock.png" },
                    { id: "menu", label: "เมนู & ราคา", img: "/brand/staff/nav-png/menu.png" },
                  ]}
                />
                {stockTab === "stock" ? (
                  <StaffStockPanel
                    token={token}
                    staffName={staffName}
                    search={search}
                    canEdit={isOwner}
                    onError={onError}
                    setToast={setToast}
                  />
                ) : (
                  <StaffMenuPanel token={token} canEdit={isOwner} onError={onError} setToast={setToast} />
                )}
              </div>
            )}

            {/* 6. Consolidated Finance & Shift Workspace */}
            {canonicalView === "ledger" && (
              <div className="grid min-w-0 grid-cols-1 gap-3.5" id="staff-ledger-panel">
                <SubTabBar<LedgerSubTab>
                  ariaLabel="หมวดการเงินและปิดกะ"
                  value={ledgerTab}
                  onChange={handleSelectLedgerTab}
                  options={[
                    { id: "ledger", label: "บัญชีรับ-จ่าย", img: "/brand/staff/nav-png/ledger.png" },
                    { id: "vault", label: "ตู้เซฟโอนเก็บกำไร", img: "/brand/staff/nav-png/vault.png" },
                    { id: "shift", label: "สรุปปิดกะ VIP", img: "/brand/staff/nav-png/shift.png" },
                  ]}
                />
                {ledgerTab === "ledger" && (
                  <div className="grid min-w-0 grid-cols-1 gap-3.5">
                    <MedallionSectionHeader
                      icon="/brand/staff/nav-png/ledger.png"
                      title="บัญชีรายรับ-รายจ่าย"
                      subtitle="JAGUAR SPK · บัญชีร้านอัปเดตสด"
                      badge="อัปเดตสด"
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
                {ledgerTab === "vault" && (
                  <div className="grid min-w-0 grid-cols-1 gap-3.5">
                    <MedallionSectionHeader
                      icon="/brand/staff/nav-png/vault.png"
                      title="ตู้เซฟ & โอนเก็บกำไร"
                      subtitle="JAGUAR SPK · เงินเก็บกำไรเจ้าของร้าน"
                      badge="เฉพาะเจ้าของ"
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
                {ledgerTab === "shift" && (
                  <JaguarShiftClose
                    token={token}
                    staffName={staffName}
                    onError={onError}
                    setToast={setToast}
                  />
                )}
              </div>
            )}

            {/* 7. Consolidated Settings & System Workspace */}
            {canonicalView === "settings" && (
              <div className="grid min-w-0 grid-cols-1 gap-4" id="staff-settings-panel">
                <MedallionSectionHeader
                  icon="/brand/staff/nav-png/settings.png"
                  title="ตั้งค่าระบบ & โทนสี"
                  subtitle="JAGUAR SPK · หน้าจอ โทนสี บอท และบันทึกระบบ"
                  badge="บันทึกอัตโนมัติ"
                />
                <SubTabBar<SettingsSubTab>
                  ariaLabel="หมวดตั้งค่าระบบ"
                  value={settingsTab}
                  onChange={setSettingsTab}
                  options={[
                    { id: "general", label: "ทั่วไป / โทนสี", img: "/brand/staff/nav-png/settings.png" },
                    { id: "bot", label: "บอท Telegram", img: "/brand/v4/png/128/spark-bonus.png" },
                    { id: "logs", label: "บันทึกระบบ", img: "/brand/v4/png/128/shield-pin.png" },
                  ]}
                />

                {settingsTab === "general" && (
                  <div className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-[1.25fr_1fr]">
                    <section className="fy-card p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[var(--fy-fg)]">
                          <Palette size={16} className="text-[var(--fy-700)]" /> โทนสีตามหลักจิตวิทยาการทำงาน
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
                                unlockSfx();
                                playSfx("tap");
                                setAccent(a.hex);
                                try {
                                  localStorage.setItem("jg-pos-accent", a.hex);
                                } catch {
                                  // Ignore storage quota errors
                                }
                                setToast({ msg: `เปลี่ยนโทนจิตวิทยาสี: ${a.name}` });
                              }}
                              id={`accent-preset-${a.hex.slice(1)}`}
                              className={`flex min-h-[44px] items-center gap-3 rounded-2xl border p-3 text-left transition ${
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

                      <div className="mt-4 grid grid-cols-1 gap-2 border-t border-[var(--fy-border)] pt-3.5 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => {
                            unlockSfx();
                            playSfx("tap");
                            setTheme("light");
                            try {
                              localStorage.setItem("jg-pos-theme", "light");
                            } catch {
                              // Ignore storage quota errors
                            }
                          }}
                          className={
                            theme === "light"
                              ? "fy-pill-btn !min-h-[44px] w-full"
                              : "fy-ghost-btn !min-h-[44px] w-full"
                          }
                          id="settings-theme-light"
                        >
                          <Sun size={14} /> โหมดสว่าง (ตื่นตัวกลางวัน)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            unlockSfx();
                            playSfx("tap");
                            setTheme("dark");
                            try {
                              localStorage.setItem("jg-pos-theme", "dark");
                            } catch {
                              // Ignore storage quota errors
                            }
                          }}
                          className={
                            theme === "dark"
                              ? "fy-pill-btn !min-h-[44px] w-full"
                              : "fy-ghost-btn !min-h-[44px] w-full"
                          }
                          id="settings-theme-dark"
                        >
                          <Moon size={14} /> โหมดมืด (ถนอมสายตากะดึก)
                        </button>
                      </div>
                    </section>

                    <div className="grid grid-cols-1 min-w-0 content-start gap-4">
                      {/* Unified Audio & Transaction SFX Control Card */}
                      <section className="fy-card p-4 sm:p-5">
                        <p className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[var(--fy-fg)]">
                          {sfxMuted ? (
                            <VolumeX size={16} className="text-rose-500" />
                          ) : (
                            <Volume2 size={16} className="text-emerald-600 dark:text-emerald-400" />
                          )}
                          เสียงเอฟเฟกต์ &amp; แจ้งเตือนทำรายการ
                        </p>
                        <p className="mt-1 text-xs text-[var(--fy-fg-m)]">
                          ซิงก์สถานะเสียงร่วมกันทั้งหน้าร้าน หลังบ้าน และศูนย์จัดการร้าน
                        </p>
                        <div className="mt-3 grid gap-2">
                          <button
                            id="settings-sfx-toggle"
                            type="button"
                            role="switch"
                            aria-checked={!sfxMuted}
                            onClick={handleToggleSound}
                            className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-extrabold transition ${
                              sfxMuted
                                ? "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]"
                                : "border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            }`}
                          >
                            <span className="inline-flex items-center gap-2">
                              {sfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                              <span>
                                {sfxMuted
                                  ? "เสียงเอฟเฟกต์: ปิดเสียงอยู่ (แตะเพื่อเปิด)"
                                  : "เสียงเอฟเฟกต์: เปิดเสียงอยู่ (แตะเพื่อปิด)"}
                              </span>
                            </span>
                            <span
                              className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition ${
                                sfxMuted ? "bg-slate-400/50" : "bg-emerald-500"
                              }`}
                            >
                              <span
                                className={`size-5 rounded-full bg-white shadow transition-transform ${
                                  sfxMuted ? "translate-x-0" : "translate-x-5"
                                }`}
                              />
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              unlockSfx();
                              playSfx("newOrder");
                            }}
                            disabled={sfxMuted}
                            className="fy-ghost-btn !min-h-[44px] w-full !text-xs disabled:opacity-50"
                          >
                            <Volume2 size={14} /> ทดสอบเสียงออเดอร์ใหม่
                          </button>
                        </div>
                      </section>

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
                            className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] md:text-sm"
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
                            <span>
                              <b>เขียวมรกต:</b> น้ำสมุนไพร 1 ลิตร · ยอดขายสด · ความสดชื่น
                            </span>
                          </li>
                          <li className="flex items-center gap-2.5 rounded-xl bg-purple-500/10 px-3 py-2 text-purple-800 dark:text-purple-300">
                            <span className="size-2.5 shrink-0 rounded-full bg-purple-500" />
                            <span>
                              <b>ม่วงอเมทิสต์:</b> ดอกกัญชาคัดเกรด · ผ่อนคลายพรีเมียม
                            </span>
                          </li>
                          <li className="flex items-center gap-2.5 rounded-xl bg-sky-500/10 px-3 py-2 text-sky-800 dark:text-sky-300">
                            <span className="size-2.5 shrink-0 rounded-full bg-sky-500" />
                            <span>
                              <b>ฟ้าคูลมิ้นต์:</b> บุหรี่ซอง · โอน QR · กำลังจัดส่ง
                            </span>
                          </li>
                          <li className="flex items-center gap-2.5 rounded-xl bg-amber-500/10 px-3 py-2 text-amber-800 dark:text-amber-300">
                            <span className="size-2.5 shrink-0 rounded-full bg-amber-500" />
                            <span>
                              <b>ส้มทองอำพัน:</b> ออเดอร์ด่วน · โปรคอมโบ · ตู้เซฟกำไร
                            </span>
                          </li>
                        </ul>
                      </section>
                    </div>
                  </div>
                )}

                {settingsTab === "bot" && (
                  <SettingsBotSubTab token={token} isOwner={isOwner} setToast={setToast} onError={onError} />
                )}

                {settingsTab === "logs" && <SettingsLogsSubTab token={token} />}
              </div>
            )}
          </div>
        </Suspense>
      </StaffLayout>
    </div>
  );
}
