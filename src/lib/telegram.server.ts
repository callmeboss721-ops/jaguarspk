/**
 * Telegram bot (server-only). Webhook: POST /api/telegram
 * Env: TELEGRAM_BOT_TOKEN (required), TELEGRAM_WEBHOOK_SECRET (recommended).
 * Staff link a chat with `/login <PIN>`; only linked chats can run commands.
 */
import { getSql, type Sql } from "@/lib/db";
import { assertStaff, loginStaff, staffPin } from "@/lib/staff.server";
import { listStock, moveStock, recentMoves } from "@/lib/stock.server";

const API = process.env.TELEGRAM_API_BASE?.trim() || "https://api.telegram.org";
const baht = (n: number) => `฿${n.toLocaleString("th-TH")}`;

export function telegramConfigured() {
  return !!process.env.TELEGRAM_BOT_TOKEN?.trim();
}

export type Kb = { text: string; callback_data: string }[][];

export async function sendTelegram(chatId: string | number, text: string, kb?: Kb) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return false;
  try {
    const r = await fetch(`${API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true, ...(kb ? { reply_markup: { inline_keyboard: kb } } : {}) }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

/** Raw Bot API call (JSON). Never throws. */
export async function tgCall(method: string, body: Record<string, unknown>) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return false;
  try {
    const r = await fetch(`${API}/bot${token}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return r.ok;
  } catch {
    return false;
  }
}

/** Upload a PNG card (sendPhoto multipart). Never throws. */
export async function sendPhotoTg(chatId: string | number, png: Buffer, caption: string, kb?: Kb, replyTo?: number) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return false;
  try {
    const f = new FormData();
    f.set("chat_id", String(chatId));
    f.set("caption", caption.slice(0, 1000));
    f.set("parse_mode", "HTML");
    if (replyTo) f.set("reply_to_message_id", String(replyTo));
    if (kb) f.set("reply_markup", JSON.stringify({ inline_keyboard: kb }));
    f.set("photo", new Blob([new Uint8Array(png)], { type: "image/png" }), "card.png");
    const r = await fetch(`${API}/bot${token}/sendPhoto`, { method: "POST", body: f });
    return r.ok;
  } catch {
    return false;
  }
}

/** Upload an animation (GIF). Never throws. */
export async function sendAnimationTg(chatId: string | number, gif: Buffer, caption: string, dims: { width: number; height: number }, kb?: Kb) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return false;
  try {
    const f = new FormData();
    f.set("chat_id", String(chatId));
    f.set("caption", caption.slice(0, 1000));
    f.set("parse_mode", "HTML");
    f.set("width", String(dims.width));
    f.set("height", String(dims.height));
    if (kb) f.set("reply_markup", JSON.stringify({ inline_keyboard: kb }));
    f.set("animation", new Blob([new Uint8Array(gif)], { type: "image/gif" }), "summary.gif");
    const r = await fetch(`${API}/bot${token}/sendAnimation`, { method: "POST", body: f });
    if (!r.ok) console.error("sendAnimation http", r.status, await r.text());
    return r.ok;
  } catch (e) {
    console.error("sendAnimation failed", e);
    return false;
  }
}

/** Push an alert to every linked staff chat. Never throws. */
export async function notifyStaff(text: string, kb?: Kb) {
  if (!telegramConfigured()) return;
  try {
    const sql = await getSql();
    const rows = await sql<{ chat_id: string }>`select chat_id from telegram_chats where notify`;
    await Promise.all(rows.map((r) => sendTelegram(r.chat_id, text, kb)));
  } catch {
    /* alerts are best-effort */
  }
}

/** Card to every linked staff chat; falls back to plain text if rendering/upload fails. */
export async function notifyStaffCard(render: () => Promise<Buffer>, caption: string, kb?: Kb) {
  if (!telegramConfigured()) return;
  try {
    const sql = await getSql();
    const rows = await sql<{ chat_id: string }>`select chat_id from telegram_chats where notify`;
    let png: Buffer | null = null;
    try {
      png = await render();
    } catch (e) {
      console.error("card render failed", e);
    }
    await Promise.all(rows.map(async (r) => ((png && (await sendPhotoTg(r.chat_id, png, caption, kb))) || (await sendTelegram(r.chat_id, caption, kb)))));
  } catch {
    /* best-effort */
  }
}

