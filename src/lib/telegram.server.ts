/**
 * Telegram bot (server-only). Webhook: POST /api/telegram
 * Env: TELEGRAM_BOT_TOKEN (required), TELEGRAM_WEBHOOK_SECRET (recommended).
 * Staff link a chat with `/login <PIN>`; only linked chats can run commands.
 */
import { getSql, type Sql } from "@/lib/db";
import { assertStaff, loginStaff, staffPin } from "@/lib/staff.server";
import { listStock, moveStock, recentMoves, resolveStockRow } from "@/lib/stock.server";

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
    f.set("animation", new Blob([new Uint8Array(gif)], { type: "image/gif" }), "card.gif");
    const r = await fetch(`${API}/bot${token}/sendAnimation`, { method: "POST", body: f });
    if (!r.ok) {
      console.error("sendAnimation http", r.status, await r.text());
      return false;
    }
    const j = (await r.json().catch(() => null)) as { result?: { message_id?: number } } | null;
    return j?.result?.message_id ?? true;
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
export async function notifyStaffCard(render: () => Promise<Buffer>, caption: string, kb?: Kb, renderGif?: () => Promise<Gif>) {
  if (!telegramConfigured()) return;
  try {
    const sql = await getSql();
    const rows = await sql<{ chat_id: string }>`select chat_id from telegram_chats where notify`;
    if (!rows.length) return;
    let anim: Gif | null = null;
    let png: Buffer | null = null;
    if (renderGif) {
      try {
        anim = await renderGif();
      } catch (e) {
        console.error("gif render failed", e);
      }
    }
    if (!anim) {
      try {
        png = await render();
      } catch (e) {
        console.error("card render failed", e);
      }
    }
    await Promise.all([
      ...rows.map(
        async (r) =>
          (anim && (await sendAnimationTg(r.chat_id, anim.gif, caption, anim, kb))) ||
          (png && (await sendPhotoTg(r.chat_id, png, caption, kb))) ||
          (await sendTelegram(r.chat_id, caption, kb)),
      ),
      (async () => {
        const { broadcastMessengerCard } = await import("@/lib/messenger.server");
        await broadcastMessengerCard(async () => png ?? (await render()), caption);
      })(),
    ]);
  } catch {
    /* best-effort */
  }
}

/* ---------------- Live board: one pinned animated card per chat, edited in place on every change ---------------- */
type Gif = { gif: Buffer; width: number; height: number };

async function liveCaption(sql: Sql) {
  const { ledgerSnapshot } = await import("@/lib/ledger.server");
  const snap = await ledgerSnapshot(sql);
  const t = new Date().toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" });
  const caption = `📡 <b>LIVE · สรุปยอดวันนี้</b> (อัปเดต ${t} น.)\n💰 รายรับ <b>${baht(snap.income)}</b> · 💸 รายจ่าย <b>${baht(snap.expense)}</b>\n🏦 คงเหลือ <b>${baht(snap.income - snap.expense)}</b> · 🛵 ออเดอร์ ${snap.orders} · ค้าง ${snap.pending}`;
  return { snap, caption };
}

/** Send + pin a live board in this chat. Returns false when Telegram rejected it. */
export async function startLiveBoard(chatId: string | number) {
  const sql = await getSql();
  const { summaryGif } = await import("@/lib/bot-cards.server");
  const { snap, caption } = await liveCaption(sql);
  const g = await summaryGif(snap, null);
  const id = await sendAnimationTg(chatId, g.gif, caption, g, MAIN_KB);
  if (typeof id !== "number") return false;
  await tgCall("pinChatMessage", { chat_id: chatId, message_id: id, disable_notification: true });
  await sql`insert into telegram_live (chat_id, kind, message_id) values (${String(chatId)}, 'today', ${id})
    on conflict (chat_id, kind) do update set message_id = excluded.message_id, updated_at = now()`;
  return true;
}

export async function stopLiveBoard(chatId: string | number) {
  const sql = await getSql();
  const rows = await sql<{ message_id: string }>`delete from telegram_live where chat_id = ${String(chatId)} returning message_id`;
  for (const r of rows) await tgCall("unpinChatMessage", { chat_id: chatId, message_id: Number(r.message_id) });
  return rows.length > 0;
}

