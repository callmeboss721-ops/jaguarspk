/**
 * Back-office admin API (server-only logic behind createServerFn).
 * Every function verifies the staff/owner token server-side; owner-only
 * mutations use assertOwner. Secrets (bot token, webhook secret) never leave
 * the server — only derived status flags are returned.
 */
import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { MENU } from "@/lib/catalog";

const TG_API = process.env.TELEGRAM_API_BASE?.trim() || "https://api.telegram.org";

async function tgJson(method: string, init?: RequestInit): Promise<Record<string, unknown> | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return null;
  try {
    const r = await fetch(`${TG_API}/bot${token}/${method}`, {
      ...init,
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return null;
    const body = (await r.json().catch(() => null)) as { ok?: boolean; result?: Record<string, unknown> } | null;
    return body?.ok && body.result ? body.result : null;
  } catch {
    return null;
  }
}

// ── Customers ─────────────────────────────────────────────────────────────

export type CustomerRow = {
  userId: string;
  memberCode: string;
  name: string | null;
  email: string | null;
  joinedAt: string;
  totalStamps: number;
  kratom: number;
  cannabis: number;
  orderCount: number;
  spend: number;
  lastStampAt: string | null;
  lastOrderAt: string | null;
};

export const staffListCustomers = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => ({ token: String(input?.token ?? "") }))
  .handler(async ({ data }): Promise<CustomerRow[]> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const sql = await getSql();
    const rows = await sql<{
      user_id: string;
      member_code: string;
      name: string | null;
      email: string | null;
      joined_at: string;
      total_stamps: number;
      kratom: number;
      cannabis: number;
      order_count: number;
      spend: number;
      last_stamp_at: string | null;
      last_order_at: string | null;
    }>`
      select
        m.user_id,
        m.member_code,
        u.name,
        u.email,
        m.created_at::text as joined_at,
        coalesce((select sum(e.delta) from stamp_events e where e.user_id = m.user_id and e.action = 'stamp'), 0)::int as total_stamps,
        coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'kratom'), 0)::int as kratom,
        coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'cannabis'), 0)::int as cannabis,
        coalesce((select count(*) from orders o where o.user_id = m.user_id and o.status <> 'cancelled'), 0)::int as order_count,
        coalesce((select sum(o.total) from orders o where o.user_id = m.user_id and o.status <> 'cancelled'), 0)::int as spend,
        (select max(e.created_at)::text from stamp_events e where e.user_id = m.user_id) as last_stamp_at,
        (select max(o.created_at)::text from orders o where o.user_id = m.user_id) as last_order_at
      from members m
      left join "user" u on u.id = m.user_id
      order by spend desc, total_stamps desc
      limit 200`;
    return rows.map((r) => ({
      userId: r.user_id,
      memberCode: r.member_code,
      name: r.name,
      email: r.email,
      joinedAt: r.joined_at,
      totalStamps: Number(r.total_stamps ?? 0),
      kratom: Number(r.kratom ?? 0),
      cannabis: Number(r.cannabis ?? 0),
      orderCount: Number(r.order_count ?? 0),
      spend: Number(r.spend ?? 0),
      lastStampAt: r.last_stamp_at,
      lastOrderAt: r.last_order_at,
    }));
  });

export type CustomerHistoryOrder = {
  orderCode: string;
  items: { name: string; qty: number; price: number }[];
  total: number;
  status: string;
  area: string | null;
  createdAt: string;
};

export type CustomerDetail = {
  customer: CustomerRow;
  orders: CustomerHistoryOrder[];
};