function chunk<T>(a: T[], n = 2): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n));
  return out;
}

export const MAIN_KB: Kb = [
  [
    { text: "📦 สต๊อก", callback_data: "c:stock" },
    { text: "⚠️ ใกล้หมด", callback_data: "c:low" },
  ],
  [
    { text: "🛵 ออเดอร์ค้าง", callback_data: "c:orders" },
    { text: "💰 ยอดวันนี้", callback_data: "c:today" },
  ],
  [
    { text: "🧾 ลงรายจ่าย", callback_data: "c:exp" },
    { text: "➕ รับของเข้า", callback_data: "c:recv" },
  ],
  [{ text: "🕘 ล่าสุด", callback_data: "c:log" }],
];

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function notifyNewOrder(o: { code: string; total: number; items: { name: string; qty: number }[]; area: string | null }) {
  const lines = o.items.map((i) => `• ${esc(i.name)} ×${i.qty}`).join("\n");
  const caption = `🛵 <b>ออเดอร์ใหม่ ${o.code}</b>\n${lines}\nรวม <b>${baht(o.total)}</b>${o.area ? `\n📍 ${esc(o.area)}` : ""}`;
  await notifyStaffCard(
    async () => {
      const { orderCard } = await import("@/lib/bot-cards.server");
      const rows = await listStock();
      return orderCard({ ...o, items: o.items.map((i) => ({ ...i, image: rows.find((r) => r.name === i.name)?.image })) });
    },
    caption,
    [
      [
        { text: "🚚 กำลังส่ง", callback_data: `o:go:${o.code}` },
        { text: "✅ ส่งแล้ว", callback_data: `o:done:${o.code}` },
      ],
    ],
  );
}

export async function notifyLowStock(low: { id: string; qty: number }[]) {
  if (!low.length) return;
  const rows = await listStock();
  const text = low
    .map((l) => `${l.qty <= 0 ? "🔴 หมด" : "🟠 ใกล้หมด"} ${esc(rows.find((r) => r.id === l.id)?.name ?? l.id)} เหลือ ${l.qty}`)
    .join("\n");
  await notifyStaffCard(
    async () => {
      const { stockCard } = await import("@/lib/bot-cards.server");
      const ids = new Set(low.map((l) => l.id));
      return stockCard(rows.filter((r) => ids.has(r.id)), "สต๊อกแจ้งเตือน");
    },
    `⚠️ <b>สต๊อกแจ้งเตือน</b>\n${text}`,
    chunk(low.map((l) => ({ text: `➕ ${rows.find((r) => r.id === l.id)?.name ?? l.id} +10`, callback_data: `s:add:${l.id}:10` }))),
  );
}

export const HELP = `🐆 <b>JAGUAR SPK Ops Bot</b>

<b>ลงรายจ่ายเร็ว</b>
📷 ส่งรูปสลิป/ใบเสร็จ (พิมพ์ยอดในแคปชั่นได้ เช่น <code>350 ค่าขวด</code>) → กดหมวด จบ
✍️ พิมพ์ <code>/exp 350 ค่าขวด</code> หรือแค่ <code>350 ค่าขวด</code>
💰 รายรับ: <code>/inc 500 โอนหน้าร้าน</code>

<b>สต๊อก</b>
/stock — การ์ดสต๊อก · /low — ใกล้หมด
/add &lt;รหัส&gt; &lt;จำนวน&gt; · /sell · /set

<b>อื่นๆ</b>
/today — สรุปยอด · /orders — ออเดอร์ค้าง
/done &lt;SPK-XXXX&gt; · /log · /menu · /logout`;

export async function isLinked(sql: Sql, chatId: string) {
  return (await sql`select 1 from telegram_chats where chat_id = ${chatId}`).length > 0;
}

