import { useCallback, useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Bot,
  Brain,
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
import {
  AdminCard,
  EmptyState,
  InlineError,
  KeyValue,
  Pill,
  Spinner,
  StatCard,
  StatusDot,
  formatDateTime,
  formatNumber,
  relativeTime,
} from "@/components/admin/admin-ui";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import {
  BrandPngButton,
  brandCardStyle,
} from "@/components/ui/brand-locked-assets";
import {
  staffBotSaveAiConfig,
  staffBotSimulate,
  staffBotStatus,
  staffMessengerSaveConfig,
  staffMessengerTestGroup,
  staffTelegramDeleteWebhook,
  staffTelegramSetWebhook,
  staffTelegramTest,
  staffTelegramToggleChat,
  type BotStatus,
} from "@/lib/admin-api";
import { playSfx, unlockSfx } from "@/lib/sfx";

export const Route = createFileRoute("/bot-settings")({
  head: () => ({ meta: [{ title: "ตั้งค่าบอท Telegram & Facebook · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: BotSettingsRedirect,
});

function BotSettingsRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: "/staff", search: { view: "bot" }, replace: true });
  }, [navigate]);
  return null;
}

const COMMANDS = [
  { cmd: "น้ำ1 · แดง2 โอน · น้ำท่อมแดง2", desc: "ลงขาย + ตัดสต๊อก + ปิดบิลพร้อมการ์ดเสร็จสิ้น v2.0" },
  { cmd: "ค่าน้ำแข็ง 100 พักทุน", desc: "บันทึกรายจ่ายทันที พร้อมระบุส่วนเงินที่ใช้จ่าย" },
  { cmd: "ค่าของ 500 สด 200 พักทุน 300", desc: "จ่ายผสม 2 กระเป๋าเงินสัมพันธ์ตามยอดที่มี" },
  { cmd: "บอย เบิก 300 · เติมเก๊ะ 500", desc: "บันทึกพนักงานเบิก หรือเติมเงินทอน/พักทุน" },
  { cmd: "น้ำแดงเหลือกี่ขวด · อะไรใกล้หมด", desc: "เช็กสต๊อกรายตัว/หมวด และรายการใกล้หมดทันที" },
  { cmd: "ยอดโอนวันนี้ · เทียบเมื่อวาน · ปิดกะ", desc: "สรุปยอดสด แยกสด/โอน กำไร หม้อต้ม และเทียบเมื่อวาน" },
  { cmd: "ส่งรูปสลิป / รูปเงินสด", desc: "OCR อ่านยอดสลิปไทย + นับแบงก์เงินสดอัตโนมัติ" },
  { cmd: "/today · /pocket · /boil · /live", desc: "การ์ด Obsidian v2.0 · กระเป๋า 3 ส่วน · หม้อต้ม · LIVE" },
];

const SIM_SAMPLES = [
  "วันนี้ขายได้เท่าไหร่",
  "ยอดโอนวันนี้",
  "เทียบเมื่อวาน",
  "น้ำแดงเหลือกี่ขวด",
  "เก๊ะเหลือเท่าไหร่",
  "ค่าน้ำแข็ง 100 พักทุน",
];