export const staffCustomerDetail = createServerFn({ method: "POST" })
  .validator((input: { token: string; userId: string }) => ({
    token: String(input?.token ?? ""),
    userId: String(input?.userId ?? "").slice(0, 80),
  }))
  .handler(async ({ data }): Promise<CustomerDetail> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    if (!data.userId) throw new Error("ไม่พบลูกค้า");
    const sql = await getSql();
    const members = await sql<{
      user_id: string;
      member_code: string;
      name: string | null;
      email: string | null;
      joined_at: string;
      total_stamps: number;
      kratom: number;
      cannabis: number;
      order_count: number;
      spend: number;
      last_stamp_at: string | null;
      last_order_at: string | null;
    }>`
      select
        m.user_id,
        m.member_code,
        u.name,
        u.email,
        m.created_at::text as joined_at,
        coalesce((select sum(e.delta) from stamp_events e where e.user_id = m.user_id and e.action = 'stamp'), 0)::int as total_stamps,
        coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'kratom'), 0)::int as kratom,
        coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'cannabis'), 0)::int as cannabis,
        coalesce((select count(*) from orders o where o.user_id = m.user_id and o.status <> 'cancelled'), 0)::int as order_count,
        coalesce((select sum(o.total) from orders o where o.user_id = m.user_id and o.status <> 'cancelled'), 0)::int as spend,
        (select max(e.created_at)::text from stamp_events e where e.user_id = m.user_id) as last_stamp_at,
        (select max(o.created_at)::text from orders o where o.user_id = m.user_id) as last_order_at
      from members m
      left join "user" u on u.id = m.user_id
      where m.user_id = ${data.userId}
      limit 1`;
    const m = members[0];
    if (!m) throw new Error("ไม่พบลูกค้า");

    const orderRows = await sql<{
      order_code: string;
      items_json: string;
      total: number;
      status: string;
      area: string | null;
      created_at: string;
    }>`
      select order_code, items_json, total, status, area, created_at::text as created_at
      from orders where user_id = ${data.userId}
      order by created_at desc, id desc
      limit 20`;

    return {
      customer: {
        userId: m.user_id,
        memberCode: m.member_code,
        name: m.name,
        email: m.email,
        joinedAt: m.joined_at,
        totalStamps: Number(m.total_stamps ?? 0),
        kratom: Number(m.kratom ?? 0),
        cannabis: Number(m.cannabis ?? 0),
        orderCount: Number(m.order_count ?? 0),
        spend: Number(m.spend ?? 0),
        lastStampAt: m.last_stamp_at,
        lastOrderAt: m.last_order_at,
      },
      orders: orderRows.map((o) => {
        let items: { name: string; qty: number; price: number }[] = [];
        try {
          const parsed = JSON.parse(o.items_json);
          if (Array.isArray(parsed)) items = parsed;
        } catch {
          items = [];
        }
        return {
          orderCode: o.order_code,
          items,
          total: Number(o.total ?? 0),
          status: o.status,
          area: o.area,
          createdAt: o.created_at,
        };
      }),
    };
  });

// ── Telegram bot status & controls ────────────────────────────────────────

export type BotAutomation = {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
  lastAt: string | null;
};

export type BotStatus = {
  configured: boolean;
  webhookSecretSet: boolean;
  bot: { username: string | null; name: string | null } | null;
  webhook: { url: string | null; pending: number; lastErrorAt: string | null; lastError: string | null } | null;
  chats: {
    total: number;
    notifyOn: number;
    recent: { chatId: string; name: string | null; notify: boolean; createdAt: string }[];
  };
  messenger: {
    configured: boolean;
    verifyToken: string;
    appSecretSet: boolean;
    groupThreadId: string | null;
    groupWebhookUrl: string | null;
    groupAutoBroadcast: boolean;
    chatsCount: number;
    chats: { psid: string; name: string | null; createdAt: string }[];
  };
  liveBoards: { count: number; lastUpdatedAt: string | null };
  draftsAwaiting: number;
  automations: BotAutomation[];
  ai: { configured: boolean; provider: string | null; model: string | null; source: "env" | "db" | null };
};

