/**
 * Telegram conversation flow (server-only): quick expense logging from chat (photo / text / buttons),
 * goods-receipt quick pick, and live PNG cards. Entry point: handleUpdate().
 */
import { getSql, type Sql } from "@/lib/db";
import { listStock, moveStock } from "@/lib/stock.server";
import { addEntry, addSweepEntry, BOT_CATS, guessCat, ledgerSnapshot, SWEEP_CHANNELS, todayTotals, vaultSnapshot } from "@/lib/ledger.server";
import {
  handleSmartPosCallback,
  handleSmartPosText,
  openQuickPosMenu,
  undoLastChatSale,
  type PosBtn,
  type SmartPosReply,
} from "@/lib/chat-pos.server";
import {
  HELP,
  MAIN_KB,
  esc,
  handleCallback,
  handleTelegramMessage,
  isLinked,
  notifyLowStock,
  refreshLiveBoards,
  sendAnimationTg,
  sendPhotoTg,
  sendTelegram,
  startLiveBoard,
  stopLiveBoard,
  tgCall,
  type Kb,
} from "@/lib/telegram.server";

type TgPhoto = { file_id: string; file_unique_id: string };
type TgMessage = {
  message_id: number;
  chat: { id: number; type?: string };
  from?: { id: number; first_name?: string; is_bot?: boolean };
  text?: string;
  caption?: string;
  photo?: TgPhoto[];
};
export type TgUpdate = {
  message?: TgMessage;
  callback_query?: { id: string; data?: string; from: { id: number; first_name?: string }; message?: TgMessage };
};

const baht = (n: number) => `฿${Math.round(n).toLocaleString("en-US")}`;
const QUICK_AMOUNTS = [50, 100, 200, 300, 500, 1000];
const RECV_QTY = [5, 10, 20, 50, 100];

type Draft = {
  id: number;
  chat_id: string;
  user_id: string;
  kind: "income" | "expense";
  amount: number | null;
  note: string | null;
  category: string | null;
  file_uid: string | null;
  awaiting: boolean;
};

/** "350 ค่าขวด" / "฿350" / "1,200 ของ" → amount + note. */
export function parseAmountText(text: string): { amount: number; note: string | null } | null {
  const m = text.trim().match(/^฿?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(?:บาท|฿|฿\.)?\s*(.*)$/s);
  if (!m) return null;
  const amount = Number(m[1].replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) return null;
  return { amount, note: m[2].trim() || null };
}

function draftText(d: Draft) {
  const kind = d.kind === "income" ? "💰 รายรับ" : "💸 รายจ่าย";
  const head = d.amount ? `<b>${baht(Number(d.amount))}</b> · ${kind}` : `${kind} · ยังไม่ระบุยอด`;
  const note = d.note ? `\n📝 ${esc(d.note)}` : "";
  const slip = d.file_uid ? "\n📷 แนบสลิป/รูปแล้ว (กันบันทึกซ้ำอัตโนมัติ)" : "";
  return `🧾 ${head}${note}${slip}\n\n${d.amount ? "เลือกหมวดเพื่อบันทึก 👇" : "เลือกยอด หรือกด ✏️ แล้วพิมพ์ตัวเลข 👇"}`;
}

function draftKb(d: Draft): Kb {
  const toggle = { text: d.kind === "income" ? "↔️ เป็นรายจ่าย" : "↔️ เป็นรายรับ", callback_data: `x:${d.id}:k` };
  const cancel = { text: "🚫 ยกเลิก", callback_data: `x:${d.id}:z` };
  if (!d.amount) {
    const amts = QUICK_AMOUNTS.map((n) => ({ text: `฿${n}`, callback_data: `x:${d.id}:a:${n}` }));
    return [amts.slice(0, 3), amts.slice(3), [{ text: "✏️ พิมพ์ยอดเอง", callback_data: `x:${d.id}:ask` }], [toggle, cancel]];
  }
  const guess = guessCat(`${d.note ?? ""}`);
  const cats = [...BOT_CATS].sort((a, b) => (a.key === guess ? -1 : b.key === guess ? 1 : 0));
  const btns = cats.map((c) => ({ text: `${c.key === guess ? "⭐ " : ""}${c.icon} ${c.label}`, callback_data: `x:${d.id}:c:${c.key}` }));
  const rows: Kb = [];
  for (let i = 0; i < btns.length; i += 2) rows.push(btns.slice(i, i + 2));
  rows.push([{ text: "✏️ แก้ยอด", callback_data: `x:${d.id}:ask` }, toggle, cancel]);
  return rows;
}

