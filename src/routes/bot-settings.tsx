import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Bot,
  CheckCircle2,
  Link2,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Settings2,
  ShieldAlert,
  Trash2,
  Webhook,
  Zap,
} from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import {
  AdminCard,
  EmptyState,
  InlineError,
  KeyValue,
  PageHeader,
  Pill,
  Spinner,
  StatCard,
  StatusDot,
  formatDateTime,
  formatNumber,
  relativeTime,
} from "@/components/admin/admin-ui";
import { readStaffSession } from "@/components/staff-gate";
import {
  staffBotStatus,
  staffTelegramDeleteWebhook,
  staffTelegramSetWebhook,
  staffTelegramTest,
  staffTelegramToggleChat,
  type BotStatus,
} from "@/lib/admin-api";
import { playSfx, unlockSfx } from "@/lib/sfx";

export const Route = createFileRoute("/bot-settings")({
  head: () => ({ meta: [{ title: "ตั้งค่าบอท Telegram · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: BotSettingsPage,
});

const COMMANDS = [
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

function BotSettingsPage() {
  const session = readStaffSession();
  const token = session?.token ?? "";
  const isOwner = session?.role === "owner" || session?.token?.startsWith("owner.");

  const [status, setStatus] = useState<BotStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; msg: string } | null>(null);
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
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (key: string, fn: () => Promise<string>, sfxKind: "save" | "remove" = "save") => {
    unlockSfx();
    setBusy(key);
    setNotice(null);
    try {
      const msg = await fn();
      playSfx(sfxKind);
      setNotice({ ok: true, msg });
    } catch (e) {
      playSfx("error");
      setNotice({ ok: false, msg: e instanceof Error ? e.message : "ดำเนินการไม่สำเร็จ" });
    } finally {
      setBusy(null);
    }
  };

  const saveWebhook = () =>
    run("webhook", async () => {
      await staffTelegramSetWebhook({ data: { token, url: webhookUrl.trim() } });
      await load();
      return "ตั้งค่า Webhook เรียบร้อย";
    });

  const deleteWebhook = () =>
    run(
      "delete",
      async () => {
        await staffTelegramDeleteWebhook({ data: { token } });
        setWebhookUrl("");
        await load();
        return "ลบ Webhook แล้ว";
      },
      "remove",
    );

  const sendTest = () =>
    run("test", async () => {
      const r = await staffTelegramTest({ data: { token } });
      return `ส่งข้อความทดสอบแล้ว ${r.sent}/${r.total} แชท`;
    });

  const toggleChat = (chatId: string, notify: boolean) =>
    run(`chat-${chatId}`, async () => {
      await staffTelegramToggleChat({ data: { token, chatId, notify } });
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              chats: {
                ...prev.chats,
                notifyOn: prev.chats.notifyOn + (notify ? 1 : -1),
                recent: prev.chats.recent.map((c) => (c.chatId === chatId ? { ...c, notify } : c)),
              },
            }
          : prev,
      );
      return notify ? "เปิดแจ้งเตือนแชทนี้แล้ว" : "ปิดแจ้งเตือนแชทนี้แล้ว";
    });

  return (
    <AdminShell>
      <PageHeader
        kicker="ระบบอัตโนมัติ"
        title="ตั้งค่าบอท Telegram"
        description="จัดการการเชื่อมต่อ Webhook แชทพนักงาน และทริกเกอร์อัตโนมัติของร้าน"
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
      {notice && (
        <div
          className={`mb-4 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ${
            notice.ok
              ? "border-emerald-400/30 bg-emerald-500/10 text-em-hi"
              : "border-rose-400/30 bg-rose-500/10 text-rose-200"
          }`}
          role="status"
        >
          {notice.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <ShieldAlert size={16} className="mt-0.5 shrink-0" />}
          <span>{notice.msg}</span>
        </div>
      )}

      {loading && !status ? (
        <Spinner label="กำลังตรวจสอบการเชื่อมต่อบอท..." />
      ) : !status ? null : (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
            <StatCard
              label="สถานะบอท"
              value={status.configured ? "เชื่อมต่อ" : "ยังไม่ตั้งค่า"}
              hint={status.bot?.username ? `@${status.bot.username}` : status.configured ? "ตรวจไม่พบชื่อบอท" : "ต้องตั้งค่าโทเคนบอท"}
              icon={Bot}
              tone={status.configured ? "emerald" : "rose"}
            />
            <StatCard label="แชทที่ผูกไว้" value={formatNumber(status.chats.total)} hint={`เปิดแจ้งเตือน ${status.chats.notifyOn} แชท`} icon={Link2} tone="sky" />
            <StatCard label="การเชื่อมต่อ Webhook" value={status.webhook?.url ? "ตั้งค่าแล้ว" : "ยังไม่ตั้ง"} hint={status.webhookSecretSet ? "ตั้งค่ารหัสลับแล้ว" : "ยังไม่ตั้งรหัสลับ"} icon={Webhook} tone={status.webhook?.url ? "emerald" : "gold"} />
            <StatCard label="รออัปเดต" value={formatNumber(status.webhook?.pending ?? 0)} hint={status.draftsAwaiting > 0 ? `รายการรอตรวจ ${status.draftsAwaiting}` : "คิวว่าง"} icon={MessageSquare} tone="violet" />
          </div>

          {!status.configured && (
            <AdminCard className="border-rose-400/25 p-3.5">
              <div className="flex items-start gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-rose-500/15 text-rose-300">
                  <ShieldAlert size={15} />
                </span>
                <div>
                  <p className="font-display text-sm font-extrabold text-ink">ยังไม่ได้ตั้งค่าโทเคนบอท Telegram</p>
                  <p className="mt-0.5 text-xs text-muted">
                    เพิ่มโทเคนจาก BotFather ในตัวแปรระบบของโปรเจกต์เพื่อเปิดใช้งานบอท
                    (หน้าเว็บร้านยังทำงานได้ตามปกติ)
                  </p>
                </div>
              </div>
            </AdminCard>
          )}

          <div className="grid gap-4 xl:grid-cols-2">
            <AdminCard className="p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-lg bg-sky-500/15 text-sky-300">
                    <Webhook size={15} />
                  </span>
                  <div>
                    <h2 className="font-display text-sm font-extrabold text-ink">การเชื่อมต่อ Webhook</h2>
                    <p className="text-[11px] text-muted">ให้ Telegram ส่งข้อความเข้ามาที่เซิร์ฟเวอร์ร้าน</p>
                  </div>
                </div>
                <Pill tone={status.webhook?.url ? "emerald" : "gold"}>{status.webhook?.url ? "ออนไลน์" : "ยังไม่ตั้ง"}</Pill>
              </div>

              <div className="grid gap-1">
                <KeyValue label="ลิงก์ปัจจุบัน" value={status.webhook?.url || "—"} />
                <KeyValue label="รหัสลับเชื่อมต่อ" value={status.webhookSecretSet ? "ตั้งค่าแล้ว" : "ยังไม่ตั้งค่า"} />
                <KeyValue label="อัปเดตรออยู่" value={formatNumber(status.webhook?.pending ?? 0)} />
                <KeyValue
                  label="ข้อผิดพลาดล่าสุด"
                  value={status.webhook?.lastError ? `${status.webhook.lastError} (${formatDateTime(status.webhook.lastErrorAt)})` : "ไม่มี"}
                />
              </div>

              {isOwner ? (
                <div className="mt-3 grid gap-2 border-t border-white/5 pt-3">
                  <label className="grid gap-1 text-[11px] font-semibold text-muted">
                    ลิงก์ Webhook (HTTPS)
                    <input
                      type="url"
                      value={webhookUrl}
                      onChange={(e) => setWebhookUrl(e.target.value)}
                      placeholder="https://jaguarspk-ops.vercel.app/api/telegram"
                      className="min-h-[44px] w-full rounded-xl border border-white/10 bg-black/25 px-3 text-base text-ink placeholder:text-muted focus:border-emerald-400/50 focus:outline-none sm:text-sm"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void saveWebhook()}
                      disabled={busy !== null || !webhookUrl.trim()}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 text-xs font-bold text-em-hi transition hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      {busy === "webhook" ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} บันทึก Webhook
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteWebhook()}
                      disabled={busy !== null}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 text-xs font-bold text-muted transition hover:border-rose-400/30 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-50"
                    >
                      {busy === "delete" ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />} ลบ Webhook
                    </button>
                  </div>
                  <p className="text-[10px] text-muted">
                    ต้องเป็นลิงก์สาธารณะแบบ HTTPS ที่ Telegram เข้าถึงได้ (เช่น โดเมนจริงของร้าน)
                  </p>
                </div>
              ) : (
                <p className="mt-3 border-t border-white/5 pt-2 text-[11px] text-muted">เฉพาะเจ้าของร้านเท่านั้นที่แก้ไข Webhook ได้</p>
              )}
            </AdminCard>

            <AdminCard className="p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-lg bg-emerald-500/15 text-em-hi">
                    <Send size={15} />
                  </span>
                  <div>
                    <h2 className="font-display text-sm font-extrabold text-ink">ทดสอบการส่งข้อความ</h2>
                    <p className="text-[11px] text-muted">ส่งข้อความทดสอบไปยังแชทที่เปิดแจ้งเตือน</p>
                  </div>
                </div>
              </div>
              <div className="grid gap-1">
                <KeyValue label="ชื่อบอท" value={status.bot?.name ?? "—"} />
                <KeyValue label="ชื่อบัญชีบอท" value={status.bot?.username ? `@${status.bot.username}` : "—"} />
                <KeyValue label="การ์ดสรุปสดที่ใช้งาน" value={`${formatNumber(status.liveBoards.count)} การ์ด`} />
                <KeyValue label="อัปเดตสดล่าสุด" value={status.liveBoards.lastUpdatedAt ? relativeTime(status.liveBoards.lastUpdatedAt) : "—"} />
              </div>
              <button
                type="button"
                onClick={() => void sendTest()}
                disabled={busy !== null || !status.configured || status.chats.notifyOn === 0}
                className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 text-xs font-bold text-em-hi transition hover:bg-emerald-500/25 disabled:opacity-50"
              >
                {busy === "test" ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} ส่งข้อความทดสอบ
              </button>
            </AdminCard>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <AdminCard className="p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-lg bg-violet-500/15 text-violet-300">
                  <Link2 size={15} />
                </span>
                <div>
                  <h2 className="font-display text-sm font-extrabold text-ink">แชทที่ผูกกับบอท</h2>
                  <p className="text-[11px] text-muted">พนักงานผูกแชทด้วยคำสั่ง /login &lt;PIN&gt;</p>
                </div>
              </div>
              {status.chats.recent.length === 0 ? (
                <EmptyState title="ยังไม่มีแชทที่ผูก" hint="พิมพ์ /login <PIN> ในแชทบอทเพื่อเชื่อมต่อ" icon={Link2} />
              ) : (
                <ul className="grid gap-1.5">
                  {status.chats.recent.map((c) => (
                    <li key={c.chatId} className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-ink">{c.name || `แชท ${c.chatId}`}</p>
                        <p className="truncate font-mono text-[10px] text-muted">
                          {c.chatId} · ผูกเมื่อ {formatDateTime(c.createdAt)}
                        </p>
                      </div>
                      {isOwner ? (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void toggleChat(c.chatId, !c.notify)}
                          aria-pressed={c.notify}
                          className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50 ${
                            c.notify
                              ? "border-emerald-400/30 bg-emerald-500/15 text-em-hi"
                              : "border-white/10 bg-white/5 text-muted"
                          }`}
                        >
                          {busy === `chat-${c.chatId}` ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <StatusDot on={c.notify} />
                          )}
                          {c.notify ? "แจ้งเตือน" : "ปิดอยู่"}
                        </button>
                      ) : (
                        <Pill tone={c.notify ? "emerald" : "slate"}>{c.notify ? "แจ้งเตือน" : "ปิดอยู่"}</Pill>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </AdminCard>

            <AdminCard className="p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-lg bg-amber-400/15 text-gold">
                  <Zap size={15} />
                </span>
                <div>
                  <h2 className="font-display text-sm font-extrabold text-ink">ทริกเกอร์อัตโนมัติ</h2>
                  <p className="text-[11px] text-muted">สถานะจากการเชื่อมต่อและกิจกรรมจริงของระบบ</p>
                </div>
              </div>
              <ul className="grid gap-1.5">
                {status.automations.map((a) => (
                  <li key={a.id} className="rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-ink">
                        <StatusDot on={a.enabled} tone={a.enabled ? "emerald" : "gold"} /> {a.label}
                      </p>
                      <Pill tone={a.enabled ? "emerald" : "slate"}>{a.enabled ? "ทำงาน" : "รอตั้งค่า"}</Pill>
                    </div>
                    <p className="mt-0.5 text-[10px] text-muted">{a.description}</p>
                    <p className="mt-0.5 text-[10px] text-muted">ล่าสุด: {relativeTime(a.lastAt)}</p>
                  </li>
                ))}
              </ul>
            </AdminCard>
          </div>

          <AdminCard className="p-4">
            <div className="mb-2.5 flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-lg bg-white/5 text-muted">
                <Settings2 size={15} />
              </span>
              <div>
                <h2 className="font-display text-sm font-extrabold text-ink">คำสั่งบอทที่ใช้บ่อย</h2>
                <p className="text-[11px] text-muted">พิมพ์ในแชท Telegram ที่ผูกไว้</p>
              </div>
            </div>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {COMMANDS.map((c) => (
                <li key={c.cmd} className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-black/20 px-2.5 py-1.5">
                  <code className="shrink-0 font-mono text-[11px] font-bold text-em-hi">{c.cmd}</code>
                  <span className="min-w-0 truncate text-[10px] text-muted">{c.desc}</span>
                </li>
              ))}
            </ul>
          </AdminCard>
        </div>
      )}
    </AdminShell>
  );
}
