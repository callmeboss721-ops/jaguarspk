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
  staffMessengerSaveConfig,
  staffTelegramDeleteWebhook,
  staffTelegramSetWebhook,
  staffTelegramTest,
  staffTelegramToggleChat,
  type BotStatus,
} from "@/lib/admin-api";

export const Route = createFileRoute("/bot-settings")({
  head: () => ({ meta: [{ title: "ตั้งค่าบอท Telegram & Facebook · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: BotSettingsPage,
});

const COMMANDS = [
  { cmd: "น้ำ1 · ดอก1 · บุหรี่1", desc: "เด้งปุ่มเลือกสูตร/สายพันธุ์เพื่อลงขายทันที" },
  { cmd: "แดง2 · คิง1 · เวสแดง1", desc: "เพิ่มสินค้าลงบิลขายด่วนทันที" },
  { cmd: "แดง2 คิง1 โอน", desc: "ลงขาย + ตัดสต๊อก + ปิดบิลโอนในบรรทัดเดียว" },
  { cmd: "ยกเลิกบิล หรือ /undo", desc: "ยกเลิกบิลขายแชทล่าสุด & คืนสต๊อก" },
  { cmd: "350 ค่าขวด", desc: "บันทึกรายจ่ายด่วน (หรือส่งรูปสลิป)" },
  { cmd: "/today", desc: "สรุปยอดขายวันนี้ (การ์ด 3D อนิเมชัน)" },
  { cmd: "/vault · /sweep 1500", desc: "ดูเซฟเก็บกำไร & ตัดยอดโอนเก็บ" },
  { cmd: "/stock · /live", desc: "เช็กสต๊อกทั้งหมด · ปักหมุดการ์ดยอดสด" },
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
  const [fbPageToken, setFbPageToken] = useState("");
  const [fbVerifyToken, setFbVerifyToken] = useState("");
  const [fbAppSecret, setFbAppSecret] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const s = await staffBotStatus({ data: { token, probe: true } });
      setStatus(s);
      setWebhookUrl((prev) => prev || s.webhook?.url || "");
      setFbVerifyToken((prev) => prev || s.messenger?.verifyToken || "jaguarspk-fb-verify");
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดสถานะบอทไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (key: string, fn: () => Promise<string>) => {
    setBusy(key);
    setNotice(null);
    try {
      setNotice({ ok: true, msg: await fn() });
    } catch (e) {
      setNotice({ ok: false, msg: e instanceof Error ? e.message : "ดำเนินการไม่สำเร็จ" });
    } finally {
      setBusy(null);
    }
  };

  const saveFbConfig = () =>
    run("fb", async () => {
      await staffMessengerSaveConfig({
        data: {
          token,
          pageAccessToken: fbPageToken.trim(),
          verifyToken: fbVerifyToken.trim(),
          appSecret: fbAppSecret.trim(),
        },
      });
      setFbPageToken("");
      setFbAppSecret("");
      await load();
      return "บันทึกการตั้งค่า Facebook Messenger เรียบร้อย";
    });

  const saveWebhook = () =>
    run("webhook", async () => {
      await staffTelegramSetWebhook({ data: { token, url: webhookUrl.trim() } });
      await load();
      return "ตั้งค่า Webhook เรียบร้อย";
    });

  const deleteWebhook = () =>
    run("delete", async () => {
      await staffTelegramDeleteWebhook({ data: { token } });
      setWebhookUrl("");
      await load();
      return "ลบ Webhook แล้ว";
    });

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
        kicker="Automation"
        title="ตั้งค่าบอท Telegram"
        description="จัดการการเชื่อมต่อ Webhook แชทพนักงาน และทริกเกอร์อัตโนมัติของร้าน"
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
              hint={status.bot?.username ? `@${status.bot.username}` : status.configured ? "ตรวจไม่พบชื่อบอท" : "ต้องเพิ่ม TELEGRAM_BOT_TOKEN"}
              icon={Bot}
              tone={status.configured ? "emerald" : "rose"}
            />
            <StatCard label="แชทที่ผูกไว้" value={formatNumber(status.chats.total)} hint={`เปิดแจ้งเตือน ${status.chats.notifyOn} แชท`} icon={Link2} tone="sky" />
            <StatCard label="Webhook" value={status.webhook?.url ? "ตั้งค่าแล้ว" : "ยังไม่ตั้ง"} hint={status.webhookSecretSet ? "มี secret token" : "ไม่มี secret token"} icon={Webhook} tone={status.webhook?.url ? "emerald" : "gold"} />
            <StatCard label="รออัปเดต" value={formatNumber(status.webhook?.pending ?? 0)} hint={status.draftsAwaiting > 0 ? `รายการรอตรวจ ${status.draftsAwaiting}` : "คิวว่าง"} icon={MessageSquare} tone="violet" />
          </div>

          {!status.configured && (
            <AdminCard className="border-rose-400/25 p-3.5">
              <div className="flex items-start gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-rose-500/15 text-rose-300">
                  <ShieldAlert size={15} />
                </span>
                <div>
                  <p className="font-display text-sm font-extrabold text-ink">ยังไม่ได้ตั้งค่า TELEGRAM_BOT_TOKEN</p>
                  <p className="mt-0.5 text-xs text-muted">
                    เพิ่ม token จาก BotFather ในหน้า Secrets ของโปรเจกต์ แล้วรีสตาร์ทบริการเพื่อเปิดใช้งานบอท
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
                <KeyValue label="URL ปัจจุบัน" value={status.webhook?.url || "—"} />
                <KeyValue label="Secret token" value={status.webhookSecretSet ? "ตั้งค่าแล้ว" : "ยังไม่ตั้งค่า"} />
                <KeyValue label="อัปเดตรออยู่" value={formatNumber(status.webhook?.pending ?? 0)} />
                <KeyValue
                  label="ข้อผิดพลาดล่าสุด"
                  value={status.webhook?.lastError ? `${status.webhook.lastError} (${formatDateTime(status.webhook.lastErrorAt)})` : "ไม่มี"}
                />
              </div>

              {isOwner ? (
                <div className="mt-3 grid gap-2 border-t border-white/5 pt-3">
                  <label className="grid gap-1 text-[11px] font-semibold text-muted">
                    Webhook URL (HTTPS)
                    <input
                      type="url"
                      value={webhookUrl}
                      onChange={(e) => setWebhookUrl(e.target.value)}
                      placeholder="https://your-domain.com/api/telegram"
                      className="min-h-9 w-full rounded-xl border border-white/10 bg-black/25 px-2.5 text-xs text-ink placeholder:text-muted focus:border-emerald-400/50 focus:outline-none"
                    />
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => void saveWebhook()}
                      disabled={busy !== null || !webhookUrl.trim()}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2.5 text-[11px] font-bold text-em-hi transition hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      {busy === "webhook" ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />} บันทึก Webhook
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteWebhook()}
                      disabled={busy !== null}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 text-[11px] font-bold text-muted transition hover:border-rose-400/30 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-50"
                    >
                      {busy === "delete" ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />} ลบ Webhook
                    </button>
                  </div>
                  <p className="text-[10px] text-muted">
                    ต้องเป็น URL สาธารณะที่ Telegram เข้าถึงได้ (เช่น โดเมนจริงของร้าน) ไม่ใช่ localhost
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
                <KeyValue label="Username" value={status.bot?.username ? `@${status.bot.username}` : "—"} />
                <KeyValue label="การ์ด LIVE ที่ใช้งาน" value={`${formatNumber(status.liveBoards.count)} การ์ด`} />
                <KeyValue label="อัปเดต LIVE ล่าสุด" value={status.liveBoards.lastUpdatedAt ? relativeTime(status.liveBoards.lastUpdatedAt) : "—"} />
              </div>
              <button
                type="button"
                onClick={() => void sendTest()}
                disabled={busy !== null || !status.configured || status.chats.notifyOn === 0}
                className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 text-xs font-bold text-em-hi transition hover:bg-emerald-500/25 disabled:opacity-50"
              >
                {busy === "test" ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} ส่งข้อความทดสอบ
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
                          className={`inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition disabled:opacity-50 ${
                            c.notify
                              ? "border-emerald-400/30 bg-emerald-500/15 text-em-hi"
                              : "border-white/10 bg-white/5 text-muted"
                          }`}
                        >
                          {busy === `chat-${c.chatId}` ? (
                            <Loader2 size={12} className="animate-spin" />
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
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-lg bg-blue-500/15 text-blue-300">
                  <MessageSquare size={15} />
                </span>
                <div>
                  <h2 className="font-display text-sm font-extrabold text-ink">แชท Facebook Messenger (Smart POS)</h2>
                  <p className="text-[11px] text-muted">ให้ลูกน้องลงขายสินค้าและรายจ่ายในแชทเพจเฟซบุ๊กด้วยคำสั่งเดียวกัน (เช่น น้ำ1, แดง2)</p>
                </div>
              </div>
              <Pill tone={status.messenger?.configured ? "emerald" : "gold"}>
                {status.messenger?.configured ? "พร้อมใช้งาน" : "รอใส่ Page Token"}
              </Pill>
            </div>

            <div className="grid gap-1 sm:grid-cols-2">
              <KeyValue label="Callback URL (ใส่ใน Meta App)" value="https://jaguarspk.vercel.app/api/messenger" />
              <KeyValue label="Verify Token" value={status.messenger?.verifyToken || "jaguarspk-fb-verify"} />
              <KeyValue label="Page Access Token" value={status.messenger?.configured ? "ตั้งค่าแล้ว ✅" : "ยังไม่ตั้งค่า"} />
              <KeyValue label="พนักงานที่ผูกแชทเฟสแล้ว" value={`${formatNumber(status.messenger?.chatsCount ?? 0)} คน`} />
            </div>

            {isOwner && (
              <div className="mt-3 grid gap-2 border-t border-white/5 pt-3 sm:grid-cols-3">
                <label className="grid gap-1 text-[11px] font-semibold text-muted sm:col-span-2">
                  Page Access Token (จาก Meta Developer → Messenger Settings)
                  <input
                    type="password"
                    value={fbPageToken}
                    onChange={(e) => setFbPageToken(e.target.value)}
                    placeholder={status.messenger?.configured ? "•••••••• (ใส่ใหม่เมื่อต้องการเปลี่ยน)" : "EAA..."}
                    className="min-h-9 w-full rounded-xl border border-white/10 bg-black/25 px-2.5 text-xs text-ink placeholder:text-muted focus:border-emerald-400/50 focus:outline-none"
                  />
                </label>
                <label className="grid gap-1 text-[11px] font-semibold text-muted">
                  Verify Token
                  <input
                    type="text"
                    value={fbVerifyToken}
                    onChange={(e) => setFbVerifyToken(e.target.value)}
                    placeholder="jaguarspk-fb-verify"
                    className="min-h-9 w-full rounded-xl border border-white/10 bg-black/25 px-2.5 text-xs text-ink placeholder:text-muted focus:border-emerald-400/50 focus:outline-none"
                  />
                </label>
                <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] text-muted">
                    วิธีเชื่อมลูกน้อง: ทักแชทเพจแล้วพิมพ์ <code className="text-em-hi">รหัส &lt;PIN&gt; ชื่อเล่น</code> (ลูกค้าทั่วไปที่ทักเพจจะไม่ถูกบอทกวน)
                  </p>
                  <button
                    type="button"
                    onClick={() => void saveFbConfig()}
                    disabled={busy !== null || (!fbPageToken.trim() && !fbVerifyToken.trim())}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-3 text-[11px] font-bold text-em-hi transition hover:bg-emerald-500/25 disabled:opacity-50"
                  >
                    {busy === "fb" ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />} บันทึกค่า Messenger
                  </button>
                </div>
              </div>
            )}
          </AdminCard>

          <AdminCard className="p-4">
            <div className="mb-2.5 flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-lg bg-white/5 text-muted">
                <Settings2 size={15} />
              </span>
              <div>
                <h2 className="font-display text-sm font-extrabold text-ink">คำสั่งลัดอัจฉริยะ (ใช้ได้ทั้ง Telegram & แชทเฟส)</h2>
                <p className="text-[11px] text-muted">พิมพ์สั้นๆ ได้เลย ไม่ต้องจำคำสั่งยาว</p>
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