async function getDraft(sql: Sql, id: number) {
  const r = await sql<Draft>`select id::int as id, chat_id, user_id, kind, amount::float8 as amount, note, category, file_uid, awaiting from telegram_drafts where id = ${id}`;
  return r[0] ?? null;
}

async function newDraft(sql: Sql, p: { chat: string; user: string; amount: number | null; note: string | null; fileId?: string; fileUid?: string; kind?: "income" | "expense" }) {
  await sql`delete from telegram_drafts where created_at < now() - interval '2 days'`;
  const r = await sql<{ id: number }>`
    insert into telegram_drafts (chat_id, user_id, kind, amount, note, file_id, file_uid)
    values (${p.chat}, ${p.user}, ${p.kind ?? "expense"}, ${p.amount}, ${p.note}, ${p.fileId ?? null}, ${p.fileUid ?? null})
    returning id::int as id`;
  return (await getDraft(sql, r[0].id))!;
}

async function recvPicker(): Promise<{ text: string; kb: Kb }> {
  const rows = (await listStock()).slice(0, 16);
  const btns = rows.map((r) => ({
    text: `${r.tracked ? (r.qty <= 0 ? "🔴" : r.qty <= r.low ? "🟠" : "🟢") : "⚪"} ${r.shortCode.replace("JSPK-", "#")} ${r.name.slice(0, 14)} (${r.tracked ? r.qty : "∞"})`,
    callback_data: `r:${r.id}`,
  }));
  const kb: Kb = [];
  for (let i = 0; i < btns.length; i += 2) kb.push(btns.slice(i, i + 2));
  return { text: "📦 <b>รับของเข้าสต๊อก</b>\nเลือกสินค้าที่ได้รับ 👇", kb };
}

/** Send an animated card (count-up GIF) → static PNG → plain text, whichever works first. */
async function sendCard(chat: string | number, render: () => Promise<Buffer>, caption: string, kb?: Kb, replyTo?: number, renderGif?: () => Promise<{ gif: Buffer; width: number; height: number }>) {
  if (renderGif) {
    try {
      const g = await renderGif();
      if (await sendAnimationTg(chat, g.gif, caption, g, kb)) return;
    } catch (e) {
      console.error("card gif failed", e);
    }
  }
  try {
    const png = await render();
    if (await sendPhotoTg(chat, png, caption, kb, replyTo)) return;
  } catch (e) {
    console.error("card failed", e);
  }
  await sendTelegram(chat, caption, kb);
}