export const staffBotStatus = createServerFn({ method: "POST" })
  .validator((input: { token: string; probe?: boolean }) => ({
    token: String(input?.token ?? ""),
    probe: Boolean(input?.probe),
  }))
  .handler(async ({ data }): Promise<BotStatus> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const sql = await getSql();
    const configured = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());

    const [chatRows, liveRows, draftRows, activityRows] = await Promise.all([
      sql<{ chat_id: string; name: string | null; notify: boolean; created_at: string }>`
        select chat_id, name, notify, created_at::text as created_at
        from telegram_chats order by created_at desc limit 25`,
      sql<{ n: number; last_at: string | null }>`
        select count(*)::int as n, max(updated_at)::text as last_at from telegram_live`,
      sql<{ n: number }>`select count(*)::int as n from telegram_drafts where awaiting = true`,
      sql<{ last_order: string | null; last_stock: string | null; last_draft: string | null }>`
        select
          (select max(created_at)::text from orders) as last_order,
          (select max(created_at)::text from stock_moves) as last_stock,
          (select max(created_at)::text from telegram_drafts) as last_draft`,
    ]);

    const me = data.probe ? await tgJson("getMe") : null;
    const info = data.probe ? await tgJson("getWebhookInfo") : null;
    const lastErrorDate = Number(info?.last_error_date ?? 0);

    const notifyOn = chatRows.filter((c) => c.notify).length;
    const liveCount = Number(liveRows[0]?.n ?? 0);
    const liveLast = liveRows[0]?.last_at ?? null;
    const activity = activityRows[0];

    const automations: BotAutomation[] = [
      {
        id: "new-order",
        label: "แจ้งเตือนออเดอร์ใหม่",
        description: "ส่งการ์ดออเดอร์เข้าแชทที่ผูกไว้ทุกครั้งที่มียอดใหม่",
        enabled: configured && notifyOn > 0,
        lastAt: activity?.last_order ?? null,
      },
      {
        id: "low-stock",
        label: "แจ้งเตือนสต๊อกใกล้หมด",
        description: "เตือนเมื่อจำนวนคงเหลือต่ำกว่าเกณฑ์ขั้นต่ำของสินค้า",
        enabled: configured && notifyOn > 0,
        lastAt: activity?.last_stock ?? null,
      },
      {
        id: "live-board",
        label: "การ์ดสรุปยอด LIVE",
        description: "อัปเดตข้อความสรุปยอดแบบปักหมุดทุกครั้งที่ยอดขายหรือสต๊อกเปลี่ยน",
        enabled: configured && liveCount > 0,
        lastAt: liveLast,
      },
      {
        id: "slip-draft",
        label: "อ่านสลิป / ใบเสร็จ",
        description: "รับรูปสลิปจาก Telegram แล้วสร้างรายการบัญชีรอตรวจ",
        enabled: configured,
        lastAt: activity?.last_draft ?? null,
      },
      {
        id: "daily-summary",
        label: "สรุปยอดประจำวัน",
        description: "งานเบื้องหลังสรุปยอดขาย แต้ม และสต๊อกส่งเข้ากลุ่มพนักงาน",
        enabled: configured,
        lastAt: null,
      },
    ];

    const { getMessengerConfig } = await import("@/lib/messenger.server");
    const fbCfg = await getMessengerConfig(sql);
    const fbChats = await sql<{ psid: string; name: string | null; created_at: string }>`
      select psid, name, created_at::text as created_at from messenger_chats order by created_at desc limit 20`;
    const { getBotAiConfig } = await import("@/lib/bot-brain.server");
    const aiCfg = await getBotAiConfig(sql);

    return {
      configured,
      webhookSecretSet: Boolean(process.env.TELEGRAM_WEBHOOK_SECRET?.trim()),
      bot: me
        ? {
            username: typeof me.username === "string" ? me.username : null,
            name: typeof me.first_name === "string" ? me.first_name : null,
          }
        : null,
      webhook: info
        ? {
            url: typeof info.url === "string" && info.url ? info.url : null,
            pending: Number(info.pending_update_count ?? 0),
            lastErrorAt: lastErrorDate > 0 ? new Date(lastErrorDate * 1000).toISOString() : null,
            lastError: typeof info.last_error_message === "string" ? info.last_error_message : null,
          }
        : null,
      chats: {
        total: chatRows.length,
        notifyOn,
        recent: chatRows.map((c) => ({
          chatId: c.chat_id,
          name: c.name,
          notify: Boolean(c.notify),
          createdAt: c.created_at,
        })),
      },
      messenger: {
        configured: Boolean(fbCfg.pageAccessToken || fbCfg.groupWebhookUrl),
        verifyToken: fbCfg.verifyToken,
        appSecretSet: Boolean(fbCfg.appSecret),
        groupThreadId: fbCfg.groupThreadId,
        groupWebhookUrl: fbCfg.groupWebhookUrl,
        groupAutoBroadcast: fbCfg.groupAutoBroadcast,
        chatsCount: fbChats.length,
        chats: fbChats.map((c) => ({ psid: c.psid, name: c.name, createdAt: c.created_at })),
      },
      liveBoards: { count: liveCount, lastUpdatedAt: liveLast },
      draftsAwaiting: Number(draftRows[0]?.n ?? 0),
      automations,
      ai: {
        configured: aiCfg.configured,
        provider: aiCfg.provider,
        model: aiCfg.textModel,
        source: aiCfg.source,
      },
    };
  });