export function BotSettingsWorkspace({ token, isOwner }: { token: string; isOwner: boolean }) {
  const navigate = useNavigate();

  const [status, setStatus] = useState<BotStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [fbPageToken, setFbPageToken] = useState("");
  const [fbVerifyToken, setFbVerifyToken] = useState("");
  const [fbAppSecret, setFbAppSecret] = useState("");
  const [fbGroupThreadId, setFbGroupThreadId] = useState("");
  const [fbGroupWebhookUrl, setFbGroupWebhookUrl] = useState("");
  const [fbGroupBroadcast, setFbGroupBroadcast] = useState(true);
  const [aiApiKey, setAiApiKey] = useState("");
  const [aiModel, setAiModel] = useState("");
  const [simText, setSimText] = useState("วันนี้ขายได้เท่าไหร่");
  const [simResult, setSimResult] = useState<{ intent: string; text: string } | null>(null);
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
      setFbGroupThreadId(s.messenger?.groupThreadId ?? "");
      setFbGroupWebhookUrl(s.messenger?.groupWebhookUrl ?? "");
      setFbGroupBroadcast(s.messenger?.groupAutoBroadcast ?? true);
      setAiModel((prev) => prev || s.ai?.model || "");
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

  const runSimulate = async (msgOverride?: string) => {
    const q = (msgOverride ?? simText).trim();
    if (!q || !token) return;
    setSimText(q);
    setBusy("sim");
    try {
      const r = await staffBotSimulate({ data: { token, message: q } });
      setSimResult(r);
    } catch (e) {
      setSimResult({ intent: "ผิดพลาด", text: e instanceof Error ? e.message : "ทดสอบไม่สำเร็จ" });
    } finally {
      setBusy(null);
    }
  };

  const saveAiConfig = () =>
    run("ai", async () => {
      await staffBotSaveAiConfig({
        data: { token, apiKey: aiApiKey.trim(), model: aiModel.trim() },
      });
      setAiApiKey("");
      await load();
      return "บันทึกการตั้งค่า AI / Vision เรียบร้อย";
    });

  const clearAiConfig = () =>
    run("ai-clear", async () => {
      await staffBotSaveAiConfig({ data: { token, clear: true } });
      setAiApiKey("");
      setAiModel("");
      await load();
      return "ล้างคีย์ AI ที่บันทึกไว้แล้ว (ยังคงใช้สมองภาษาไทยในตัวได้ตามปกติ)";
    });

  const saveFbConfig = () =>
    run("fb", async () => {
      await staffMessengerSaveConfig({
        data: {
          token,
          pageAccessToken: fbPageToken.trim(),
          verifyToken: fbVerifyToken.trim(),
          appSecret: fbAppSecret.trim(),
          groupThreadId: fbGroupThreadId.trim(),
          groupWebhookUrl: fbGroupWebhookUrl.trim(),
          groupAutoBroadcast: fbGroupBroadcast,
        },
      });
      setFbPageToken("");
      setFbAppSecret("");
      await load();
      return "บันทึกการตั้งค่า Facebook Messenger & Group เรียบร้อย";
    });

  const testFbGroup = () =>
    run("fb-test", async () => {
      const r = await staffMessengerTestGroup({ data: { token } });
      if (r.sent === 0) {
        throw new Error("ยังส่งไม่สำเร็จ — กรุณาใส่ Page Token + Group Thread ID หรือ Group Relay Webhook URL ก่อนทดสอบ");
      }
      return `ส่งการ์ด v2.0 ทดสอบแล้ว ${r.sent} ช่องทาง (${r.channels.join(", ")})`;
    });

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
    <div className="grid grid-cols-1 min-w-0 gap-4" id="staff-bot-panel">
      <MedallionSectionHeader
        title="บอทแชทอัจฉริยะ · Telegram & Messenger"
        subtitle="JAGUAR SPK · AI Vision OCR & Group Relay"
        actions={
          <button
            type="button"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              void load();
            }}
            disabled={loading}
            className="fy-ghost-btn !min-h-[38px] !px-3.5 !text-xs disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> รีเฟรช
          </button>
        }
      />

      {error && <InlineError message={error} />}
      {notice && (
        <div
          className={`mb-4 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ${
            notice.ok
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-200"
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
            <div
              className="rounded-[20px] border border-rose-500/50 p-4 text-white shadow-md"
              style={brandCardStyle("alert-crimson")}
              id="bot-unconfigured-alert"
            >
              <div className="flex items-start gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-rose-500/25 text-rose-200">
                  <ShieldAlert size={15} />
                </span>
                <div>
                  <p className="font-display text-sm font-extrabold text-white">ยังไม่ได้ตั้งค่าโทเคนบอท Telegram</p>
                  <p className="mt-0.5 text-xs text-white/80">
                    เพิ่มโทเคนจาก BotFather ในตัวแปรระบบของโปรเจกต์เพื่อเปิดใช้งานบอท
                    (หน้าเว็บร้านยังทำงานได้ตามปกติ)
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-4 xl:grid-cols-2">
            <AdminCard className="p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-xl bg-[var(--fintech-cobalt)]/12 text-[var(--fintech-cobalt)]">
                    <Webhook size={15} />
                  </span>
                  <div>
                    <h2 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">การเชื่อมต่อ Webhook</h2>
                    <p className="text-[11px] text-[var(--fy-fg-m)]">ให้ Telegram ส่งข้อความเข้ามาที่เซิร์ฟเวอร์ร้าน</p>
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
                <div className="mt-3 grid gap-2 border-t border-[var(--fy-border)] pt-3">
                  <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                    ลิงก์ Webhook (HTTPS)
                    <input
                      type="url"
                      value={webhookUrl}
                      onChange={(e) => setWebhookUrl(e.target.value)}
                      placeholder="https://jaguarspk-ops.vercel.app/api/telegram"
                      className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none sm:text-sm"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void saveWebhook()}
                      disabled={busy !== null || !webhookUrl.trim()}
                      className="fy-pill-btn !min-h-[42px] !px-3.5 !text-xs disabled:opacity-50"
                    >
                      {busy === "webhook" ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} บันทึก Webhook
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteWebhook()}
                      disabled={busy !== null}
                      className="fy-ghost-btn !min-h-[42px] !px-3.5 !text-xs text-rose-500 disabled:opacity-50"
                    >
                      {busy === "delete" ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />} ลบ Webhook
                    </button>
                  </div>
                  <p className="text-[10px] text-[var(--fy-fg-m)]">
                    ต้องเป็นลิงก์สาธารณะแบบ HTTPS ที่ Telegram เข้าถึงได้ (เช่น โดเมนจริงของร้าน)
                  </p>
                </div>
              ) : (
                <p className="mt-3 border-t border-[var(--fy-border)] pt-2 text-[11px] text-[var(--fy-fg-m)]">เฉพาะเจ้าของร้านเท่านั้นที่แก้ไข Webhook ได้</p>
              )}
            </AdminCard>

            <AdminCard className="p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                    <Send size={15} />
                  </span>
                  <div>
                    <h2 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">ทดสอบการส่งข้อความ</h2>
                    <p className="text-[11px] text-[var(--fy-fg-m)]">ส่งข้อความทดสอบไปยังแชทที่เปิดแจ้งเตือน</p>
                  </div>
                </div>
              </div>
              <div className="grid gap-1">
                <KeyValue label="ชื่อบอท" value={status.bot?.name ?? "—"} />
                <KeyValue label="ชื่อบัญชีบอท" value={status.bot?.username ? `@${status.bot.username}` : "—"} />
                <KeyValue label="การ์ดสรุปสดที่ใช้งาน" value={`${formatNumber(status.liveBoards.count)} การ์ด`} />
                <KeyValue label="อัปเดตสดล่าสุด" value={status.liveBoards.lastUpdatedAt ? relativeTime(status.liveBoards.lastUpdatedAt) : "—"} />
              </div>
              <div className="mt-3 flex justify-start">
                <BrandPngButton
                  id="bot-telegram-send-btn"
                  asset="telegram-send"
                  size="md"
                  loading={busy === "test"}
                  disabled={busy !== null || !status.configured || status.chats.notifyOn === 0}
                  ariaLabel="ส่งแจ้งเตือนทดสอบเข้า Telegram"
                  onClick={() => void sendTest()}
                />
              </div>
            </AdminCard>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <AdminCard className="p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                  <Link2 size={15} />
                </span>
                <div>
                  <h2 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">แชทที่ผูกกับบอท</h2>
                  <p className="text-[11px] text-[var(--fy-fg-m)]">พนักงานผูกแชทด้วยคำสั่ง /login &lt;PIN&gt;</p>
                </div>
              </div>
              {status.chats.recent.length === 0 ? (
                <EmptyState title="ยังไม่มีแชทที่ผูก" hint="พิมพ์ /login <PIN> ในแชทบอทเพื่อเชื่อมต่อ" icon={Link2} />
              ) : (
                <ul className="grid gap-1.5">
                  {status.chats.recent.map((c) => (
                    <li key={c.chatId} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[var(--fy-fg)]">{c.name || `แชท ${c.chatId}`}</p>
                        <p className="truncate font-mono text-[10px] tabular-nums text-[var(--fy-fg-m)]">
                          {c.chatId} · ผูกเมื่อ {formatDateTime(c.createdAt)}
                        </p>
                      </div>
                      {isOwner ? (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void toggleChat(c.chatId, !c.notify)}
                          aria-pressed={c.notify}
                          className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50 ${
                            c.notify
                              ? "border-[var(--fintech-cobalt)]/35 bg-[var(--fintech-cobalt)]/12 text-[var(--fintech-cobalt)]"
                              : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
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
                <span className="grid size-8 place-items-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
                  <Zap size={15} />
                </span>
                <div>
                  <h2 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">ทริกเกอร์อัจฉริยะ</h2>
                  <p className="text-[11px] text-[var(--fy-fg-m)]">สถานะจากการเชื่อมต่อและกิจกรรมจริงของระบบ</p>
                </div>
              </div>
              <ul className="grid gap-1.5">
                {status.automations.map((a) => (
                  <li key={a.id} className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--fy-fg)]">
                        <StatusDot on={a.enabled} tone={a.enabled ? "emerald" : "gold"} /> {a.label}
                      </p>
                      <Pill tone={a.enabled ? "emerald" : "slate"}>{a.enabled ? "ทำงาน" : "รอตั้งค่า"}</Pill>
                    </div>
                    <p className="mt-0.5 text-[10px] text-[var(--fy-fg-m)]">{a.description}</p>
                    <p className="mt-0.5 text-[10px] text-[var(--fy-fg-m)]">ล่าสุด: {relativeTime(a.lastAt)}</p>
                  </li>
                ))}
              </ul>
            </AdminCard>
          </div>

          <AdminCard className="p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-xl bg-[var(--fintech-cobalt)]/14 text-[var(--fintech-cobalt)]">
                  <MessageSquare size={15} />
                </span>
                <div>
                  <h2 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">แชท Facebook Messenger &amp; Messenger Group (Smart POS)</h2>
                  <p className="text-[11px] text-[var(--fy-fg-m)]">เชื่อมต่อแชทเพจและกลุ่ม Messenger ทีมร้าน · รองรับ OCR สลิป/เงินสด &amp; ส่งการ์ด Obsidian v2.0 อัตโนมัติ</p>
                </div>
              </div>
              <Pill tone={status.messenger?.configured ? "emerald" : "gold"}>
                {status.messenger?.configured ? "พร้อมใช้งาน" : "รอตั้งค่าเชื่อมต่อ"}
              </Pill>
            </div>

            <div className="grid gap-1 sm:grid-cols-2">
              <KeyValue label="Callback URL (Page / Group Relay)" value="https://jaguarspk.vercel.app/api/messenger" />
              <KeyValue label="Verify Token" value={status.messenger?.verifyToken || "jaguarspk-fb-verify"} />
              <KeyValue label="Messenger Group Thread ID" value={status.messenger?.groupThreadId || "ยังไม่ระบุ"} />
              <KeyValue
                label="Group Relay Webhook"
                value={status.messenger?.groupWebhookUrl ? "เชื่อมต่อแล้ว" : "ยังไม่ตั้งค่า (ทางเลือก)"}
              />
              <KeyValue label="Page Access Token" value={status.messenger?.configured ? "ตั้งค่าแล้ว" : "ยังไม่ตั้งค่า"} />
              <KeyValue label="พนักงานที่ผูกแชทเฟสแล้ว" value={`${formatNumber(status.messenger?.chatsCount ?? 0)} คน`} />
            </div>

            {isOwner && (
              <div className="mt-3 grid gap-2.5 border-t border-[var(--fy-border)] pt-3 sm:grid-cols-3">
                <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)] sm:col-span-2">
                  Page Access Token (จาก Meta Developer → Messenger Settings)
                  <input
                    type="password"
                    value={fbPageToken}
                    onChange={(e) => setFbPageToken(e.target.value)}
                    placeholder={status.messenger?.configured ? "•••••••• (ใส่ใหม่เมื่อต้องการเปลี่ยน)" : "EAA..."}
                    className="min-h-10 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 text-xs text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                  />
                </label>
                <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                  Verify Token
                  <input
                    type="text"
                    value={fbVerifyToken}
                    onChange={(e) => setFbVerifyToken(e.target.value)}
                    placeholder="jaguarspk-fb-verify"
                    className="min-h-10 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 text-xs text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                  />
                </label>
                <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                  Messenger Group Thread ID
                  <input
                    type="text"
                    value={fbGroupThreadId}
                    onChange={(e) => setFbGroupThreadId(e.target.value)}
                    placeholder="เช่น t_1234567890123456"
                    className="min-h-10 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 text-xs text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                  />
                </label>
                <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)] sm:col-span-2">
                  Group Bridge / Relay Webhook URL (สำหรับกลุ่ม Messenger ส่วนตัวผ่าน Make / n8n / Bridge)
                  <input
                    type="url"
                    value={fbGroupWebhookUrl}
                    onChange={(e) => setFbGroupWebhookUrl(e.target.value)}
                    placeholder="https://hook.eu2.make.com/... หรือ URL ตัวกลางส่งเข้ากลุ่ม"
                    className="min-h-10 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 text-xs text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--fy-fg)] sm:col-span-3">
                  <input
                    type="checkbox"
                    checked={fbGroupBroadcast}
                    onChange={(e) => setFbGroupBroadcast(e.target.checked)}
                    className="size-4 accent-[#2A67E8] dark:accent-[#2D5BFF]"
                  />
                  ส่งการ์ด Obsidian v2.0 (ยอดขาย / รายจ่าย / เตือนสต๊อก) เข้า Messenger Group อัตโนมัติ
                </label>
                <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] text-[var(--fy-fg-m)]">
                    เชื่อมกลุ่ม: ส่ง POST <code className="font-bold text-[var(--fintech-cobalt)]">{`{"object":"messenger_group","group_id":"...","text":"แดง2 โอน"}`}</code> พร้อม header{" "}
                    <code className="font-bold text-[var(--fintech-cobalt)]">x-jaguar-verify-token</code> มาที่ Callback URL ด้านบน
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void testFbGroup()}
                      disabled={busy !== null}
                      className="fy-ghost-btn !min-h-9 !px-3 !text-[11px] disabled:opacity-50"
                    >
                      {busy === "fb-test" ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />} ทดสอบส่งการ์ด v2 เข้ากลุ่ม
                    </button>
                    <button
                      type="button"
                      onClick={() => void saveFbConfig()}
                      disabled={busy !== null}
                      className="fy-pill-btn !min-h-9 !px-3 !text-[11px] disabled:opacity-50"
                    >
                      {busy === "fb" ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />} บันทึกค่า Messenger &amp; Group
                    </button>
                  </div>
                </div>
              </div>
            )}
          </AdminCard>

          <AdminCard className="p-4">
            <div id="bot-brain-card" className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-xl bg-[var(--fintech-cobalt)]/14 text-[var(--fintech-cobalt)]">
                  <Brain size={16} />
                </span>
                <div>
                  <h2 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">
                    สมองบอทอัจฉริยะ (Thai Shop Brain + AI Vision/LLM)
                  </h2>
                  <p className="text-[11px] text-[var(--fy-fg-m)]">
                    เข้าใจภาษาคนหน้าร้าน ถาม-ตอบยอดขาย สต๊อก กระเป๋า 3 ส่วน และลงรายจ่ายอัตโนมัติ (ทำงานแม้ไม่มี API Key + รองรับ AI เสริม)
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <BrandPngButton
                  id="bot-ocr-slip-shortcut"
                  asset="ocr-slip"
                  size="xs"
                  ariaLabel="เปิดเครื่องสแกนตรวจสลิป OCR ในหน้าบัญชี"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    void navigate({ to: "/staff", search: { view: "ledger" } });
                  }}
                />
                <Pill tone={status.ai?.configured ? "emerald" : "gold"}>
                  {status.ai?.configured ? `AI พร้อม (${status.ai.provider?.toUpperCase()} · ${status.ai.model})` : "โหมดสมองร้านภาษาไทย"}
                </Pill>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {/* Live Bot Tester */}
              <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3.5">
                <p className="mb-2 text-xs font-extrabold text-[var(--fy-fg)]">ทดลองพิมพ์คุยกับบอทสด (ไม่แก้ข้อมูลจริง)</p>
                <div className="flex gap-2">
                  <input
                    id="bot-sim-input"
                    type="text"
                    value={simText}
                    onChange={(e) => setSimText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void runSimulate();
                    }}
                    placeholder="พิมพ์ถามหรือสั่งบอท เช่น วันนี้ขายได้เท่าไหร่..."
                    className="min-h-10 flex-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-xs text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                  />
                  <button
                    id="bot-sim-btn"
                    type="button"
                    onClick={() => void runSimulate()}
                    disabled={busy !== null || !simText.trim()}
                    className="fy-pill-btn !min-h-10 shrink-0 !px-3.5 !text-xs disabled:opacity-50"
                  >
                    {busy === "sim" ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} ทดสอบ
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SIM_SAMPLES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void runSimulate(s)}
                      className="rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 py-1 text-[10px] font-semibold text-[var(--fy-fg-m)] transition hover:border-[var(--fintech-cobalt)]/45 hover:text-[var(--fy-fg)]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
                {simResult && (
                  <div id="bot-sim-output" className="mt-3 rounded-xl border border-[var(--fintech-cobalt)]/30 bg-[var(--fy-card)] p-3">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fintech-cobalt)]">
                        ความเข้าใจ: {simResult.intent}
                      </span>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[var(--fy-fg)]">{simResult.text}</pre>
                  </div>
                )}
              </div>

              {/* Optional AI Vision/LLM Key Settings */}
              <div className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3.5">
                <p className="mb-1 text-xs font-extrabold text-[var(--fy-fg)]">อัปเกรด Vision อ่านสลิป + ผู้ช่วย AI เต็มรูปแบบ (เสริม)</p>
                <p className="mb-2.5 text-[11px] text-[var(--fy-fg-m)]">
                  รองรับคีย์ <code className="font-bold text-[var(--fintech-cobalt)]">xAI Grok (xai-...)</code>, <code className="font-bold text-[var(--fintech-cobalt)]">Gemini (AIza...)</code>,{" "}
                  <code className="font-bold text-[var(--fintech-cobalt)]">OpenAI (sk-...)</code> หรือ <code className="font-bold text-[var(--fintech-cobalt)]">Groq (gsk_...)</code> เพื่อช่วยอ่านสลิปที่ลายมือ/ฟอนต์ยาก และตอบคำถามอิสระทุกเรื่อง
                </p>
                {isOwner ? (
                  <div className="grid gap-2">
                    <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                      AI API Key ({status.ai?.configured ? "ตั้งค่าแล้ว" : "ยังไม่ใส่ · ใช้สมองภาษาไทย"})
                      <input
                        type="password"
                        value={aiApiKey}
                        onChange={(e) => setAiApiKey(e.target.value)}
                        placeholder={status.ai?.configured ? "•••••••• (ใส่ใหม่เมื่อต้องการเปลี่ยน)" : "xai-... หรือ AIza... หรือ sk-..."}
                        className="min-h-10 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 text-xs text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                      />
                    </label>
                    <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                      Model (ไม่บังคับ · ระบบเลือกให้อัตโนมัติ เช่น gemini-4-hydrogen)
                      <input
                        type="text"
                        value={aiModel}
                        onChange={(e) => setAiModel(e.target.value)}
                        placeholder="gemini-4-hydrogen / gemini-3.5-flash-lite / grok-3-mini-fast"
                        className="min-h-10 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 text-xs text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void saveAiConfig()}
                        disabled={busy !== null || (!aiApiKey.trim() && !aiModel.trim())}
                        className="fy-pill-btn !min-h-9 !px-3.5 !text-[11px] disabled:opacity-50"
                      >
                        {busy === "ai" ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />} บันทึกคีย์ AI
                      </button>
                      {status.ai?.source === "db" && (
                        <button
                          type="button"
                          onClick={() => void clearAiConfig()}
                          disabled={busy !== null}
                          className="fy-ghost-btn !min-h-9 !px-3 !text-[11px] text-rose-500 disabled:opacity-50"
                        >
                          <Trash2 size={12} /> ล้างคีย์
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--fy-fg-m)]">เฉพาะเจ้าของร้านเท่านั้นที่แก้ไขคีย์ AI ได้ (พนักงานทดสอบคุยกับบอททางซ้ายได้ทันที)</p>
                )}
              </div>
            </div>
          </AdminCard>

          <AdminCard className="p-4">
            <div className="mb-2.5 flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-xl bg-[var(--fy-muted)] text-[var(--fintech-cobalt)]">
                <Settings2 size={15} />
              </span>
              <div>
                <h2 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">คำสั่งลัดอัจฉริยะ (ใช้ได้ทั้ง Telegram &amp; แชทเฟส)</h2>
                <p className="text-[11px] text-[var(--fy-fg-m)]">พิมพ์สั้นๆ หรือถามเป็นภาษาคนได้เลย</p>
              </div>
            </div>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {COMMANDS.map((c) => (
                <li key={c.cmd} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 py-1.5">
                  <code className="shrink-0 font-mono text-[11px] font-bold text-[var(--fintech-cobalt)]">{c.cmd}</code>
                  <span className="min-w-0 truncate text-[10px] text-[var(--fy-fg-m)]">{c.desc}</span>
                </li>
              ))}
            </ul>
          </AdminCard>
        </div>
      )}
    </div>
  );
}