/** Re-render the animated summary and swap it into every pinned live board. Never throws. */
export async function refreshLiveBoards() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return;
  try {
    const sql = await getSql();
    const boards = await sql<{ chat_id: string; message_id: string }>`select chat_id, message_id from telegram_live`;
    if (!boards.length) return;
    const { summaryGif } = await import("@/lib/bot-cards.server");
    const { snap, caption } = await liveCaption(sql);
    const g = await summaryGif(snap, null);
    await Promise.all(
      boards.map(async (b) => {
        const f = new FormData();
        f.set("chat_id", b.chat_id);
        f.set("message_id", String(b.message_id));
        f.set("media", JSON.stringify({ type: "animation", media: "attach://anim", caption, parse_mode: "HTML", width: g.width, height: g.height }));
        f.set("reply_markup", JSON.stringify({ inline_keyboard: MAIN_KB }));
        f.set("anim", new Blob([new Uint8Array(g.gif)], { type: "image/gif" }), "live.gif");
        const r = await fetch(`${API}/bot${token}/editMessageMedia`, { method: "POST", body: f }).catch(() => null);
        if (!r) return;
        if (r.ok) return void (await sql`update telegram_live set updated_at = now() where chat_id = ${b.chat_id}`);
        const txt = await r.text();
        // Message deleted / chat gone → forget the board.
        if (/message to edit not found|chat not found|bot was kicked|MESSAGE_ID_INVALID/i.test(txt)) await sql`delete from telegram_live where chat_id = ${b.chat_id}`;
        else if (!/not modified/i.test(txt)) console.error("live board edit", r.status, txt);
      }),
    );
  } catch (e) {
    console.error("live board refresh failed", e);
  }
}

function chunk<T>(a: T[], n = 2): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n));
  return out;
}

export const MAIN_KB: Kb = [
  [
    { text: "⚡ ขายด่วน", callback_data: "c:pos" },
    { text: "💰 ยอดวันนี้", callback_data: "c:today" },
  ],
  [
    { text: "📦 สต๊อก", callback_data: "c:stock" },
    { text: "🫖 ต้มหม้อ/ทุน", callback_data: "c:boil" },
  ],
  [
    { text: "🧾 ลงรายจ่าย/มิกเซอร์", callback_data: "c:exp" },
    { text: "👷 พนักงานเบิก", callback_data: "c:draw" },
  ],
  [
    { text: "🔐 เซฟกำไร", callback_data: "c:vault" },
    { text: "➕ รับของเข้า", callback_data: "c:recv" },
  ],
  [
    { text: "⚠️ ใกล้หมด", callback_data: "c:low" },
    { text: "🛵 ออเดอร์ค้าง", callback_data: "c:orders" },
  ],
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
    async () => {
      const { orderGif } = await import("@/lib/bot-cards.server");
      const rows = await listStock();
      return orderGif({ ...o, items: o.items.map((i) => ({ ...i, image: rows.find((r) => r.name === i.name)?.image })) });
    },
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
    async () => {
      const { stockGif } = await import("@/lib/bot-cards.server");
      const ids = new Set(low.map((l) => l.id));
      return stockGif(rows.filter((r) => ids.has(r.id)), "สต๊อกแจ้งเตือน");
    },
  );
}