async function cardCommand(cmd: string, chat: string | number, replyTo?: number): Promise<boolean> {
  const sql = await getSql();
  const cards = await import("@/lib/bot-cards.server");
  if (cmd === "stock" || cmd === "menu") {
    const rows = await listStock(sql);
    const low = rows.filter((r) => r.tracked && r.qty <= r.low);
    const title = cmd === "menu" ? "JAGUAR SPK · เมนูร้าน" : "สต๊อกสินค้า";
    await sendCard(chat, () => cards.stockCard(rows, title), `📦 <b>สต๊อกสินค้า</b> ${low.length ? `· ⚠️ ใกล้หมด ${low.length}` : "· ✅ ปกติ"}`, MAIN_KB, replyTo, () => cards.stockGif(rows, title));
    return true;
  }
  if (cmd === "low") {
    const rows = (await listStock(sql)).filter((r) => r.tracked && r.qty <= r.low);
    if (!rows.length) return false;
    await sendCard(
      chat,
      () => cards.stockCard(rows, "สินค้าใกล้หมด"),
      `⚠️ <b>ใกล้หมด ${rows.length} รายการ</b> — กดเติมได้เลย`,
      [...rows.slice(0, 8).map((r) => [{ text: `➕ ${r.name} +10`, callback_data: `s:add:${r.id}:10` }]), ...MAIN_KB.slice(-1)],
      replyTo,
      () => cards.stockGif(rows, "สินค้าใกล้หมด"),
    );
    return true;
  }
  if (cmd === "today") {
    const snap = await ledgerSnapshot(sql);
    try {
      const { gif, width, height } = await cards.summaryGif(snap, null);
      if (await sendAnimationTg(chat, gif, `💰 รายรับ <b>${baht(snap.income)}</b> · รายจ่าย <b>${baht(snap.expense)}</b>\nคงเหลือ <b>${baht(snap.income - snap.expense)}</b>`, { width, height }, MAIN_KB)) return true;
    } catch (e) {
      console.error("today gif failed", e);
    }
    await sendCard(chat, () => cards.summaryCard(snap), `💰 รายรับ <b>${baht(snap.income)}</b> · รายจ่าย <b>${baht(snap.expense)}</b>\nคงเหลือ <b>${baht(snap.income - snap.expense)}</b>`, MAIN_KB, replyTo);
    return true;
  }
  if (cmd === "vault") {
    const v = await vaultSnapshot(sql);
    const cap = `🔐 <b>เซฟเก็บกำไร · Profit Vault</b>\n💰 กำไรสุทธิสะสม <b>${baht(v.netProfit)}</b>\n🏦 โอนเก็บแล้ว <b>${baht(v.sweptTotal)}</b> · รอตัดโอน <b>${baht(v.unsweptAvailable)}</b>`;
    const sweepKb: Kb = [
      ...(v.unsweptAvailable > 0
        ? [[{ text: `✨ โอนเก็บยอดคงเหลือ (${baht(v.unsweptAvailable)})`, callback_data: `w:amt:${Math.round(v.unsweptAvailable)}` }]]
        : []),
      [
        { text: "🔐 ตัดโอน ฿500", callback_data: "w:amt:500" },
        { text: "🔐 ตัดโอน ฿1,000", callback_data: "w:amt:1000" },
        { text: "🔐 ตัดโอน ฿2,000", callback_data: "w:amt:2000" },
      ],
      ...MAIN_KB.slice(-1),
    ];
    await sendCard(chat, () => cards.vaultCard(v), cap, sweepKb, replyTo, () => cards.vaultGif(v));
    return true;
  }
  return false;
}

function sweepChannelKb(amount: number): Kb {
  return [
    ...SWEEP_CHANNELS.map((c) => [{ text: `${c.icon} ${c.label} (${c.dest})`, callback_data: `w:do:${amount}:${c.key}` }]),
    [{ text: "🚫 ยกเลิก", callback_data: "w:cancel" }],
  ];
}