export const staffBotSaveAiConfig = createServerFn({ method: "POST" })
  .validator((input: { token: string; apiKey?: string; model?: string; clear?: boolean }) => ({
    token: String(input?.token ?? ""),
    apiKey: String(input?.apiKey ?? "").trim().slice(0, 300),
    model: String(input?.model ?? "").trim().slice(0, 120),
    clear: Boolean(input?.clear),
  }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const sql = await getSql();
    const { saveBotAiConfig } = await import("@/lib/bot-brain.server");
    await saveBotAiConfig(sql, { apiKey: data.apiKey, model: data.model, clearKey: data.clear });
    return { ok: true };
  });

export const staffBotSimulate = createServerFn({ method: "POST" })
  .validator((input: { token: string; message: string }) => ({
    token: String(input?.token ?? ""),
    message: String(input?.message ?? "").trim().slice(0, 300),
  }))
  .handler(async ({ data }): Promise<{ intent: string; text: string }> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    if (!data.message) throw new Error("กรุณาพิมพ์ข้อความทดสอบ");
    const sql = await getSql();
    const { simulateBotBrain } = await import("@/lib/bot-brain.server");
    const res = await simulateBotBrain(sql, data.message, "ทดสอบระบบ");
    const plain = res.html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/?(?:b|strong|i|em|code|pre)>/gi, "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .trim();
    return { intent: res.intent, text: plain };
  });

export const staffMessengerSaveConfig = createServerFn({ method: "POST" })
  .validator(
    (input: {
      token: string;
      pageAccessToken?: string;
      verifyToken?: string;
      appSecret?: string;
      groupThreadId?: string;
      groupWebhookUrl?: string;
      groupAutoBroadcast?: boolean;
    }) => ({
      token: String(input?.token ?? ""),
      pageAccessToken: String(input?.pageAccessToken ?? "").trim().slice(0, 600),
      verifyToken: String(input?.verifyToken ?? "").trim().slice(0, 120),
      appSecret: String(input?.appSecret ?? "").trim().slice(0, 120),
      groupThreadId: input?.groupThreadId !== undefined ? String(input.groupThreadId).trim().slice(0, 160) : undefined,
      groupWebhookUrl: input?.groupWebhookUrl !== undefined ? String(input.groupWebhookUrl).trim().slice(0, 500) : undefined,
      groupAutoBroadcast: typeof input?.groupAutoBroadcast === "boolean" ? input.groupAutoBroadcast : undefined,
    }),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const sql = await getSql();
    const { ensureChatPosTables } = await import("@/lib/chat-pos.server");
    await ensureChatPosTables(sql);
    const upsert = async (k: string, v: string) => {
      if (!v) return;
      await sql`
        insert into bot_config (key, value, updated_at)
        values (${k}, ${v}, now())
        on conflict (key) do update set value = excluded.value, updated_at = now()`;
    };
    const setOrClear = async (k: string, v: string | undefined) => {
      if (v === undefined) return;
      if (!v) await sql`delete from bot_config where key = ${k}`;
      else await upsert(k, v);
    };
    await upsert("fb_page_token", data.pageAccessToken);
    await upsert("fb_verify_token", data.verifyToken);
    await upsert("fb_app_secret", data.appSecret);
    await setOrClear("fb_group_thread_id", data.groupThreadId);
    await setOrClear("fb_group_webhook_url", data.groupWebhookUrl);
    if (data.groupAutoBroadcast !== undefined) {
      await upsert("fb_group_broadcast", data.groupAutoBroadcast ? "true" : "false");
    }
    return { ok: true };
  });