function stockLine(r: { name: string; id: string; qty: number; low: number; tracked: boolean }) {
  if (!r.tracked) return `⚪ ${esc(r.name)} <code>${r.id}</code> — ไม่ติดตาม`;
  const icon = r.qty <= 0 ? "🔴" : r.qty <= r.low ? "🟠" : "🟢";
  return `${icon} ${esc(r.name)} <code>${r.id}</code> — <b>${r.qty}</b>`;
}

export async function handleTelegramMessage(chatId: string, name: string, textRaw: string): Promise<string> {
  const sql = await getSql();
  const [cmdRaw, ...args] = textRaw.trim().split(/\s+/);
  const cmd = cmdRaw.toLowerCase().replace(/@.*$/, "");

  if (cmd === "/start" || cmd === "/help") return HELP + ((await isLinked(sql, chatId)) ? "" : "\n\n🔐 เริ่มด้วย <code>/login PIN</code>");
  if (cmd === "/login") {
    if (!staffPin()) return "ยังไม่ได้ตั้งค่า STAFF_PIN";
    try {
      const { token } = await loginStaff(args[0] ?? "");
      assertStaff(token);
    } catch (e) {
      return `❌ ${esc(e instanceof Error ? e.message : "PIN ไม่ถูกต้อง")}`;
    }
    await sql`insert into telegram_chats (chat_id, name) values (${chatId}, ${name})
      on conflict (chat_id) do update set name = excluded.name`;
    return `✅ เชื่อมต่อแล้ว ยินดีต้อนรับ ${esc(name)}\n\n${HELP}`;
  }
  if (!(await isLinked(sql, chatId))) return "🔐 ส่ง <code>/login PIN</code> เพื่อเริ่มใช้งาน";

  const staff = `tg:${name}`.slice(0, 40);
  switch (cmd) {
    case "/logout":
      await sql`delete from telegram_chats where chat_id = ${chatId}`;
      return "👋 ยกเลิกการเชื่อมต่อแล้ว";
    case "/stock": {
      const rows = await listStock(sql);
      return `📦 <b>สต๊อกสินค้า</b>\n${rows.map(stockLine).join("\n")}`;
    }
    case "/low": {
      const rows = (await listStock(sql)).filter((r) => r.tracked && r.qty <= r.low);
      return rows.length ? `⚠️ <b>ใกล้หมด</b>\n${rows.map(stockLine).join("\n")}` : "✅ ไม่มีสินค้าใกล้หมด";
    }
    case "/add":
    case "/sell":
    case "/set": {
      const id = (args[0] ?? "").toLowerCase();
      const n = Math.floor(Number(args[1]));
      const row = (await listStock(sql)).find((r) => r.id === id);
      if (!row) return `ไม่พบรหัส <code>${esc(id)}</code> — ดูรหัสจาก /stock`;
      if (!Number.isFinite(n) || n < (cmd === "/set" ? 0 : 1) || n > 100000) return `จำนวนไม่ถูกต้อง เช่น <code>${cmd} ${id} 10</code>`;
      const r = await moveStock(sql, {
        itemId: id,
        kind: cmd === "/add" ? "receive" : cmd === "/sell" ? "sale" : "adjust",
        amount: cmd === "/sell" ? -n : n,
        mode: cmd === "/set" ? "set" : "delta",
        staff,
        ref: "telegram",
      });
      const verb = cmd === "/add" ? "รับเข้า" : cmd === "/sell" ? "ตัดขาย" : "นับใหม่";
      return `✅ ${verb} ${esc(row.name)} ${cmd === "/set" ? "" : n}\nคงเหลือ <b>${r.qty}</b>${r.qty <= row.low ? " ⚠️ ใกล้หมด" : ""}`;
    }
    case "/today":
      return dailySummary(sql);
    case "/orders": {
      const rows = await sql<{ order_code: string; total: number; area: string | null; status: string }>`
        select order_code, total, area, status from orders where status in ('received','delivering')
        order by created_at asc limit 15`;
      return rows.length
        ? `🛵 <b>ออเดอร์ค้าง</b>\n${rows.map((o) => `<code>${o.order_code}</code> ${baht(o.total)} ${o.status === "delivering" ? "🚚" : "🆕"} ${esc(o.area ?? "")}`).join("\n")}`
        : "✅ ไม่มีออเดอร์ค้าง";
    }
    case "/done": {
      const code = (args[0] ?? "").toUpperCase();
      const r = await sql<{ order_code: string }>`
        update orders set status = 'delivered', staff_label = ${staff}, updated_at = now()
        where order_code = ${code} and status in ('received','delivering') returning order_code`;
      return r[0] ? `✅ ปิดออเดอร์ ${code} แล้ว` : `ไม่พบออเดอร์ค้าง ${esc(code)}`;
    }
    case "/log": {
      const mv = await recentMoves(10);
      return mv.length
        ? `🧾 <b>ล่าสุด</b>\n${mv.map((m) => `${m.delta > 0 ? "＋" : "－"}${Math.abs(m.delta)} <code>${m.itemId}</code> (${m.kind}) → ${m.qtyAfter}`).join("\n")}`
        : "ยังไม่มีความเคลื่อนไหว";
    }
    default:
      return HELP;
  }
}