async function runCommand(chat: string | number, userId: string, name: string, text: string, replyTo?: number) {
  const cmd = text.trim().split(/\s+/)[0].toLowerCase().replace(/@.*$/, "").replace(/^\//, "");
  if (["stock", "low", "today", "menu", "vault"].includes(cmd) && (await cardCommand(cmd, chat, replyTo))) return;
  if (cmd === "sweep") {
    const body = text.trim().split(/\s+/).slice(1).join(" ");
    const parsed = parseAmountText(body);
    if (!parsed) {
      const sql = await getSql();
      const v = await vaultSnapshot(sql);
      const btns: Kb = [
        ...(v.unsweptAvailable > 0 ? [[{ text: `✨ โอนเก็บทั้งหมด (${baht(v.unsweptAvailable)})`, callback_data: `w:amt:${Math.round(v.unsweptAvailable)}` }]] : []),
        [
          { text: "฿500", callback_data: "w:amt:500" },
          { text: "฿1,000", callback_data: "w:amt:1000" },
          { text: "฿2,000", callback_data: "w:amt:2000" },
        ],
        [
          { text: "฿3,000", callback_data: "w:amt:3000" },
          { text: "฿5,000", callback_data: "w:amt:5000" },
          { text: "🚫 ยกเลิก", callback_data: "w:cancel" },
        ],
      ];
      await sendTelegram(
        chat,
        `🔐 <b>ตัดยอดโอนเก็บกำไรเข้าเซฟ</b>\nกำไรรอตัดโอนตอนนี้: <b>${baht(v.unsweptAvailable)}</b>\n\nเลือกยอดด้านล่าง หรือพิมพ์ <code>/sweep 1500 ฝากกสิกร</code> 👇`,
        btns,
      );
      return;
    }
    await sendTelegram(
      chat,
      `🔐 ตัดยอดโอนเก็บกำไร <b>${baht(parsed.amount)}</b>${parsed.note ? `\n📝 ${esc(parsed.note)}` : ""}\n\nเลือกช่องทางเก็บ 👇`,
      sweepChannelKb(Math.round(parsed.amount)),
    );
    return;
  }
  if (cmd === "live") {
    const ok = await startLiveBoard(chat);
    await sendTelegram(chat, ok ? "📡 <b>เปิด LIVE แล้ว</b> — ปักหมุดการ์ดสรุปยอดไว้ด้านบน ตัวเลขจะอัปเดตเองทุกครั้งที่มีรายรับ/รายจ่าย/ออเดอร์/สต๊อกเปลี่ยน\nปิดด้วย /unlive" : "ส่งการ์ด LIVE ไม่สำเร็จ ลองใหม่อีกครั้ง");
    return;
  }
  if (cmd === "unlive") {
    await sendTelegram(chat, (await stopLiveBoard(chat)) ? "⏹ ปิด LIVE แล้ว" : "ยังไม่ได้เปิด LIVE ในแชทนี้ — เปิดด้วย /live");
    return;
  }
  if (cmd === "start") {
    await cardCommand("menu", chat, replyTo);
    await sendTelegram(chat, HELP);
    return;
  }
  if (cmd === "exp" || cmd === "inc" || cmd === "e" || cmd === "i") {
    const body = text.trim().split(/\s+/).slice(1).join(" ");
    const sql = await getSql();
    const parsed = parseAmountText(body);
    const d = await newDraft(sql, { chat: String(chat), user: userId, amount: parsed?.amount ?? null, note: parsed?.note ?? (body && !parsed ? body : null), kind: cmd.startsWith("i") ? "income" : "expense" });
    await sendTelegram(chat, draftText(d), draftKb(d));
    return;
  }
  const reply = await handleTelegramMessage(userId, name, text);
  await sendTelegram(chat, reply, MAIN_KB);
  if (["add", "sell", "set", "done"].includes(cmd)) await refreshLiveBoards();
}

async function saveDraft(sql: Sql, d: Draft, catKey: string, by: string) {
  const cat = BOT_CATS.find((c) => c.key === catKey) ?? BOT_CATS[BOT_CATS.length - 1];
  const category = d.kind === "income" ? "ขายหน้าร้าน" : cat.label;
  const res = await addEntry(sql, {
    kind: d.kind,
    amount: Number(d.amount),
    category,
    note: d.note,
    slipRef: d.file_uid ? `tg:${d.file_uid}` : null,
    staff: `tg:${by}`.slice(0, 40),
  });
  if (res.duplicate) return { ok: false as const, category };
  await sql`delete from telegram_drafts where id = ${d.id}`;
  return { ok: true as const, category, cat };
}

async function handleDraftCallback(cq: NonNullable<TgUpdate["callback_query"]>, dest: number, msgId: number | undefined) {
  const sql = await getSql();
  const [, idS, act, val] = (cq.data ?? "").split(":");
  const edit = (text: string, kb?: Kb) =>
    msgId ? tgCall("editMessageText", { chat_id: dest, message_id: msgId, text, parse_mode: "HTML", reply_markup: { inline_keyboard: kb ?? [] } }) : sendTelegram(dest, text, kb);
  const d = await getDraft(sql, Number(idS));
  if (!d) return void (await edit("⌛ รายการนี้หมดอายุหรือถูกบันทึกแล้ว"));
  const by = cq.from.first_name ?? "staff";
  if (act === "z") {
    await sql`delete from telegram_drafts where id = ${d.id}`;
    return void (await edit("🚫 ยกเลิกแล้ว"));
  }
  if (act === "k") {
    await sql`update telegram_drafts set kind = ${d.kind === "income" ? "expense" : "income"} where id = ${d.id}`;
    const n = (await getDraft(sql, d.id))!;
    return void (await edit(draftText(n), draftKb(n)));
  }
  if (act === "ask") {
    await sql`update telegram_drafts set awaiting = true, amount = null where id = ${d.id}`;
    return void (await edit(`✏️ พิมพ์ยอดเงินตอบกลับมาได้เลย เช่น <code>350</code> หรือ <code>350 ค่าขวด</code>`, [[{ text: "🚫 ยกเลิก", callback_data: `x:${d.id}:z` }]]));
  }
  if (act === "a") {
    await sql`update telegram_drafts set amount = ${Number(val)}, awaiting = false where id = ${d.id}`;
    const n = (await getDraft(sql, d.id))!;
    return void (await edit(draftText(n), draftKb(n)));
  }
  if (act === "c") {
    if (!d.amount) return void (await edit(draftText(d), draftKb(d)));
    const r = await saveDraft(sql, d, val, by);
    if (!r.ok) {
      await sql`delete from telegram_drafts where id = ${d.id}`;
      return void (await edit("⚠️ สลิป/รูปนี้เคยบันทึกไปแล้ว — กันบันทึกซ้ำ"));
    }
    await edit(`✅ บันทึก${d.kind === "income" ? "รายรับ" : "รายจ่าย"} <b>${baht(Number(d.amount))}</b> · ${esc(r.category)}`);
    const totals = await todayTotals(sql);
    const cards = await import("@/lib/bot-cards.server");
    const cap = `📒 วันนี้ รายรับ <b>${baht(totals.income)}</b> · รายจ่าย <b>${baht(totals.expense)}</b> · คงเหลือ <b>${baht(totals.income - totals.expense)}</b>`;
    const kb: Kb | undefined = d.kind === "expense" && val === "stock" ? [[{ text: "📦 รับของเข้าสต๊อกด้วย", callback_data: "c:recv" }]] : undefined;
    const entry = { kind: d.kind, amount: Number(d.amount), category: r.category, note: d.note, by };
    await sendCard(dest, () => cards.entryCard(entry, totals), cap, kb, undefined, async () => cards.summaryGif(await ledgerSnapshot(sql), entry));
    await refreshLiveBoards();
  }
}

async function handleRecvCallback(cq: NonNullable<TgUpdate["callback_query"]>, dest: number) {
  const sql = await getSql();
  const [, id, n] = (cq.data ?? "").split(":");
  const row = (await listStock(sql)).find((r) => r.id === id);
  if (!row) return void (await sendTelegram(dest, "ไม่พบสินค้า"));
  if (!n) {
    const kb: Kb = [RECV_QTY.map((q) => ({ text: `+${q}`, callback_data: `r:${id}:${q}` })), [{ text: "↩️ เลือกสินค้าอื่น", callback_data: "c:recv" }]];
    return void (await sendTelegram(dest, `📦 <b>${esc(row.name)}</b> (มี ${row.tracked ? row.qty : "ไม่ติดตาม"})\nได้รับกี่ชิ้น? 👇`, kb));
  }
  const q = Math.min(10000, Math.max(1, Math.floor(Number(n))));
  const r = await moveStock(sql, { itemId: id, kind: "receive", amount: q, staff: `tg:${cq.from.first_name ?? "staff"}`.slice(0, 40), ref: "telegram" });
  await sendTelegram(dest, `✅ รับเข้า ${esc(row.name)} +${q} → คงเหลือ <b>${r.qty}</b>`, [[{ text: "➕ รับสินค้าอื่นต่อ", callback_data: "c:recv" }, { text: "📦 ดูสต๊อก", callback_data: "c:stock" }]]);
  await refreshLiveBoards();
}

async function handleSweepCallback(cq: NonNullable<TgUpdate["callback_query"]>, dest: number, msgId: number | undefined) {
  const sql = await getSql();
  const parts = (cq.data ?? "").split(":");
  const act = parts[1];
  const by = cq.from.first_name ?? "owner";
  const edit = (text: string, kb?: Kb) =>
    msgId ? tgCall("editMessageText", { chat_id: dest, message_id: msgId, text, parse_mode: "HTML", reply_markup: { inline_keyboard: kb ?? [] } }) : sendTelegram(dest, text, kb);

  if (act === "cancel") {
    return void (await edit("🚫 ยกเลิกรายการตัดโอนแล้ว"));
  }
  if (act === "amt") {
    const amount = Math.round(Number(parts[2]));
    if (!(amount > 0 && amount <= 50_000_000)) return;
    await sendTelegram(dest, `🔐 ตัดยอดโอนเก็บกำไร <b>${baht(amount)}</b>\nเลือกช่องทางเก็บ 👇`, sweepChannelKb(amount));
    return;
  }
  if (act === "do") {
    const amount = Math.round(Number(parts[2]));
    const chKey = (parts[3] === "cash_safe" || parts[3] === "promptpay" ? parts[3] : "bank") as "bank" | "cash_safe" | "promptpay";
    if (!(amount > 0 && amount <= 50_000_000)) return;
    const chMeta = SWEEP_CHANNELS.find((c) => c.key === chKey) ?? SWEEP_CHANNELS[0];
    await addSweepEntry(sql, {
      amount,
      channel: chKey,
      destination: chMeta.dest,
      note: null,
      staff: `tg:${by}`.slice(0, 40),
    });
    await edit(`✅ บันทึกโอนเก็บกำไร <b>${baht(amount)}</b> → ${esc(chMeta.dest)}`);
    const cards = await import("@/lib/bot-cards.server");
    const v = await vaultSnapshot(sql);
    const cap = `🔐 <b>โอนเก็บแล้ว +${baht(amount)}</b> → ${esc(chMeta.dest)}\n🏦 สะสมในเซฟ <b>${baht(v.sweptTotal)}</b> · กำไรรอตัดโอน <b>${baht(v.unsweptAvailable)}</b>`;
    const badge = { amount, destination: chMeta.dest, by };
    await sendCard(dest, () => cards.vaultCard(v, badge), cap, MAIN_KB, undefined, () => cards.vaultGif(v, badge));
    await refreshLiveBoards();
  }
}

function toTgKb(btns?: PosBtn[][]): Kb | undefined {
  if (!btns?.length) return undefined;
  return btns.map((row) => row.map((b) => ({ text: b.text, callback_data: b.data })));
}

async function deliverSmartPosReply(sql: Sql, chat: string | number, by: string, res: SmartPosReply, editMsgId?: number) {
  const kb = toTgKb(res.buttons);
  if (res.saleCompleted) {
    const s = res.saleCompleted;
    if (editMsgId) {
      await tgCall("editMessageText", {
        chat_id: chat,
        message_id: editMsgId,
        text: res.text ?? `✅ บันทึกขาย ${s.orderCode}`,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: kb ?? [] },
      });
    } else if (res.text) {
      await sendTelegram(chat, res.text, kb);
    }
    try {
      const cards = await import("@/lib/bot-cards.server");
      const snap = await ledgerSnapshot(sql);
      const itemSummary = s.items.map((i) => `${i.name}×${i.qty}`).join(" ");
      const entry = {
        kind: "income" as const,
        amount: s.total,
        category: s.method === "cash" ? "ขายสด (แชท)" : "ขายโอน (แชท)",
        note: `${s.orderCode} · ${itemSummary}`.slice(0, 42),
        by,
      };
      const cap = `📒 <b>อัปเดตยอดวันนี้</b> · รายรับ <b>${baht(snap.income)}</b> · รายจ่าย <b>${baht(snap.expense)}</b> · คงเหลือ <b>${baht(snap.income - snap.expense)}</b>`;
      await sendCard(chat, () => cards.summaryCard(snap), cap, MAIN_KB, undefined, async () => cards.summaryGif(snap, entry));
    } catch (e) {
      console.error("pos sale card failed", e);
    }
    if (s.lowStock.length > 0) await notifyLowStock(s.lowStock);
    await refreshLiveBoards();
    return;
  }

  if (editMsgId && res.text) {
    await tgCall("editMessageText", {
      chat_id: chat,
      message_id: editMsgId,
      text: res.text,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: kb ?? [] },
    });
  } else if (res.text) {
    await sendTelegram(chat, res.text, kb);
  }
}