export const staffMessengerTestGroup = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => ({ token: String(input?.token ?? "") }))
  .handler(async ({ data }): Promise<{ sent: number; channels: string[] }> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const sql = await getSql();
    const { ledgerSnapshot } = await import("@/lib/ledger.server");
    const { summaryCard } = await import("@/lib/bot-cards.server");
    const { sendMessengerGroup } = await import("@/lib/messenger.server");
    const snap = await ledgerSnapshot(sql);
    const png = await summaryCard(snap, "JAGUAR SPK · ทดสอบการ์ด v2.0");
    return sendMessengerGroup(
      `🐆 ทดสอบการเชื่อมต่อ Messenger Group สำเร็จ! (Card v2.0)\n💰 รายรับวันนี้ ฿${Math.round(snap.income).toLocaleString("en-US")} · 💸 รายจ่าย ฿${Math.round(snap.expense).toLocaleString("en-US")}`,
      { png, includeStaffChats: true },
    );
  });

export const staffTelegramSetWebhook = createServerFn({ method: "POST" })
  .validator((input: { token: string; url: string }) => ({
    token: String(input?.token ?? ""),
    url: String(input?.url ?? "").trim().slice(0, 500),
  }))
  .handler(async ({ data }): Promise<{ ok: true; description: string }> => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
    if (!token) throw new Error("ยังไม่ได้ตั้งค่า TELEGRAM_BOT_TOKEN");
    if (!/^https:\/\/[^\s]+$/i.test(data.url)) throw new Error("Webhook ต้องเป็น HTTPS URL");
    const body: Record<string, unknown> = { url: data.url, allowed_updates: ["message", "callback_query"] };
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (secret && /^[A-Za-z0-9_-]{1,256}$/.test(secret)) body.secret_token = secret;
    const res = await tgJson("setWebhook", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res) throw new Error("ตั้งค่า Webhook ไม่สำเร็จ — ตรวจสอบ URL และ token ของบอท");
    return { ok: true, description: "ตั้งค่า Webhook เรียบร้อย" };
  });

export const staffTelegramDeleteWebhook = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => ({ token: String(input?.token ?? "") }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    if (!process.env.TELEGRAM_BOT_TOKEN?.trim()) throw new Error("ยังไม่ได้ตั้งค่า TELEGRAM_BOT_TOKEN");
    const res = await tgJson("deleteWebhook", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ drop_pending_updates: false }),
    });
    if (!res) throw new Error("ลบ Webhook ไม่สำเร็จ");
    return { ok: true };
  });

export const staffTelegramTest = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => ({ token: String(input?.token ?? "") }))
  .handler(async ({ data }): Promise<{ sent: number; total: number }> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    if (!process.env.TELEGRAM_BOT_TOKEN?.trim()) throw new Error("ยังไม่ได้ตั้งค่า TELEGRAM_BOT_TOKEN");
    const sql = await getSql();
    const chats = await sql<{ chat_id: string }>`select chat_id from telegram_chats where notify = true limit 20`;
    if (chats.length === 0) throw new Error("ยังไม่มีแชทที่ผูกกับบอท");
    const { sendTelegram } = await import("@/lib/telegram.server");
    let sent = 0;
    for (const c of chats) {
      if (await sendTelegram(c.chat_id, "🐆 <b>JAGUAR SPK</b>\nข้อความทดสอบจากหน้า Bot Settings — การเชื่อมต่อทำงานปกติ")) sent++;
    }
    return { sent, total: chats.length };
  });

export const staffTelegramToggleChat = createServerFn({ method: "POST" })
  .validator((input: { token: string; chatId: string; notify: boolean }) => ({
    token: String(input?.token ?? ""),
    chatId: String(input?.chatId ?? "").slice(0, 80),
    notify: Boolean(input?.notify),
  }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    if (!data.chatId) throw new Error("ไม่พบแชท");
    const sql = await getSql();
    await sql`update telegram_chats set notify = ${data.notify} where chat_id = ${data.chatId}`;
    return { ok: true };
  });

// ── Sales analytics ───────────────────────────────────────────────────────

export type SalesReport = {
  days: { date: string; label: string; revenue: number; orders: number; stamps: number }[];
  topProducts: { id: string; name: string; qty: number; revenue: number }[];
  statusCounts: { received: number; delivering: number; delivered: number; cancelled: number };
  channels: { cash: number; qr: number; delivery: number };
  totals: { revenue: number; orders: number; avgOrder: number; stamps: number; redeems: number };
};