export const HELP = `🐆 <b>JAGUAR SPK · บอทอัจฉริยะ</b>

<b>⚡ ขายสินค้า & สลิปอัจฉริยะ</b>
• พิมพ์ <code>น้ำ1</code> · <code>แดง2</code> · <code>คิง1 โอน</code> → ปิดบิล + การ์ดเสร็จสิ้น
• 📷 ส่งรูปสลิปลูกค้า → บอทคำนวณรายรับ & แนะนำจับคู่สินค้าตรงยอด 1 กดจบ!
• พิมพ์ <code>ยกเลิกบิล</code> หรือ /undo เพื่อยกเลิกบิลล่าสุด

<b>🧪 มิกเซอร์ · ค่าน้ำแข็ง · พนักงานเบิก · หม้อต้ม</b>
• 🧾 กดปุ่มลงมิกเซอร์: น้ำตาลสด (25฿) · ติ่งฟง (85฿) · น้ำแข็ง (50฿/กระสอบ) · Syrup ❤️/🤍/🐔
• 👷 พิมพ์ <code>เบิก บอย 300</code> หรือ /draw → บันทึกพนักงานเบิกตามชื่อ
• 🫖 กด <code>ต้มหม้อ/ทุน</code> หรือ /boil → คำนวณต้นทุนหม้อ ได้กี่ขวด ต้มกี่นาที

<b>📊 คำสั่งลัด</b>
/pos ขายด่วน · /today สรุปยอด · /boil หม้อต้ม · /draw พนักงานเบิก
/vault เซฟกำไร · /sweep โอนเก็บ · /stock สต๊อก · /live ปักหมุดยอดสด`;

const linkedCache = new Map<string, { ok: boolean; exp: number }>();

export async function isLinked(sql: Sql, chatId: string) {
  const hit = linkedCache.get(chatId);
  if (hit && hit.exp > Date.now()) return hit.ok;
  const ok = (await sql`select 1 from telegram_chats where chat_id = ${chatId}`).length > 0;
  linkedCache.set(chatId, { ok, exp: Date.now() + 60_000 });
  return ok;
}

function stockLine(r: { shortCode: string; name: string; id: string; qty: number; low: number; tracked: boolean }) {
  if (!r.tracked) return `⚪ <code>${r.shortCode}</code> ${esc(r.name)} — ไม่ติดตาม`;
  const icon = r.qty <= 0 ? "🔴" : r.qty <= r.low ? "🟠" : "🟢";
  return `${icon} <code>${r.shortCode}</code> ${esc(r.name)} — <b>${r.qty}</b>`;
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
    linkedCache.set(chatId, { ok: true, exp: Date.now() + 60_000 });
    return `✅ เชื่อมต่อแล้ว ยินดีต้อนรับ ${esc(name)}\n\n${HELP}`;
  }
  if (!(await isLinked(sql, chatId))) return "🔐 ส่ง <code>/login PIN</code> เพื่อเริ่มใช้งาน";

  const staff = `tg:${name}`.slice(0, 40);
  switch (cmd) {
    case "/logout":
      await sql`delete from telegram_chats where chat_id = ${chatId}`;
      linkedCache.delete(chatId);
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
      const qCode = args[0] ?? "";
      const n = Math.floor(Number(args[1]));
      const rows = await listStock(sql);
      const row = resolveStockRow(rows, qCode);
      if (!row) return `ไม่พบรหัส <code>${esc(qCode)}</code> — ใช้รหัสย่อเช่น <code>${cmd} JSPK-1 10</code> หรือดูรหัสบนการ์ด /stock`;
      if (!Number.isFinite(n) || n < (cmd === "/set" ? 0 : 1) || n > 100000) return `จำนวนไม่ถูกต้อง เช่น <code>${cmd} ${row.shortCode} 10</code>`;
      const r = await moveStock(sql, {
        itemId: row.id,
        kind: cmd === "/add" ? "receive" : cmd === "/sell" ? "sale" : "adjust",
        amount: cmd === "/sell" ? -n : n,
        mode: cmd === "/set" ? "set" : "delta",
        staff,
        ref: "telegram",
      });
      const verb = cmd === "/add" ? "รับเข้า" : cmd === "/sell" ? "ตัดขาย" : "นับใหม่";
      return `✅ ${verb} <code>${row.shortCode}</code> ${esc(row.name)} ${cmd === "/set" ? "" : n}\nคงเหลือ <b>${r.qty}</b>${r.qty <= row.low ? " ⚠️ ใกล้หมด" : ""}`;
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
    async () => {
      const { summaryGif } = await import("@/lib/bot-cards.server");
      const { ledgerSnapshot } = await import("@/lib/ledger.server");
      return summaryGif(await ledgerSnapshot(sql), null);
    },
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