export async function handleUpdate(update: TgUpdate) {
  const sql = await getSql();

  /* ---------- buttons ---------- */
  const cq = update.callback_query;
  if (cq?.data && cq.message) {
    void tgCall("answerCallbackQuery", { callback_query_id: cq.id });
    const dest = cq.message.chat.id;
    const uid = String(cq.from.id);
    const by = cq.from.first_name ?? "staff";
    if (!(await isLinked(sql, uid))) {
      await sendTelegram(dest, "🔐 ส่ง <code>/login PIN</code> ในแชทส่วนตัวกับบอทก่อน");
      return;
    }
    const kind = cq.data.split(":")[0];
    if (kind === "p") {
      const posRes = await handleSmartPosCallback(sql, "tg", String(dest), uid, by, cq.data);
      if (posRes.handled) await deliverSmartPosReply(sql, dest, by, posRes, cq.message.message_id);
      return;
    }
    if (kind === "x") return handleDraftCallback(cq, dest, cq.message.message_id);
    if (kind === "w") return handleSweepCallback(cq, dest, cq.message.message_id);
    if (kind === "r") return handleRecvCallback(cq, dest);
    if (cq.data === "c:pos") {
      const posRes = await openQuickPosMenu(sql, "tg", String(dest), uid);
      await deliverSmartPosReply(sql, dest, by, posRes);
      return;
    }
    if (cq.data === "c:exp") {
      await sendTelegram(dest, "🧾 <b>ลงรายจ่ายเร็ว</b>\n• ส่งรูปสลิป/ใบเสร็จ (ใส่ยอดในแคปชั่นได้)\n• หรือพิมพ์ <code>350 ค่าขวด</code>\n• รายรับ: <code>/inc 500 โอนหน้าร้าน</code>\n\nหรือเริ่มเลย 👇", [QUICK_AMOUNTS.slice(0, 3).map((n) => ({ text: `฿${n}`, callback_data: `q:${n}` })), QUICK_AMOUNTS.slice(3).map((n) => ({ text: `฿${n}`, callback_data: `q:${n}` }))]);
      return;
    }
    if (kind === "q") {
      const d = await newDraft(sql, { chat: String(dest), user: uid, amount: Number(cq.data.split(":")[1]), note: null });
      await sendTelegram(dest, draftText(d), draftKb(d));
      return;
    }
    if (cq.data === "c:recv") {
      const p = await recvPicker();
      await sendTelegram(dest, p.text, p.kb);
      return;
    }
    if (kind === "c" && (await cardCommand(cq.data.split(":")[1], dest))) return;
    const res = await handleCallback(uid, by, cq.data);
    if (res) await sendTelegram(dest, res.text, res.kb);
    if (/^[os]:/.test(cq.data)) await refreshLiveBoards();
    return;
  }

  /* ---------- messages ---------- */
  const m = update.message;
  if (!m?.from || m.from.is_bot) return;
  const chat = m.chat.id;
  const uid = String(m.from.id);
  const name = m.from.first_name ?? "staff";
  const isPrivate = m.chat.type === "private";
  const text = m.text ?? "";
  const cmd = text.startsWith("/") ? text.split(/\s+/)[0].toLowerCase().replace(/@.*$/, "") : "";

  if (cmd === "/login") {
    if (!isPrivate) return void (await sendTelegram(chat, "🔒 ส่ง /login ในแชทส่วนตัวกับบอท (อย่าพิมพ์ PIN ในกลุ่ม)"));
    return void (await sendTelegram(chat, await handleTelegramMessage(String(chat), name, text), MAIN_KB));
  }
  // Strangers in a group (e.g. customers posting slips) are ignored silently.
  if (!(await isLinked(sql, uid))) {
    if (isPrivate && (cmd || m.photo)) await sendTelegram(chat, "🔐 ส่ง <code>/login PIN</code> เพื่อเริ่มใช้งาน");
    return;
  }

  // Photo (slip / receipt / goods) → if caption is Smart POS shorthand e.g. "แดง2", auto-sell as QR! Else draft expense/income.
  if (m.photo?.length) {
    const ph = m.photo[m.photo.length - 1];
    if (m.caption) {
      const capClean = m.caption.trim();
      const posPhoto = await handleSmartPosText(sql, "tg", String(chat), uid, name, `${capClean} โอน`);
      if (posPhoto.handled) {
        await deliverSmartPosReply(sql, chat, name, posPhoto);
        return;
      }
    }
    const parsed = m.caption ? parseAmountText(m.caption.replace(/^\/(exp|inc)\s*/i, "")) : null;
    const isInc = /^\/inc/i.test(m.caption ?? "");
    const d = await newDraft(sql, { chat: String(chat), user: uid, amount: parsed?.amount ?? null, note: parsed?.note ?? (m.caption && !parsed ? m.caption : null), fileId: ph.file_id, fileUid: ph.file_unique_id, kind: isInc ? "income" : "expense" });
    await tgCall("sendMessage", { chat_id: chat, text: draftText(d), parse_mode: "HTML", reply_to_message_id: m.message_id, reply_markup: { inline_keyboard: draftKb(d) } });
    return;
  }

  if (!text) return;

  // Awaiting an amount for an open draft
  const open = await sql<{ id: number }>`
    select id::int as id from telegram_drafts where chat_id = ${String(chat)} and user_id = ${uid} and awaiting and created_at > now() - interval '30 minutes'
    order by created_at desc limit 1`;
  if (open[0] && !cmd) {
    const p = parseAmountText(text);
    if (p) {
      await sql`update telegram_drafts set amount = ${p.amount}, awaiting = false, note = coalesce(${p.note}, note) where id = ${open[0].id}`;
      const d = (await getDraft(sql, open[0].id))!;
      await sendTelegram(chat, draftText(d), draftKb(d));
      return;
    }
  }

  if (cmd === "/pos") {
    const posRes = await openQuickPosMenu(sql, "tg", String(chat), uid);
    await deliverSmartPosReply(sql, chat, name, posRes);
    return;
  }
  if (cmd === "/undo") {
    const u = await undoLastChatSale(sql, name, "tg");
    await sendTelegram(chat, u.text, MAIN_KB);
    if (u.ok) await refreshLiveBoards();
    return;
  }

  if (cmd) return runCommand(chat, uid, name, text, m.message_id);

  // Smart POS shorthand works in BOTH private chat AND staff group (e.g. "น้ำ1", "แดง2", "คิง1 โอน")!
  const posRes = await handleSmartPosText(sql, "tg", String(chat), uid, name, text);
  if (posRes.handled) {
    await deliverSmartPosReply(sql, chat, name, posRes);
    return;
  }

  // Plain expense shorthand: "350 ค่าขวด" → quick expense
  const p = parseAmountText(text);
  if (p && (isPrivate || p.note)) {
    const d = await newDraft(sql, { chat: String(chat), user: uid, amount: p.amount, note: p.note });
    await sendTelegram(chat, draftText(d), draftKb(d));
    return;
  }
  if (isPrivate) {
    await sendTelegram(
      chat,
      "⚡ พิมพ์ขายสั้นๆ ได้เลย เช่น <code>น้ำ1</code>, <code>แดง2</code>, <code>คิง1 โอน</code>\nหรือพิมพ์รายจ่าย เช่น <code>350 ค่าขวด</code> · เมนูด้านล่าง 👇",
      MAIN_KB,
    );
  }
}