export const staffSalesReport = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => ({ token: String(input?.token ?? "") }))
  .handler(async ({ data }): Promise<SalesReport> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const sql = await getSql();

    const dayRows = await sql<{ d: string; rev: number; cnt: number }>`
      select to_char(created_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD') as d,
             coalesce(sum(total), 0)::int as rev,
             count(*)::int as cnt
      from orders
      where status <> 'cancelled'
        and created_at >= (date_trunc('day', now() at time zone 'Asia/Bangkok') - interval '13 days') at time zone 'Asia/Bangkok'
      group by 1`;
    const stampRows = await sql<{ d: string; n: number }>`
      select to_char(created_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD') as d,
             coalesce(sum(delta), 0)::int as n
      from stamp_events
      where action = 'stamp'
        and created_at >= (date_trunc('day', now() at time zone 'Asia/Bangkok') - interval '13 days') at time zone 'Asia/Bangkok'
      group by 1`;

    const revByDay = new Map(dayRows.map((r) => [r.d, { rev: Number(r.rev), cnt: Number(r.cnt) }]));
    const stampByDay = new Map(stampRows.map((r) => [r.d, Number(r.n)]));
    const isoFmt = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Bangkok" });
    const labelFmt = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });
    const days = Array.from({ length: 14 }, (_, i) => {
      const dt = new Date(Date.now() - (13 - i) * 86_400_000);
      const key = isoFmt.format(dt);
      const o = revByDay.get(key) ?? { rev: 0, cnt: 0 };
      return { date: key, label: labelFmt.format(dt), revenue: o.rev, orders: o.cnt, stamps: stampByDay.get(key) ?? 0 };
    });

    const itemRows = await sql<{ items_json: string }>`
      select items_json from orders
      where status <> 'cancelled' and created_at >= now() - interval '30 days'
      order by created_at desc limit 1000`;
    const productAgg = new Map<string, { id: string; name: string; qty: number; revenue: number }>();
    for (const row of itemRows) {
      try {
        const list = JSON.parse(row.items_json);
        if (!Array.isArray(list)) continue;
        for (const line of list) {
          const id = typeof line?.id === "string" ? line.id : "";
          const name = typeof line?.name === "string" ? line.name : id;
          const qty = Number(line?.qty ?? 0);
          const price = Number(line?.price ?? 0);
          if (!id || qty <= 0) continue;
          const cur = productAgg.get(id) ?? { id, name, qty: 0, revenue: 0 };
          cur.qty += qty;
          cur.revenue += qty * price;
          productAgg.set(id, cur);
        }
      } catch {
        /* ignore malformed row */
      }
    }
    const topProducts = [...productAgg.values()].sort((a, b) => b.qty - a.qty).slice(0, 6);

    const statusRows = await sql<{ status: string; n: number }>`
      select status, count(*)::int as n from orders
      where created_at >= now() - interval '30 days'
      group by status`;
    const statusCounts = { received: 0, delivering: 0, delivered: 0, cancelled: 0 };
    for (const r of statusRows) {
      if (r.status in statusCounts) statusCounts[r.status as keyof typeof statusCounts] = Number(r.n);
    }

    const areaRows = await sql<{ area: string | null; total: number }>`
      select area, total::int as total from orders
      where status <> 'cancelled' and created_at >= now() - interval '30 days'`;
    const channels = { cash: 0, qr: 0, delivery: 0 };
    for (const r of areaRows) {
      const area = r.area ?? "";
      if (area.includes("เงินสด")) channels.cash += Number(r.total);
      else if (area.includes("โอน/QR")) channels.qr += Number(r.total);
      else channels.delivery += Number(r.total);
    }

    const totalsRows = await sql<{ rev: number; cnt: number }>`
      select coalesce(sum(total), 0)::int as rev, count(*)::int as cnt from orders
      where status <> 'cancelled' and created_at >= now() - interval '30 days'`;
    const stampTotals = await sql<{ stamps: number; redeems: number }>`
      select
        coalesce(sum(case when action = 'stamp' then delta else 0 end), 0)::int as stamps,
        coalesce(sum(case when action = 'redeem' then 1 else 0 end), 0)::int as redeems
      from stamp_events where created_at >= now() - interval '30 days'`;
    const revenue = Number(totalsRows[0]?.rev ?? 0);
    const orders = Number(totalsRows[0]?.cnt ?? 0);

    return {
      days,
      topProducts,
      statusCounts,
      channels,
      totals: {
        revenue,
        orders,
        avgOrder: orders > 0 ? Math.round(revenue / orders) : 0,
        stamps: Number(stampTotals[0]?.stamps ?? 0),
        redeems: Number(stampTotals[0]?.redeems ?? 0),
      },
    };
  });