export async function dailySummary(sql: Sql, title = "วันนี้") {
  const [s] = await sql<{ n: number; total: number }>`
    select count(*)::int as n, coalesce(sum(total),0)::int as total from orders
    where status <> 'cancelled' and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date`;
  const [p] = await sql<{ n: number }>`select count(*)::int as n from orders where status in ('received','delivering')`;
  const low = (await listStock(sql)).filter((r) => r.tracked && r.qty <= r.low);
  return `💰 <b>${title}</b>\nออเดอร์ ${s.n} · ยอดขาย <b>${baht(s.total)}</b>\n🛵 ค้างส่ง ${p.n}${
    low.length ? `\n⚠️ ใกล้หมด: ${low.map((r) => `${esc(r.name)} (${r.qty})`).join(", ")}` : "\n✅ สต๊อกปกติ"
  }`;
}

/** Cron entry: push the evening summary card to every linked chat. */
export async function sendDailySummary() {
  const sql = await getSql();
  const text = await dailySummary(sql, "สรุปยอดประจำวัน");
  await notifyStaffCard(
    async () => {
      const { summaryCard } = await import("@/lib/bot-cards.server");
      const { ledgerSnapshot } = await import("@/lib/ledger.server");
      return summaryCard(await ledgerSnapshot(sql), "สรุปยอดประจำวัน");
    },
    text,
    MAIN_KB,
  );
}

/** Inline-button presses. Returns the reply (and optional toast text). */
export async function handleCallback(chatId: string, name: string, data: string): Promise<{ text: string; kb?: Kb } | null> {
  const sql = await getSql();
  if (!(await isLinked(sql, chatId))) return { text: "🔐 ส่ง <code>/login PIN</code> เพื่อเริ่มใช้งาน" };
  const [kind, a, b, c] = data.split(":");
  const staff = `tg:${name}`.slice(0, 40);
  if (kind === "c") {
    const text = await handleTelegramMessage(chatId, name, `/${a}`);
    return { text, kb: MAIN_KB };
  }
  if (kind === "o" && (a === "done" || a === "go")) {
    const status = a === "done" ? "delivered" : "delivering";
    const r = await sql<{ order_code: string }>`
      update orders set status = ${status}, staff_label = ${staff}, updated_at = now()
      where order_code = ${b} and status in ('received','delivering') returning order_code`;
    return { text: r[0] ? `${a === "done" ? "✅ ส่งแล้ว" : "🚚 กำลังส่ง"} ${esc(b ?? "")} โดย ${esc(name)}` : `ไม่พบออเดอร์ค้าง ${esc(b ?? "")}` };
  }
  if (kind === "s" && a === "add") {
    const n = Math.min(1000, Math.max(1, Math.floor(Number(c)) || 10));
    const row = (await listStock(sql)).find((r) => r.id === b);
    if (!row) return { text: "ไม่พบสินค้า" };
    const r = await moveStock(sql, { itemId: row.id, kind: "receive", amount: n, staff, ref: "telegram" });
    return { text: `✅ รับเข้า ${esc(row.name)} +${n} → คงเหลือ <b>${r.qty}</b>` };
  }
  return null;
}