// ── System activity log ───────────────────────────────────────────────────

export type LogType = "order" | "stock" | "stamp" | "ledger" | "shift" | "bot";
export type LogLevel = "info" | "warn" | "error";

export type LogEntry = {
  id: string;
  type: LogType;
  level: LogLevel;
  title: string;
  detail: string;
  at: string;
  actor: string | null;
};

export const staffSystemLogs = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => ({ token: String(input?.token ?? "") }))
  .handler(async ({ data }): Promise<LogEntry[]> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const sql = await getSql();

    const [orderRows, stockRows, stampRows, ledgerRows, shiftRows, liveRows, draftRows] = await Promise.all([
      sql<{ order_code: string; status: string; total: number; created_at: string; updated_at: string; staff_label: string | null; area: string | null }>`
        select order_code, status, total::int as total, created_at::text as created_at,
               updated_at::text as updated_at, staff_label, area
        from orders order by greatest(created_at, updated_at) desc limit 40`,
      sql<{ item_id: string; kind: string; delta: number; qty_after: number; staff_label: string | null; note: string | null; created_at: string }>`
        select item_id, kind, delta, qty_after, staff_label, note, created_at::text as created_at
        from stock_moves order by created_at desc, id desc limit 30`,
      sql<{ member_code: string; kind: string; action: string; delta: number; staff_label: string | null; created_at: string }>`
        select m.member_code, e.kind, e.action, e.delta, e.staff_label, e.created_at::text as created_at
        from stamp_events e join members m on m.user_id = e.user_id
        order by e.created_at desc, e.id desc limit 30`,
      sql<{ kind: string; amount: number; category: string; source: string; staff_label: string | null; created_at: string }>`
        select kind, amount::int as amount, category, source, staff_label, created_at::text as created_at
        from ledger_entries order by created_at desc, id desc limit 20`,
      sql<{ staff_label: string | null; grand_total: number; cash_diff: number; created_at: string }>`
        select staff_label, grand_total::int as grand_total, cash_diff::int as cash_diff, created_at::text as created_at
        from shift_closes order by created_at desc, id desc limit 10`,
      sql<{ chat_id: string; kind: string; updated_at: string }>`
        select chat_id, kind, updated_at::text as updated_at from telegram_live
        order by updated_at desc limit 10`,
      sql<{ kind: string; awaiting: boolean; created_at: string }>`
        select kind, awaiting, created_at::text as created_at from telegram_drafts
        order by created_at desc, id desc limit 10`,
    ]);

    const out: LogEntry[] = [];
    const stampLabel: Record<string, string> = { stamp: "ปั๊มแต้ม", redeem: "แลกของฟรี", adjust: "แก้ไขแต้ม" };
    const stockLabel: Record<string, string> = {
      receive: "รับสินค้าเข้า",
      sale: "ตัดสต๊อกจากการขาย",
      adjust: "นับสต๊อกใหม่",
      waste: "ตัดของเสีย",
      restore: "คืนสต๊อก",
    };
    const orderStatusLabel: Record<string, string> = {
      received: "รับออเดอร์",
      delivering: "กำลังส่ง",
      delivered: "ส่งถึงแล้ว",
      cancelled: "ยกเลิก",
    };

    for (const r of orderRows) {
      const isUpdate = r.updated_at !== r.created_at;
      const cancelled = r.status === "cancelled";
      out.push({
        id: `order-${r.order_code}-${r.updated_at}`,
        type: "order",
        level: cancelled ? "warn" : "info",
        title: `${isUpdate ? "อัปเดตออเดอร์" : "ออเดอร์ใหม่"} ${r.order_code}`,
        detail: `${orderStatusLabel[r.status] ?? r.status} · ฿${Number(r.total).toLocaleString("th-TH")}${r.area ? ` · ${r.area}` : ""}`,
        at: isUpdate ? r.updated_at : r.created_at,
        actor: r.staff_label,
      });
    }

    for (const r of stockRows) {
      out.push({
        id: `stock-${r.item_id}-${r.created_at}-${r.kind}`,
        type: "stock",
        level: r.kind === "waste" ? "warn" : "info",
        title: `${stockLabel[r.kind] ?? r.kind} · ${r.item_id}`,
        detail: `${r.delta > 0 ? "+" : ""}${r.delta} → คงเหลือ ${r.qty_after}${r.note ? ` · ${r.note}` : ""}`,
        at: r.created_at,
        actor: r.staff_label,
      });
    }

    for (const r of stampRows) {
      out.push({
        id: `stamp-${r.member_code}-${r.created_at}-${r.action}`,
        type: "stamp",
        level: "info",
        title: `${stampLabel[r.action] ?? r.action} · ${r.member_code}`,
        detail: `${r.kind === "kratom" ? "บัตรน้ำกระท่อม" : "บัตรกัญชา"} · ${r.delta > 0 ? "+" : ""}${r.delta} แต้ม`,
        at: r.created_at,
        actor: r.staff_label,
      });
    }

    for (const r of ledgerRows) {
      out.push({
        id: `ledger-${r.created_at}-${r.amount}-${r.kind}`,
        type: "ledger",
        level: "info",
        title: `${r.kind === "income" ? "บันทึกรายรับ" : "บันทึกรายจ่าย"} ฿${Number(r.amount).toLocaleString("th-TH")}`,
        detail: `${r.category} · ${r.source === "slip" ? "จากสลิป" : r.source === "telegram" ? "จาก Telegram" : "บันทึกเอง"}`,
        at: r.created_at,
        actor: r.staff_label,
      });
    }

    for (const r of shiftRows) {
      const diff = Number(r.cash_diff);
      out.push({
        id: `shift-${r.created_at}`,
        type: "shift",
        level: diff < 0 ? "error" : diff > 0 ? "warn" : "info",
        title: "ปิดกะ / ส่งยอด",
        detail: `ยอดรวม ฿${Number(r.grand_total).toLocaleString("th-TH")} · เงินสดต่าง ${diff > 0 ? "+" : ""}${diff.toLocaleString("th-TH")} บาท`,
        at: r.created_at,
        actor: r.staff_label,
      });
    }

    for (const r of liveRows) {
      out.push({
        id: `bot-live-${r.chat_id}-${r.updated_at}`,
        type: "bot",
        level: "info",
        title: "อัปเดตการ์ด LIVE บน Telegram",
        detail: `แชท ${r.chat_id} · หมวด ${r.kind}`,
        at: r.updated_at,
        actor: null,
      });
    }

    for (const r of draftRows) {
      out.push({
        id: `bot-draft-${r.created_at}`,
        type: "bot",
        level: r.awaiting ? "warn" : "info",
        title: r.awaiting ? "รายการรอตรวจจาก Telegram" : "สร้างรายการจาก Telegram",
        detail: r.kind === "income" ? "รายรับรอตรวจสอบ" : "รายจ่ายรอตรวจสอบ",
        at: r.created_at,
        actor: null,
      });
    }

    return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 120);
  });

// ── Product availability ──────────────────────────────────────────────────

export const staffSetProductAvailability = createServerFn({ method: "POST" })
  .validator((input: { token: string; id: string; inStock: boolean }) => ({
    token: String(input?.token ?? ""),
    id: String(input?.id ?? "").trim().slice(0, 32),
    inStock: Boolean(input?.inStock),
  }))
  .handler(async ({ data }): Promise<{ id: string; inStock: boolean }> => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    if (!data.id) throw new Error("ไม่พบสินค้า");
    const sql = await getSql();
    const existing = await sql<{ id: string }>`select id from menu_items_custom where id = ${data.id} limit 1`;
    if (existing[0]) {
      await sql`update menu_items_custom set in_stock = ${data.inStock}, updated_at = now() where id = ${data.id}`;
      return { id: data.id, inStock: data.inStock };
    }
    const item = MENU.find((m) => m.id === data.id);
    if (!item) throw new Error("ไม่พบสินค้าในเมนู");
    await sql`
      insert into menu_items_custom (id, name, tag, price, cat, image, note, in_stock, updated_at)
      values (${item.id}, ${item.name}, ${item.tag}, ${item.price}, ${item.cat}, ${item.image}, ${item.note}, ${data.inStock}, now())
      on conflict (id) do update set in_stock = excluded.in_stock, updated_at = now()`;
    return { id: data.id, inStock: data.inStock };
  });
