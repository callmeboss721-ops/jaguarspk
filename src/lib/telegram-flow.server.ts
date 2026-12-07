/**
 * Telegram conversation flow (server-only):
 *   • Natural Thai Shop Brain (sales, expenses, 3-pocket splits, withdrawals, stock, Q&A, optional Vision/LLM AI)
 *   • Smart Slip Income Auto-Calculation + Product/Order Matching → Post-Confirmation Sale Receipt Card
 *   • Smart POS Shorthand ("น้ำ1", "แดง2", "คิง1 โอน") → Sale Receipt Card
 *   • Mixer & Ice 1-Tap Expense Presets (น้ำตาลสด 25฿, ติ่งฟง 85฿, น้ำแข็ง 50฿/กระสอบ, Syrup ❤️/🤍/🐔)
 *   • Staff Withdrawal Menu (เมนูพนักงานเบิก / ชื่อ x)
 *   • Boil Pot Cost, Yield & Time Calculator (หม้อต้มต้นทุนกี่บาท ได้กี่ขวด ต้มกี่นาที)
 */
import { getSql, type Sql } from "@/lib/db";
import { listStock, moveStock } from "@/lib/stock.server";
import { addEntry, addSweepEntry, BOT_CATS, guessCat, ledgerSnapshot, SWEEP_CHANNELS, todayTotals, vaultSnapshot } from "@/lib/ledger.server";
import { parseSlipText, type SlipInfo } from "@/lib/slip-ocr";
import {
  adjustPocketBalance,
  clearAdvanceReimbursements,
  ensureBatchAndWithdrawalTables,
  getPocketBalances,
  recordBoilBatch,
  recordMixerPresetExpense,
  recordStaffWithdrawal,
  resolveExpensePockets,
} from "@/lib/batch.server";
import { EXPENSE_POCKETS, FLAVOR_META, MIXER_PRESETS, computePocketSplit, pocketMeta, type ExpensePocket, type FlavorKey, type MixerPresetKey } from "@/lib/batch-constants";
import {
  buildSaleReceiptData,
  commitSlipSale,
  ensureChatPosTables,
  handleSmartPosCallback,
  handleSmartPosText,
  openQuickPosMenu,
  parseSlipProductCode,
  parseSmartSaleInput,
  suggestSlipMatches,
  undoLastChatSale,
  type CartItem,
  type PosBtn,
  type SmartPosReply,
} from "@/lib/chat-pos.server";
import {
  answerShopConversation,
  ocrSlipWithVision,
  parseNaturalBoilText,
  parseNaturalExpense,
  parseNaturalPocketCommand,
  parseNaturalStockAction,
  parseNaturalWithdrawal,
  undoRecentExpense,
} from "@/lib/bot-brain.server";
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

type TgPhoto = { file_id: string; file_unique_id: string; width?: number; height?: number };
type TgMessage = {
  message_id: number;
  chat: { id: number; type?: string };
  from?: { id: number; first_name?: string; is_bot?: boolean };
  reply_to_message?: { from?: { is_bot?: boolean; username?: string } };
  text?: string;
  caption?: string;
  photo?: TgPhoto[];
};
export type TgUpdate = {
  message?: TgMessage;
  callback_query?: { id: string; data?: string; from: { id: number; first_name?: string }; message?: TgMessage };
};

const API = process.env.TELEGRAM_API_BASE?.trim() || "https://api.telegram.org";
const baht = (n: number) => `฿${Math.round(n).toLocaleString("en-US")}`;
const QUICK_EXP_AMOUNTS = [50, 100, 200, 300, 500, 1000];
const QUICK_SLIP_AMOUNTS = [35, 40, 50, 85, 100, 150];
const RECV_QTY = [5, 10, 20, 50, 100];

type Draft = {
  id: number;
  chat_id: string;
  user_id: string;
  kind: "income" | "expense";
  amount: number | null;
  note: string | null;
  category: string | null;
  file_id: string | null;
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

type TessWorker = Awaited<ReturnType<(typeof import("tesseract.js"))["createWorker"]>>;
let warmWorkerPromise: Promise<TessWorker> | null = null;

async function getWarmWorker(): Promise<TessWorker> {
  if (!warmWorkerPromise) {
    warmWorkerPromise = (async () => {
      const { createWorker } = await import("tesseract.js");
      return createWorker(["eng", "tha"], 1);
    })().catch((e) => {
      warmWorkerPromise = null;
      throw e;
    });
  }
  return warmWorkerPromise;
}

/** Try Vision OCR (Thai slip + Thai cash banknotes) first, then cached warm Tesseract worker (bounded 4.5s). */
async function ocrTgPhotoAmount(fileId: string, chat: number, sql: Sql): Promise<SlipInfo | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return null;
  void tgCall("sendChatAction", { chat_id: chat, action: "typing" });
  try {
    const metaRes = await fetch(`${API}/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`);
    if (!metaRes.ok) return null;
    const meta = (await metaRes.json()) as { ok?: boolean; result?: { file_path?: string } };
    const fp = meta?.result?.file_path;
    if (!fp) return null;
    const imgRes = await fetch(`${API}/file/bot${token}/${fp}`);
    if (!imgRes.ok) return null;
    const buf = Buffer.from(await imgRes.arrayBuffer());

    const vision = await ocrSlipWithVision(buf, "image/jpeg", sql);
    if (vision?.amount) return vision;

    const runOcr = async (): Promise<SlipInfo | null> => {
      const worker = await getWarmWorker();
      try {
        const { data } = await worker.recognize(buf);
        return parseSlipText(data.text);
      } catch {
        warmWorkerPromise = null;
        return null;
      }
    };

    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 4500));
    return await Promise.race([runOcr(), timeout]);
  } catch {
    return null;
  }
}

function isCashDraftNote(note?: string | null) {
  return Boolean(note && /(?:💵|เงินสด|แบงก์|ธนบัตร)/.test(note));
}

async function draftView(sql: Sql, d: Draft): Promise<{ text: string; kb: Kb }> {
  const isInc = d.kind === "income";
  const isCash = isCashDraftNote(d.note);
  const toggle = { text: isInc ? "↔️ เป็นรายจ่าย" : "↔️ เป็นรายรับ", callback_data: `x:${d.id}:k` };
  const cancel = { text: "🚫 ยกเลิก", callback_data: `x:${d.id}:z` };

  if (isInc) {
    const labelIcon = isCash ? "💵" : "📲";
    const srcTitle = isCash ? "ภาพเงินสด" : "สลิปโอนเข้า";
    const head = d.amount ? `<b>คำนวณรายรับ +${baht(Number(d.amount))}</b>` : `${srcTitle} · ยังไม่ระบุยอด`;
    const note = d.note ? `\n📝 ${esc(d.note)}` : "";
    const slip = d.file_uid ? `\n📷 ตรวจ${isCash ? "ภาพเงินสด" : "สลิป"}แล้ว (กันบันทึกซ้ำอัตโนมัติ)` : "";

    if (!d.amount) {
      const amts = QUICK_SLIP_AMOUNTS.map((n) => ({ text: `฿${n}`, callback_data: `x:${d.id}:a:${n}` }));
      return {
        text: `${labelIcon} <b>${srcTitle} · ${head}</b>${note}${slip}\n\nเลือกยอดเงินเพื่อแนะนำรายการสินค้าที่ตรงกัน 👇`,
        kb: [amts.slice(0, 3), amts.slice(3), [{ text: "✏️ พิมพ์ยอดเงินเอง", callback_data: `x:${d.id}:ask` }], [toggle, cancel]],
      };
    }

    const suggestions = await suggestSlipMatches(sql, Number(d.amount));
    const rows: Kb = [];
    for (const o of suggestions.orders.slice(0, 2)) {
      rows.push([
        {
          text: `🔗 ยืนยันออเดอร์ ${o.code} · ฿${Math.round(o.total)}`,
          callback_data: `x:${d.id}:o:${o.code}`,
        },
      ]);
    }
    const prodBtns = suggestions.products.slice(0, 6).map((p) => ({
      text: `🎯 ${p.shortLabel}`,
      callback_data: `x:${d.id}:m:${p.code}`,
    }));
    for (let i = 0; i < prodBtns.length; i += 2) rows.push(prodBtns.slice(i, i + 2));
    rows.push([{ text: `${labelIcon} บันทึกรายรับ (ไม่ระบุสินค้า)`, callback_data: `x:${d.id}:c:income` }]);
    rows.push([{ text: "✏️ แก้ยอด", callback_data: `x:${d.id}:ask` }, toggle, cancel]);

    const hintLines: string[] = [];
    if (suggestions.orders.length > 0) hintLines.push(`• พบออเดอร์รอจ่ายยอดตรงกัน ${suggestions.orders.length} บิล`);
    if (suggestions.products.length > 0) hintLines.push(`• แนะนำจับคู่สินค้าตรงยอด ${baht(Number(d.amount))} กดยืนยันได้เลย 👇`);
    else hintLines.push("กดบันทึกรายรับ หรือแก้ยอดให้ตรงได้เลย 👇");

    return {
      text: `${labelIcon} <b>${srcTitle}</b> · ${head}${note}${slip}\n\n${hintLines.join("\n")}`,
      kb: rows,
    };
  }

  // Expense draft flow (select Category + Pocket 1 or 2 correlated with available balance)
  const head = d.amount ? `<b>${baht(Number(d.amount))}</b> · 💸 รายจ่าย` : "💸 รายจ่าย · ยังไม่ระบุยอด";
  const note = d.note ? `\n📝 ${esc(d.note)}` : "";
  const slip = d.file_uid ? "\n📷 แนบสลิป/รูปแล้ว (กันบันทึกซ้ำอัตโนมัติ)" : "";

  if (!d.amount) {
    const amts = QUICK_EXP_AMOUNTS.map((n) => ({ text: `฿${n}`, callback_data: `x:${d.id}:a:${n}` }));
    return {
      text: `🧾 ${head}${note}${slip}\n\nเลือกยอด หรือกด ✏️ แล้วพิมพ์ตัวเลข 👇`,
      kb: [amts.slice(0, 3), amts.slice(3), [{ text: "✏️ พิมพ์ยอดเอง", callback_data: `x:${d.id}:ask` }], [toggle, cancel]],
    };
  }

  const [balances, pkState] = await Promise.all([getPocketBalances(sql), getDraftPocket(sql, d.id)]);
  const split = computePocketSplit(Number(d.amount), pkState.p1, pkState.p2, balances);
  const splitLine = split.pocket2
    ? `🔀 <b>จ่ายผสม 2 ส่วน:</b> ${pocketMeta(split.pocket1).icon} ${baht(split.pocket1Amount)} + ${pocketMeta(split.pocket2).icon} ${baht(split.pocket2Amount)}`
    : `${pocketMeta(split.pocket1).icon} จ่ายจาก <b>${pocketMeta(split.pocket1).label}</b>` +
      (split.shortfall > 0 ? ` ⚠️ <i>(ไม่พอ ขาด ${baht(split.shortfall)} · กดผสม 2 ส่วนได้เลย)</i>` : "");

  const text =
    `🧾 ${head}${note}${slip}\n` +
    `${splitLine}\n` +
    `<i>มีอยู่: 💵 สด ${baht(balances.counterCash.available)} · 🏦 พักทุน ${baht(balances.workingCapital.available)} · 💳 สำรองค้าง ${baht(balances.advance.pendingReimburse)}</i>\n\n` +
    `เลือกส่วนเงิน & หมวดรายจ่ายเพื่อบันทึก 👇`;

  const pocketBtns = EXPENSE_POCKETS.map((p) => {
    const on = pkState.p1 === p.key && !pkState.p2;
    return {
      text: `${on ? "✅ " : ""}${p.icon}${p.short}`,
      callback_data: `x:${d.id}:pk:${p.key}`,
    };
  });
  const rows: Kb = [pocketBtns];
  if (split.shortfall > 0 || pkState.p2) {
    rows.push([{ text: `${pkState.p2 ? "✅ " : ""}🔀 จ่ายผสม 2 ส่วนให้พอดี (${baht(Number(d.amount))})`, callback_data: `x:${d.id}:pk:split` }]);
  }

  const guess = guessCat(`${d.note ?? ""}`);
  const cats = [...BOT_CATS].sort((a, b) => (a.key === guess ? -1 : b.key === guess ? 1 : 0));
  const btns = cats.map((c) => ({ text: `${c.key === guess ? "⭐ " : ""}${c.icon} ${c.label}`, callback_data: `x:${d.id}:c:${c.key}` }));
  for (let i = 0; i < btns.length; i += 2) rows.push(btns.slice(i, i + 2));
  rows.push([{ text: "✏️ แก้ยอด", callback_data: `x:${d.id}:ask` }, toggle, cancel]);
  return { text, kb: rows };
}

async function getDraftPocket(sql: Sql, draftId: number): Promise<{ p1: ExpensePocket; p2: ExpensePocket | null }> {
  await ensureChatPosTables(sql);
  const r = await sql<{ value: string }>`select value from bot_config where key = ${`exp_pk:${draftId}`} limit 1`;
  if (!r[0]) return { p1: "counter_cash", p2: null };
  try {
    const v = JSON.parse(r[0].value) as { p1?: ExpensePocket; p2?: ExpensePocket | null };
    return {
      p1: v.p1 === "working_capital" || v.p1 === "advance" ? v.p1 : "counter_cash",
      p2: v.p2 === "counter_cash" || v.p2 === "working_capital" || v.p2 === "advance" ? v.p2 : null,
    };
  } catch {
    return { p1: "counter_cash", p2: null };
  }
}

async function setDraftPocket(sql: Sql, draftId: number, state: { p1: ExpensePocket; p2: ExpensePocket | null }) {
  await ensureChatPosTables(sql);
  await sql`
    insert into bot_config (key, value, updated_at)
    values (${`exp_pk:${draftId}`}, ${JSON.stringify(state)}, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
}

async function getDraft(sql: Sql, id: number) {
  const r = await sql<Draft>`select id::int as id, chat_id, user_id, kind, amount::float8 as amount, note, category, file_id, file_uid, awaiting from telegram_drafts where id = ${id}`;
  return r[0] ?? null;
}

async function newDraft(sql: Sql, p: { chat: string; user: string; amount: number | null; note: string | null; fileId?: string; fileUid?: string; kind?: "income" | "expense"; awaiting?: boolean }) {
  await sql`delete from telegram_drafts where created_at < now() - interval '2 days'`;
  const awaitFlag = p.awaiting ?? p.amount == null;
  const r = await sql<{ id: number }>`
    insert into telegram_drafts (chat_id, user_id, kind, amount, note, file_id, file_uid, awaiting)
    values (${p.chat}, ${p.user}, ${p.kind ?? "expense"}, ${p.amount}, ${p.note}, ${p.fileId ?? null}, ${p.fileUid ?? null}, ${awaitFlag})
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

/** Send an animated card (GIF) → static PNG → plain text, whichever works first. */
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

/** Emit the dedicated Completed Sale Receipt Card after confirming a slip match or POS order. */
async function sendCompletedSaleCard(
  sql: Sql,
  chat: string | number,
  sale: { orderCode: string; total: number; method: "cash" | "qr" | "transfer"; items: CartItem[]; staffName: string },
  kb?: Kb,
) {
  try {
    const cards = await import("@/lib/bot-cards.server");
    const receipt = await buildSaleReceiptData(sql, sale);
    const cap =
      `✅ <b>ออเดอร์ ${esc(receipt.orderCode)} · เสร็จสิ้น</b>\n` +
      `💰 รายรับ <b>+${baht(receipt.incomeAmount)}</b>\n` +
      `🛍 สินค้า: <b>${esc(receipt.productSummary)}</b>\n` +
      `👤 ทำรายการโดย: <b>${esc(receipt.staffName)}</b>\n` +
      `📅 วันที่: ${esc(receipt.dateText)}\n` +
      `📦 คงเหลือ: <b>${esc(receipt.remainingText)}</b>\n` +
      `🔥 ขายแล้ววันนี้: <b>${esc(receipt.soldTodayText)}</b>`;
    await sendCard(chat, () => cards.saleReceiptCard(receipt), cap, kb ?? MAIN_KB, undefined, () => cards.saleReceiptGif(receipt));
  } catch (e) {
    console.error("saleReceiptCard failed", e);
  }
}

/* ---------------- Mixer & Ice Presets + 3-Pocket Wallet Menu (`c:exp`, `mx:*`, `pk:*`) ---------------- */
async function expenseAndMixerHub(sql: Sql): Promise<{ text: string; kb: Kb }> {
  const b = await getPocketBalances(sql);
  const mixerRows: Kb = [
    [
      { text: "🥥 น้ำตาลสด 25฿×ขวด", callback_data: "mx:pick:palm_sugar" },
      { text: "🍹 ติ่งฟง 85฿×ขวด", callback_data: "mx:pick:dingfong" },
    ],
    [
      { text: "🧊 น้ำแข็ง 50฿×กระสอบ", callback_data: "mx:pick:ice_sack" },
      { text: "👷 พนักงานเบิก (ชื่อ X)", callback_data: "c:draw" },
    ],
    [
      { text: "Syrup ❤️ แดง", callback_data: "mx:pick:syrup_red" },
      { text: "Syrup 🤍 เงิน", callback_data: "mx:pick:syrup_silver" },
      { text: "Syrup 🐔 ไก่", callback_data: "mx:pick:syrup_kai" },
    ],
    [
      { text: "💵 เติมเก๊ะ +฿500", callback_data: "pk:top:counter_cash:500" },
      { text: "🏦 เติมพักทุน +฿1,000", callback_data: "pk:top:working_capital:1000" },
    ],
    ...(b.advance.pendingReimburse > 0
      ? [
          [
            { text: `✅ คืนสำรองจากสด (${baht(b.advance.pendingReimburse)})`, callback_data: "pk:clr:counter_cash" },
            { text: `✅ คืนจากพักทุน`, callback_data: "pk:clr:working_capital" },
          ],
        ]
      : []),
    QUICK_EXP_AMOUNTS.slice(0, 3).map((n) => ({ text: `💸 อื่นๆ ฿${n}`, callback_data: `q:${n}` })),
    QUICK_EXP_AMOUNTS.slice(3).map((n) => ({ text: `💸 อื่นๆ ฿${n}`, callback_data: `q:${n}` })),
  ];
  return {
    text:
      `🧾 <b>ลงรายจ่ายด่วน · มิกเซอร์ · กระเป๋าเงิน 3 ส่วน</b>\n` +
      `• 💵 สดหน้าเคาน์เตอร์: <b>${baht(b.counterCash.available)}</b>\n` +
      `• 🏦 เงินพักทุน: <b>${baht(b.workingCapital.available)}</b>\n` +
      `• 💳 สำรองจ่ายค้างคืน: <b>${baht(b.advance.pendingReimburse)}</b>\n\n` +
      `<i>ระบบหักเงินและแบ่งจ่าย 2 ส่วนให้อัตโนมัติตามยอดที่มี</i> 👇`,
    kb: mixerRows,
  };
}

async function handlePocketCallback(cq: NonNullable<TgUpdate["callback_query"]>, dest: number, msgId: number | undefined) {
  const sql = await getSql();
  const [, act, p1, amtStr] = (cq.data ?? "").split(":");
  const by = cq.from.first_name ?? "staff";
  const edit = (text: string, kb?: Kb) =>
    msgId ? tgCall("editMessageText", { chat_id: dest, message_id: msgId, text, parse_mode: "HTML", reply_markup: { inline_keyboard: kb ?? [] } }) : sendTelegram(dest, text, kb);

  if (act === "top") {
    const pocket = p1 === "counter_cash" ? "counter_cash" : "working_capital";
    const delta = Math.max(1, Math.round(Number(amtStr) || 500));
    await adjustPocketBalance(sql, {
      pocket,
      delta,
      note: pocket === "counter_cash" ? "เติมเงินทอนหน้าเคาน์เตอร์ (Telegram)" : "เติมเงินพักทุน (Telegram)",
      staff: `tg:${by}`,
    });
    const hub = await expenseAndMixerHub(sql);
    await edit(`✅ เติม<b>${pocketMeta(pocket).label}</b> +${baht(delta)} แล้ว\n\n${hub.text}`, hub.kb);
    return;
  }

  if (act === "clr") {
    const payFrom = p1 === "working_capital" ? "working_capital" : "counter_cash";
    try {
      const res = await clearAdvanceReimbursements(sql, { payFromPocket: payFrom, staff: `tg:${by}` });
      const hub = await expenseAndMixerHub(sql);
      await edit(`✅ เคลียร์คืนยอดสำรองจ่าย <b>${baht(res.cleared)}</b> จาก <b>${pocketMeta(payFrom).label}</b> แล้ว\n\n${hub.text}`, hub.kb);
    } catch (e) {
      await sendTelegram(dest, `⚠️ ${esc(e instanceof Error ? e.message : "เคลียร์คืนไม่สำเร็จ")}`);
    }
  }
}

async function handleMixerCallback(cq: NonNullable<TgUpdate["callback_query"]>, dest: number, msgId: number | undefined) {
  const sql = await getSql();
  const [, act, key, qtyStr] = (cq.data ?? "").split(":");
  const by = cq.from.first_name ?? "staff";
  const edit = (text: string, kb?: Kb) =>
    msgId ? tgCall("editMessageText", { chat_id: dest, message_id: msgId, text, parse_mode: "HTML", reply_markup: { inline_keyboard: kb ?? [] } }) : sendTelegram(dest, text, kb);

  const preset = MIXER_PRESETS.find((m) => m.key === key);
  if (!preset) return void (await edit("ไม่พบรายการมิกเซอร์นี้"));

  if (act === "pick") {
    const qtyBtns = preset.quickQtys.map((q) => ({
      text: `×${q}${preset.unit} (${baht(q * preset.unitPrice)})`,
      callback_data: `mx:do:${preset.key}:${q}`,
    }));
    const rows: Kb = [];
    for (let i = 0; i < qtyBtns.length; i += 2) rows.push(qtyBtns.slice(i, i + 2));
    rows.push([{ text: "↩️ กลับเมนูรายจ่าย", callback_data: "c:exp" }]);
    await edit(
      `${preset.icon} <b>${esc(preset.label)}</b> (${baht(preset.unitPrice)} / ${preset.unit})\nหมวด: <b>${esc(preset.category)}</b>\n\nเลือกจำนวนที่จ่ายเพื่อบันทึกรายจ่ายทันที 👇`,
      rows,
    );
    return;
  }

  if (act === "do") {
    const qty = Math.max(1, Math.min(500, Number(qtyStr) || 1));
    const r = await recordMixerPresetExpense(sql, {
      presetKey: preset.key as MixerPresetKey,
      qty,
      staff: `tg:${by}`,
    });
    await edit(`✅ บันทึกรายจ่าย <b>${esc(r.desc)}</b> = <b>${baht(r.amount)}</b> (${esc(r.category)} · ${esc(r.pocketLabel)})`);
    const totals = await todayTotals(sql);
    const cards = await import("@/lib/bot-cards.server");
    const entry = { kind: "expense" as const, amount: r.amount, category: r.category, note: `${r.desc} · ${r.pocketLabel}`, by };
    const cap = `🧾 บันทึกแล้ว <b>-${baht(r.amount)}</b> · ${esc(r.desc)}\n📒 วันนี้ รายรับ <b>${baht(totals.income)}</b> · รายจ่าย <b>${baht(totals.expense)}</b>`;
    await sendCard(dest, () => cards.entryCard(entry, totals), cap, MAIN_KB, undefined, async () => cards.summaryGif(await ledgerSnapshot(sql), entry));
    await refreshLiveBoards();
  }
}

/* ---------------- Quick Auto-Expense Pocket Switch & Undo (`ux:pk:*`, `ux:del:*`) ---------------- */
function quickExpenseKb(entryId: number): Kb {
  return [
    [
      { text: "💵 สดเก๊ะ", callback_data: `ux:pk:${entryId}:counter_cash` },
      { text: "🏦 พักทุน", callback_data: `ux:pk:${entryId}:working_capital` },
      { text: "💳 สำรอง", callback_data: `ux:pk:${entryId}:advance` },
    ],
    [
      { text: "🔀 ผสม 2 ส่วน", callback_data: `ux:pk:${entryId}:split` },
      { text: "↩️ ยกเลิกรายการนี้", callback_data: `ux:del:${entryId}` },
    ],
  ];
}

async function handleQuickExpenseCallback(cq: NonNullable<TgUpdate["callback_query"]>, dest: number, msgId: number | undefined) {
  const sql = await getSql();
  const [, act, idStr, mode] = (cq.data ?? "").split(":");
  const entryId = Number(idStr);
  const edit = (text: string, kb?: Kb) =>
    msgId ? tgCall("editMessageText", { chat_id: dest, message_id: msgId, text, parse_mode: "HTML", reply_markup: { inline_keyboard: kb ?? [] } }) : sendTelegram(dest, text, kb);
  if (!(entryId > 0)) return;

  if (act === "del") {
    const row = await sql<{ id: number; amount: number; category: string }>`
      select id::int as id, amount::float8 as amount, category from ledger_entries where id = ${entryId} limit 1`;
    if (!row[0]) return void (await edit("⌛ รายการนี้ถูกลบไปแล้ว"));
    await sql`delete from staff_withdrawals where ledger_id = ${entryId}`;
    await sql`delete from ledger_entries where id = ${entryId}`;
    const b = await getPocketBalances(sql);
    await edit(
      `↩️ <b>ยกเลิกรายจ่าย ${baht(row[0].amount)} (${esc(row[0].category)}) แล้ว</b>\n` +
        `คืนยอดเข้ากระเป๋าเรียบร้อย: 💵 สดเก๊ะ <b>${baht(b.counterCash.available)}</b> · 🏦 พักทุน <b>${baht(b.workingCapital.available)}</b>`,
    );
    await refreshLiveBoards();
    return;
  }

  if (act === "pk" && mode) {
    const curRows = await sql<{
      id: number;
      amount: number;
      category: string;
      note: string | null;
      pocket: string | null;
      pocket_amount: number | null;
      pocket2: string | null;
      pocket2_amount: number | null;
      advance_cleared: boolean | null;
    }>`
      select id::int as id, amount::float8 as amount, category, note, pocket, pocket_amount::float8 as pocket_amount,
             pocket2, pocket2_amount::float8 as pocket2_amount, advance_cleared
      from ledger_entries where id = ${entryId} and kind = 'expense' limit 1`;
    const cur = curRows[0];
    if (!cur) return void (await edit("⌛ ไม่พบรายการรายจ่ายนี้แล้ว"));

    // Temporarily neutralize this row's pocket deduction so resolveExpensePockets sees true live available balances
    await sql`
      update ledger_entries
      set pocket = 'advance', pocket_amount = 0, pocket2 = null, pocket2_amount = 0, advance_cleared = true
      where id = ${entryId}`;

    try {
      const wantSplit = mode === "split";
      const p1: ExpensePocket = wantSplit
        ? "counter_cash"
        : mode === "working_capital" || mode === "advance"
          ? mode
          : "counter_cash";
      const p2: ExpensePocket | null = wantSplit ? "working_capital" : null;
      const resolved = await resolveExpensePockets(sql, cur.amount, {
        pocket: p1,
        pocket2: p2,
        autoSplit: wantSplit,
      });
      await sql`
        update ledger_entries
        set pocket = ${resolved.pocket},
            pocket_amount = ${resolved.pocketAmount},
            pocket2 = ${resolved.pocket2},
            pocket2_amount = ${resolved.pocket2Amount},
            advance_cleared = false
        where id = ${entryId}`;

      const b = await getPocketBalances(sql);
      await edit(
        `✅ <b>อัปเดตส่วนเงินแล้ว · -${baht(cur.amount)}</b> (${esc(cur.category)})\n` +
          `${cur.note ? `📝 ${esc(cur.note)}\n` : ""}` +
          `💼 จ่ายจาก: <b>${esc(resolved.label)}</b>\n` +
          `<i>คงเหลือ: 💵 สด ${baht(b.counterCash.available)} · 🏦 พักทุน ${baht(b.workingCapital.available)} · 💳 สำรองค้าง ${baht(b.advance.pendingReimburse)}</i>`,
        quickExpenseKb(entryId),
      );
      await refreshLiveBoards();
    } catch (e) {
      await sql`
        update ledger_entries
        set pocket = ${cur.pocket ?? "counter_cash"},
            pocket_amount = ${cur.pocket_amount ?? cur.amount},
            pocket2 = ${cur.pocket2},
            pocket2_amount = ${cur.pocket2_amount ?? 0},
            advance_cleared = ${Boolean(cur.advance_cleared)}
        where id = ${entryId}`;
      await sendTelegram(dest, `⚠️ ${esc(e instanceof Error ? e.message : "เปลี่ยนกระเป๋าเงินไม่สำเร็จ")}`);
    }
  }
}

/* ---------------- Staff Withdrawal Menu (`c:draw`, `/draw`, `เบิก ชื่อ ยอด`, `dw:*`) ---------------- */
const DEFAULT_EMPLOYEES = ["บอส", "แบงค์", "เอ็ม", "บอย"];

async function drawMenu(sql: Sql, presetAmount?: number | null): Promise<{ text: string; kb: Kb }> {
  await ensureBatchAndWithdrawalTables(sql);
  const recent = await sql<{ employee_name: string }>`
    select employee_name from staff_withdrawals order by created_at desc limit 20`;
  const names = [...new Set([...recent.map((r) => r.employee_name), ...DEFAULT_EMPLOYEES])].slice(0, 8);
  const btns = names.map((n) => ({
    text: `👷 ${n}${presetAmount ? ` (${baht(presetAmount)})` : ""}`,
    callback_data: presetAmount ? `dw:do:${n.slice(0, 16)}:${Math.round(presetAmount)}` : `dw:emp:${n.slice(0, 20)}`,
  }));
  const kb: Kb = [];
  for (let i = 0; i < btns.length; i += 2) kb.push(btns.slice(i, i + 2));
  kb.push([{ text: "🧾 กลับเมนูรายจ่าย", callback_data: "c:exp" }]);
  return {
    text: presetAmount
      ? `👷 <b>เบิกเงิน ${baht(presetAmount)} · ใครเป็นคนเบิกครับ?</b>\nกดเลือกชื่อพนักงานด้านล่าง 👇`
      : `👷 <b>เมนูพนักงานเบิก (ระบุชื่อ X)</b>\n• กดเลือกชื่อพนักงานด้านล่างเพื่อเบิกเงิน\n• หรือพิมพ์ด่วนได้เลย เช่น <code>เบิก บอย 300</code> หรือ <code>บอย เบิก 500 ค่าข้าว</code>`,
    kb,
  };
}

async function commitWithdrawalAndNotify(
  sql: Sql,
  chat: string | number,
  by: string,
  employeeName: string,
  amount: number,
  note?: string | null,
  pocket?: ExpensePocket,
) {
  const res = await recordStaffWithdrawal(sql, {
    employeeName,
    amount,
    note,
    staff: `tg:${by}`,
    pocket,
    autoSplit: pocket == null,
  });
  const cap =
    `👷 <b>พนักงานเบิกเงิน · ${esc(employeeName)}</b>\n` +
    `💸 ยอดเบิกครั้งนี้: <b>-${baht(amount)}</b> (${esc(res.pocketLabel)})${note ? `\n📝 ${esc(note)}` : ""}\n` +
    `📊 รวมเบิกวันนี้: <b>${baht(res.todayTotal)}</b> · เดือนนี้: <b>${baht(res.monthTotal)}</b>`;
  const totals = await todayTotals(sql);
  const cards = await import("@/lib/bot-cards.server");
  const entry = {
    kind: "expense" as const,
    amount,
    category: "พนักงานเบิก",
    note: `${employeeName}${note ? ` · ${note}` : ""} · ${res.pocketLabel}`,
    by,
  };
  await sendCard(chat, () => cards.entryCard(entry, totals), cap, MAIN_KB, undefined, async () => cards.summaryGif(await ledgerSnapshot(sql), entry));
  await refreshLiveBoards();
}

async function handleDrawCallback(cq: NonNullable<TgUpdate["callback_query"]>, dest: number, msgId: number | undefined) {
  const sql = await getSql();
  const [, act, empName, amtStr] = (cq.data ?? "").split(":");
  const by = cq.from.first_name ?? "staff";
  const edit = (text: string, kb?: Kb) =>
    msgId ? tgCall("editMessageText", { chat_id: dest, message_id: msgId, text, parse_mode: "HTML", reply_markup: { inline_keyboard: kb ?? [] } }) : sendTelegram(dest, text, kb);

  if (act === "amt" && empName) {
    const presetAmt = Math.round(Number(empName));
    if (presetAmt > 0) {
      const dm = await drawMenu(sql, presetAmt);
      await edit(dm.text, dm.kb);
      return;
    }
  }

  if (act === "emp" && empName) {
    const amts = [100, 200, 300, 500, 1000, 1500].map((a) => ({
      text: `💸 ${baht(a)}`,
      callback_data: `dw:do:${empName}:${a}`,
    }));
    const kb: Kb = [amts.slice(0, 3), amts.slice(3), [{ text: "↩️ เปลี่ยนชื่อพนักงาน", callback_data: "c:draw" }]];
    await edit(`👷 <b>พนักงานเบิก · ${esc(empName)}</b>\nเลือกยอดที่ต้องการเบิก (หรือพิมพ์ <code>เบิก ${esc(empName)} 400</code>) 👇`, kb);
    return;
  }

  if (act === "do" && empName && amtStr) {
    const amt = Math.round(Number(amtStr));
    if (!(amt > 0)) return;
    await edit(`⏳ กำลังบันทึก <b>${esc(empName)}</b> เบิก <b>${baht(amt)}</b>...`);
    await commitWithdrawalAndNotify(sql, dest, by, empName, amt, null);
  }
}

/* ---------------- Interactive Boil Pot Calculator (`c:boil`, `/boil`, `bl:*`) ---------------- */
type BoilDraftState = {
  flavor: FlavorKey;
  palm: number;
  dingfong: number;
  syrup: number;
  syrupCost: number;
  ice: number;
  other: number;
  yield: number;
  mins: number;
};

const DEFAULT_BOIL: BoilDraftState = {
  flavor: "red",
  palm: 4,
  dingfong: 1,
  syrup: 1,
  syrupCost: 60,
  ice: 2,
  other: 0,
  yield: 30,
  mins: 45,
};

async function loadBoilDraft(sql: Sql, uid: string): Promise<BoilDraftState> {
  await ensureChatPosTables(sql);
  const key = `boil_draft:${uid}`;
  const r = await sql<{ value: string }>`select value from bot_config where key = ${key} limit 1`;
  if (!r[0]) return { ...DEFAULT_BOIL };
  try {
    return { ...DEFAULT_BOIL, ...(JSON.parse(r[0].value) as Partial<BoilDraftState>) };
  } catch {
    return { ...DEFAULT_BOIL };
  }
}

async function saveBoilDraft(sql: Sql, uid: string, s: BoilDraftState) {
  await ensureChatPosTables(sql);
  await sql`
    insert into bot_config (key, value, updated_at)
    values (${`boil_draft:${uid}`}, ${JSON.stringify(s)}, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
}

function boilDraftView(s: BoilDraftState): { text: string; kb: Kb } {
  const meta = FLAVOR_META[s.flavor];
  const palmCost = s.palm * 25;
  const dingCost = s.dingfong * 85;
  const syrupTotal = s.syrup * s.syrupCost;
  const iceCost = s.ice * 50;
  const totalCost = palmCost + dingCost + syrupTotal + iceCost + s.other;
  const perBottle = Math.round((totalCost / Math.max(1, s.yield)) * 100) / 100;
  const marginPerBottle = Math.round((meta.price - perBottle) * 100) / 100;

  const text =
    `🫖 <b>หม้อต้มสมุนไพร & คำนวณต้นทุนหม้อนี้</b>\n` +
    `รสชาติ: <b>${meta.emoji} ${meta.label} (${meta.syrupLabel})</b>\n` +
    `━━━━━━━━━━━━━━\n` +
    `• 🥥 น้ำตาลสด (25฿): <b>${s.palm} ขวด</b> = ${baht(palmCost)}\n` +
    `• 🍹 ติ่งฟง (85฿): <b>${s.dingfong} ขวด</b> = ${baht(dingCost)}\n` +
    `• 🧪 ${meta.syrupLabel} (${s.syrupCost}฿): <b>${s.syrup} ขวด</b> = ${baht(syrupTotal)}\n` +
    `• 🧊 น้ำแข็ง (50฿/กระสอบ): <b>${s.ice} กระสอบ</b> = ${baht(iceCost)}\n` +
    `━━━━━━━━━━━━━━\n` +
    `💰 ต้นทุนหม้อนี้รวม: <b>${baht(totalCost)}</b>\n` +
    `🍼 ได้จำนวน: <b>${s.yield} ขวด</b> (เฉลี่ย <b>฿${perBottle}/ขวด</b> · กำไร +฿${marginPerBottle}/ขวด)\n` +
    `⏱ ต้มนาน: <b>${s.mins} นาที</b>\n\n` +
    `กดปรับสูตรด้านล่าง แล้วกด ✅ บันทึกหม้อต้ม 👇`;

  const kb: Kb = [
    [
      { text: `${s.flavor === "red" ? "✅ " : ""}❤️ แดง`, callback_data: "bl:flv:red" },
      { text: `${s.flavor === "silver" ? "✅ " : ""}🤍 เงิน`, callback_data: "bl:flv:silver" },
      { text: `${s.flavor === "kai" ? "✅ " : ""}🐔 ไก่`, callback_data: "bl:flv:kai" },
    ],
    [
      { text: `🥥 น้ำตาลสด -1`, callback_data: "bl:palm:-1" },
      { text: `🥥 +1 (${s.palm})`, callback_data: "bl:palm:1" },
      { text: `🍹 ติ่งฟง -1`, callback_data: "bl:ding:-1" },
      { text: `🍹 +1 (${s.dingfong})`, callback_data: "bl:ding:1" },
    ],
    [
      { text: `${meta.emoji} ไซรัป -1`, callback_data: "bl:syr:-1" },
      { text: `${meta.emoji} ไซรัป +1 (${s.syrup})`, callback_data: "bl:syr:1" },
      { text: `🧊 น้ำแข็ง -1`, callback_data: "bl:ice:-1" },
      { text: `🧊 +1 (${s.ice})`, callback_data: "bl:ice:1" },
    ],
    [
      { text: s.yield === 20 ? "✅ 20ขวด" : "🍼 20ขวด", callback_data: "bl:yld:20" },
      { text: s.yield === 30 ? "✅ 30ขวด" : "🍼 30ขวด", callback_data: "bl:yld:30" },
      { text: s.yield === 40 ? "✅ 40ขวด" : "🍼 40ขวด", callback_data: "bl:yld:40" },
      { text: s.yield === 50 ? "✅ 50ขวด" : "🍼 50ขวด", callback_data: "bl:yld:50" },
    ],
    [
      { text: s.mins === 30 ? "✅ 30น." : "⏱ 30น.", callback_data: "bl:min:30" },
      { text: s.mins === 45 ? "✅ 45น." : "⏱ 45น.", callback_data: "bl:min:45" },
      { text: s.mins === 60 ? "✅ 60น." : "⏱ 60น.", callback_data: "bl:min:60" },
      { text: s.mins === 90 ? "✅ 90น." : "⏱ 90น.", callback_data: "bl:min:90" },
    ],
    [
      { text: `✅ บันทึกหม้อต้ม & เติมสต๊อก (+${s.yield} ขวด)`, callback_data: "bl:save" },
    ],
  ];
  return { text, kb };
}

async function handleBoilCallback(cq: NonNullable<TgUpdate["callback_query"]>, dest: number, msgId: number | undefined) {
  const sql = await getSql();
  const uid = String(cq.from.id);
  const by = cq.from.first_name ?? "staff";
  const [, act, val] = (cq.data ?? "").split(":");
  const edit = (text: string, kb?: Kb) =>
    msgId ? tgCall("editMessageText", { chat_id: dest, message_id: msgId, text, parse_mode: "HTML", reply_markup: { inline_keyboard: kb ?? [] } }) : sendTelegram(dest, text, kb);

  const s = await loadBoilDraft(sql, uid);
  if (act === "flv" && (val === "red" || val === "silver" || val === "kai")) s.flavor = val;
  if (act === "palm") s.palm = Math.max(0, Math.min(100, s.palm + Number(val)));
  if (act === "ding") s.dingfong = Math.max(0, Math.min(100, s.dingfong + Number(val)));
  if (act === "syr") s.syrup = Math.max(0, Math.min(100, s.syrup + Number(val)));
  if (act === "ice") s.ice = Math.max(0, Math.min(100, s.ice + Number(val)));
  if (act === "yld") s.yield = Math.max(1, Math.min(500, Number(val) || 30));
  if (act === "min") s.mins = Math.max(1, Math.min(1440, Number(val) || 45));

  if (act === "save") {
    const b = await recordBoilBatch(sql, {
      flavor: s.flavor,
      palmSugarQty: s.palm,
      dingfongQty: s.dingfong,
      syrupFlavor: s.flavor,
      syrupQty: s.syrup,
      syrupUnitCost: s.syrupCost,
      iceSackQty: s.ice,
      leafOtherCost: s.other,
      bottlesYield: s.yield,
      boilMinutes: s.mins,
      addToStock: true,
      logExpense: false,
      staff: `tg:${by}`,
    });
    const meta = FLAVOR_META[b.flavor];
    await edit(
      `✅ <b>บันทึกหม้อต้ม ${esc(b.batchCode)} สำเร็จ!</b>\n` +
        `${meta.emoji} สูตร: <b>${meta.label} (${meta.syrupLabel})</b>\n` +
        `💰 ต้นทุนหม้อนี้: <b>${baht(b.totalCost)}</b>\n` +
        `🍼 ได้ทั้งหมด: <b>${b.bottlesYield} ขวด</b> (เฉลี่ย <b>฿${b.costPerBottle}/ขวด</b>)\n` +
        `⏱ เวลาต้ม: <b>${b.boilMinutes} นาที</b>\n` +
        `📦 เติมเข้าสต๊อก +${b.bottlesYield} ขวด เรียบร้อยแล้ว!`,
      [[{ text: "🫖 ต้มหม้อต่อไป", callback_data: "c:boil" }, { text: "📦 ดูสต๊อก", callback_data: "c:stock" }]],
    );
    await refreshLiveBoards();
    return;
  }

  await saveBoilDraft(sql, uid, s);
  const v = boilDraftView(s);
  await edit(v.text, v.kb);
}

/* ---------------- Main Cards & Commands ---------------- */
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
  const sql = await getSql();
  if (["stock", "low", "today", "menu", "vault"].includes(cmd) && (await cardCommand(cmd, chat, replyTo))) return;

  if (cmd === "boil") {
    const s = await loadBoilDraft(sql, userId);
    const v = boilDraftView(s);
    await sendTelegram(chat, v.text, v.kb);
    return;
  }

  if (cmd === "pocket" || cmd === "pockets") {
    const hub = await expenseAndMixerHub(sql);
    await sendTelegram(chat, hub.text, hub.kb);
    return;
  }

  if (cmd === "draw") {
    const rest = text.trim().split(/\s+/).slice(1).join(" ").trim();
    const m = rest.match(/^(\S+)\s+(\d[\d,]*(?:\.\d{1,2})?)\s*(.*)$/);
    if (m) {
      await commitWithdrawalAndNotify(sql, chat, name, m[1], Number(m[2].replace(/,/g, "")), m[3] || null);
      return;
    }
    const v = await drawMenu(sql);
    await sendTelegram(chat, v.text, v.kb);
    return;
  }

  if (cmd === "sweep") {
    const body = text.trim().split(/\s+/).slice(1).join(" ");
    const parsed = parseAmountText(body);
    if (!parsed) {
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
    const parsed = parseAmountText(body);
    const d = await newDraft(sql, { chat: String(chat), user: userId, amount: parsed?.amount ?? null, note: parsed?.note ?? (body && !parsed ? body : null), kind: cmd.startsWith("i") ? "income" : "expense" });
    const dv = await draftView(sql, d);
    await sendTelegram(chat, dv.text, dv.kb);
    return;
  }
  const reply = await handleTelegramMessage(userId, name, text);
  await sendTelegram(chat, reply, MAIN_KB);
  if (["add", "sell", "set", "done"].includes(cmd)) await refreshLiveBoards();
}

async function saveDraft(sql: Sql, d: Draft, catKey: string, by: string) {
  const cat = BOT_CATS.find((c) => c.key === catKey) ?? BOT_CATS[BOT_CATS.length - 1];
  const category = d.kind === "income" ? "ลูกค้าโอน" : cat.label;
  const pkState = d.kind === "expense" ? await getDraftPocket(sql, d.id) : { p1: "counter_cash" as ExpensePocket, p2: null };
  const res = await addEntry(sql, {
    kind: d.kind,
    amount: Number(d.amount),
    category,
    note: d.note,
    slipRef: d.file_uid ? `tg:${d.file_uid}` : null,
    staff: `tg:${by}`.slice(0, 40),
    pocket: pkState.p1,
    pocket2: pkState.p2,
  });
  if (res.duplicate) return { ok: false as const, category, pocketLabel: "" };
  await sql`delete from telegram_drafts where id = ${d.id}`;
  await sql`delete from bot_config where key = ${`exp_pk:${d.id}`}`;
  return { ok: true as const, category, cat, pocketLabel: res.pocketLabel };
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
    await sql`delete from bot_config where key = ${`exp_pk:${d.id}`}`;
    return void (await edit("🚫 ยกเลิกแล้ว"));
  }
  if (act === "k") {
    await sql`update telegram_drafts set kind = ${d.kind === "income" ? "expense" : "income"} where id = ${d.id}`;
    const n = (await getDraft(sql, d.id))!;
    const dv = await draftView(sql, n);
    return void (await edit(dv.text, dv.kb));
  }
  if (act === "pk" && val) {
    const cur = await getDraftPocket(sql, d.id);
    if (val === "split") {
      const nextP2: ExpensePocket =
        cur.p1 === "counter_cash" ? "working_capital" : cur.p1 === "working_capital" ? "advance" : "counter_cash";
      await setDraftPocket(sql, d.id, { p1: cur.p1, p2: cur.p2 ? null : nextP2 });
    } else if (val === "counter_cash" || val === "working_capital" || val === "advance") {
      await setDraftPocket(sql, d.id, { p1: val, p2: null });
    }
    const dv = await draftView(sql, d);
    return void (await edit(dv.text, dv.kb));
  }
  if (act === "ask") {
    await sql`update telegram_drafts set awaiting = true, amount = null where id = ${d.id}`;
    return void (await edit(`✏️ พิมพ์ยอดเงินตอบกลับมาได้เลย เช่น <code>50</code> หรือ <code>350 ค่าขวด</code>`, [[{ text: "🚫 ยกเลิก", callback_data: `x:${d.id}:z` }]]));
  }
  if (act === "a") {
    await sql`update telegram_drafts set amount = ${Number(val)}, awaiting = false where id = ${d.id}`;
    const n = (await getDraft(sql, d.id))!;
    const dv = await draftView(sql, n);
    return void (await edit(dv.text, dv.kb));
  }

  // Confirm slip or cash photo matched to pending order OR matched to product(s)
  if ((act === "o" || act === "m") && val) {
    const items = act === "m" ? (await parseSlipProductCode(sql, val)) ?? [] : undefined;
    const orderCode = act === "o" ? val : undefined;
    if (act === "m" && (!items || items.length === 0)) {
      return void (await edit("❌ ไม่พบข้อมูลสินค้าที่เลือก กรุณาลองใหม่"));
    }
    const payMethod = isCashDraftNote(d.note) ? "cash" : "transfer";
    const res = await commitSlipSale(sql, {
      amount: Number(d.amount) || 0,
      items,
      orderCode,
      staffName: by,
      platform: "tg",
      method: payMethod,
      slipRef: d.file_uid ? `tg:${d.file_uid}` : null,
      note: d.note,
    });
    if (res.duplicate) {
      await sql`delete from telegram_drafts where id = ${d.id}`;
      return void (await edit("⚠️ สลิป/รูปนี้เคยบันทึกไปแล้ว — กันบันทึกซ้ำ"));
    }
    await sql`delete from telegram_drafts where id = ${d.id}`;
    await edit(
      `✅ <b>${payMethod === "cash" ? "ยืนยันเงินสด" : "จับคู่สลิป"} & ออเดอร์ ${esc(res.orderCode)} เสร็จสิ้น!</b> (+${baht(res.total)})`,
    );
    await sendCompletedSaleCard(sql, dest, {
      orderCode: res.orderCode,
      total: res.total,
      method: payMethod,
      items: res.items,
      staffName: by,
    });
    await Promise.all([
      res.lowStock.length > 0 ? notifyLowStock(res.lowStock) : Promise.resolve(),
      refreshLiveBoards(),
    ]);
    return;
  }

  if (act === "c") {
    if (!d.amount) {
      const dv = await draftView(sql, d);
      return void (await edit(dv.text, dv.kb));
    }
    let r;
    try {
      r = await saveDraft(sql, d, val, by);
    } catch (e) {
      return void (await sendTelegram(dest, `⚠️ ${esc(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ")}`));
    }
    if (!r.ok) {
      await sql`delete from telegram_drafts where id = ${d.id}`;
      return void (await edit("⚠️ สลิป/รูปนี้เคยบันทึกไปแล้ว — กันบันทึกซ้ำ"));
    }
    await edit(`✅ บันทึก${d.kind === "income" ? "รายรับ" : "รายจ่าย"} <b>${baht(Number(d.amount))}</b> · ${esc(r.category)}${r.pocketLabel ? ` (${esc(r.pocketLabel)})` : ""}`);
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
    // Emit the Completed Sale Receipt Card with product photo, status เสร็จสิ้น, staff, date, remaining, sold today!
    await sendCompletedSaleCard(sql, chat, {
      orderCode: s.orderCode,
      total: s.total,
      method: s.method,
      items: s.items,
      staffName: by,
    });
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
    if (kind === "ux") return handleQuickExpenseCallback(cq, dest, cq.message.message_id);
    if (kind === "mx") return handleMixerCallback(cq, dest, cq.message.message_id);
    if (kind === "pk") return handlePocketCallback(cq, dest, cq.message.message_id);
    if (kind === "dw") return handleDrawCallback(cq, dest, cq.message.message_id);
    if (kind === "bl") return handleBoilCallback(cq, dest, cq.message.message_id);
    if (kind === "w") return handleSweepCallback(cq, dest, cq.message.message_id);
    if (kind === "r") return handleRecvCallback(cq, dest);
    if (cq.data === "c:pos") {
      const posRes = await openQuickPosMenu(sql, "tg", String(dest), uid);
      await deliverSmartPosReply(sql, dest, by, posRes);
      return;
    }
    if (cq.data === "c:exp") {
      const hub = await expenseAndMixerHub(sql);
      await sendTelegram(dest, hub.text, hub.kb);
      return;
    }
    if (cq.data === "c:draw") {
      const dm = await drawMenu(sql);
      await sendTelegram(dest, dm.text, dm.kb);
      return;
    }
    if (cq.data === "c:boil") {
      const s = await loadBoilDraft(sql, uid);
      const v = boilDraftView(s);
      await sendTelegram(dest, v.text, v.kb);
      return;
    }
    if (kind === "q") {
      const d = await newDraft(sql, { chat: String(dest), user: uid, amount: Number(cq.data.split(":")[1]), note: null });
      const dv = await draftView(sql, d);
      await sendTelegram(dest, dv.text, dv.kb);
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
  const isMentioned = Boolean(m.reply_to_message?.from?.is_bot) || /@jaguarspk/i.test(text);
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

  // Photo (Thai bank slip / Thai cash banknotes / receipt / goods):
  if (m.photo?.length) {
    // Pick medium-high resolution (~720-1280px) so download + Vision/Tesseract OCR is 2-3x faster with crisp accuracy
    const ph = m.photo.find((p) => (p.width ?? 0) >= 720) ?? m.photo[m.photo.length - 1];
    if (m.caption) {
      const capClean = m.caption.trim();
      const hasMethodHint = /(?:สด|โอน|qr)/i.test(capClean);
      const posPhoto = await handleSmartPosText(sql, "tg", String(chat), uid, name, hasMethodHint ? capClean : `${capClean} โอน`);
      if (posPhoto.handled) {
        await deliverSmartPosReply(sql, chat, name, posPhoto);
        return;
      }
    }
    const cap = m.caption ?? "";
    const isExpCap = /^\/exp/i.test(cap) || /(?:ค่า|ซื้อ|เบิก|จ่าย|น้ำแข็ง|น้ำตาลสด|ติ่งฟง|ไซรัป)/.test(cap);
    const isCashCap = /(?:เงินสด|สด|แบงก์|ธนบัตร)/.test(cap);
    const parsedCap = cap ? parseAmountText(cap.replace(/^\/(exp|inc)\s*/i, "")) : null;
    const ocrInfo = parsedCap?.amount ? null : await ocrTgPhotoAmount(ph.file_id, chat, sql);
    const detectedAmt = parsedCap?.amount ?? ocrInfo?.amount ?? null;
    const isCashDetected = isCashCap || ocrInfo?.sourceType === "cash";
    const isReceiptDetected = !isCashDetected && ocrInfo?.sourceType === "receipt";

    const ocrMeta = isCashDetected
      ? `💵 เงินสด${ocrInfo?.cashBreakdown ? ` (${ocrInfo.cashBreakdown})` : ""}`
      : [ocrInfo?.bank, ocrInfo?.ref ? `Ref:${ocrInfo.ref.slice(-8)}` : null].filter(Boolean).join(" ");
    const noteText = parsedCap?.note ?? (cap && !parsedCap ? cap : ocrMeta || null);

    const d = await newDraft(sql, {
      chat: String(chat),
      user: uid,
      amount: detectedAmt,
      note: noteText,
      fileId: ph.file_id,
      fileUid: ph.file_unique_id,
      kind: isExpCap || isReceiptDetected ? "expense" : "income",
      awaiting: detectedAmt == null,
    });
    const dv = await draftView(sql, d);
    await tgCall("sendMessage", {
      chat_id: chat,
      text: dv.text,
      parse_mode: "HTML",
      reply_to_message_id: m.message_id,
      reply_markup: { inline_keyboard: dv.kb },
    });
    return;
  }

  if (!text) return;
  const trimmed = text.trim();
  void tgCall("sendChatAction", { chat_id: chat, action: "typing" });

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

  // 2) Open slip / cash draft follow-up handler (within 15 mins)
  const open = await sql<{ id: number }>`
    select id::int as id from telegram_drafts
    where chat_id = ${String(chat)} and user_id = ${uid}
      and (awaiting = true or (file_uid is not null and amount is null))
      and created_at > now() - interval '15 minutes'
    order by created_at desc limit 1`;
  if (open[0]) {
    const d = await getDraft(sql, open[0].id);
    if (d) {
      if (/^(?:ยกเลิก|ไม่บันทึก|cancel)$/i.test(trimmed)) {
        await sql`delete from telegram_drafts where id = ${d.id}`;
        await sql`delete from bot_config where key = ${`exp_pk:${d.id}`}`;
        await sendTelegram(chat, "🚫 ยกเลิกร่างสลิป/รายการแล้วครับ", MAIN_KB);
        return;
      }
      if (d.kind === "income") {
        const stock = await listStock(sql);
        const tokens = parseSmartSaleInput(trimmed, stock);
        const concreteItems = tokens?.filter((t): t is Extract<typeof t, { kind: "item" }> => t.kind === "item").map((t) => t.item) ?? [];
        const hasGroup = tokens?.some((t) => t.kind === "group") ?? false;
        if (concreteItems.length > 0 && !hasGroup) {
          const calcTotal = concreteItems.reduce((s, it) => s + it.price * it.qty, 0);
          const slipTotal = d.amount && d.amount > 0 ? Number(d.amount) : calcTotal;
          const payMethod = isCashDraftNote(d.note) ? "cash" : "transfer";
          const res = await commitSlipSale(sql, {
            amount: slipTotal,
            items: concreteItems,
            staffName: name,
            platform: "tg",
            method: payMethod,
            slipRef: d.file_uid ? `tg:${d.file_uid}` : null,
            note: d.note,
          });
          await sql`delete from telegram_drafts where id = ${d.id}`;
          if (res.duplicate) {
            await sendTelegram(chat, "⚠️ สลิป/รูปนี้เคยบันทึกไปแล้ว — กันบันทึกซ้ำ", MAIN_KB);
            return;
          }
          await sendTelegram(
            chat,
            `✅ <b>${payMethod === "cash" ? "ยืนยันเงินสด" : "จับคู่สลิป"} & ออเดอร์ ${esc(res.orderCode)} เสร็จสิ้น!</b> (+${baht(res.total)})`,
          );
          await sendCompletedSaleCard(sql, chat, {
            orderCode: res.orderCode,
            total: res.total,
            method: payMethod,
            items: res.items,
            staffName: name,
          });
          await Promise.all([
            res.lowStock.length > 0 ? notifyLowStock(res.lowStock) : Promise.resolve(),
            refreshLiveBoards(),
          ]);
          return;
        }
      } else {
        const expFollow = parseNaturalExpense(trimmed);
        if (expFollow?.autoCommit) {
          const cat = BOT_CATS.find((c) => c.key === expFollow.catKey) ?? BOT_CATS[BOT_CATS.length - 1];
          const res = await addEntry(sql, {
            kind: "expense",
            amount: expFollow.amount,
            category: cat.label,
            note: expFollow.note ?? d.note,
            slipRef: d.file_uid ? `tg:${d.file_uid}` : null,
            staff: `tg:${name}`.slice(0, 40),
            pocket: expFollow.pocket,
            pocketAmount: expFollow.pocketAmount,
            pocket2: expFollow.pocket2,
          });
          await sql`delete from telegram_drafts where id = ${d.id}`;
          if (res.duplicate) {
            await sendTelegram(chat, "⚠️ สลิป/รูปนี้เคยบันทึกไปแล้ว — กันบันทึกซ้ำ", MAIN_KB);
            return;
          }
          const b = await getPocketBalances(sql);
          await sendTelegram(
            chat,
            `✅ บันทึกรายจ่ายจากสลิป <b>-${baht(expFollow.amount)}</b> · ${esc(cat.label)} (${esc(res.pocketLabel)})\n` +
              `<i>คงเหลือ: 💵 สด ${baht(b.counterCash.available)} · 🏦 พักทุน ${baht(b.workingCapital.available)} · 💳 สำรองค้าง ${baht(b.advance.pendingReimburse)}</i>`,
            quickExpenseKb(res.id),
          );
          await refreshLiveBoards();
          return;
        }
      }

      const p = parseAmountText(trimmed);
      if (p) {
        await sql`update telegram_drafts set amount = ${p.amount}, awaiting = false, note = coalesce(${p.note}, note) where id = ${d.id}`;
        const updated = (await getDraft(sql, d.id))!;
        const dv = await draftView(sql, updated);
        await sendTelegram(chat, dv.text, dv.kb);
        return;
      }
    }
  }

  // Undo recent expense shortcut
  if (/^(?:ยกเลิกรายจ่าย|ลบรายจ่ายล่าสุด|ยกเลิกค่าใช้จ่าย)$/i.test(trimmed)) {
    const u = await undoRecentExpense(sql);
    await sendTelegram(chat, u.text, MAIN_KB);
    if (u.ok) await refreshLiveBoards();
    return;
  }

  // 3) Natural 3-pocket wallet top-up / reimburse / check
  const pocketCmd = parseNaturalPocketCommand(trimmed);
  if (pocketCmd) {
    if (pocketCmd.kind === "topup") {
      const b = await adjustPocketBalance(sql, {
        pocket: pocketCmd.pocket,
        delta: pocketCmd.amount,
        note: `${pocketMeta(pocketCmd.pocket).label} (แชท Telegram)`,
        staff: `tg:${name}`,
      });
      await sendTelegram(
        chat,
        `✅ เติม<b>${pocketMeta(pocketCmd.pocket).label}</b> +${baht(pocketCmd.amount)} เรียบร้อยแล้ว!\n` +
          `💵 สดหน้าเคาน์เตอร์: <b>${baht(b.counterCash.available)}</b> · 🏦 พักทุน: <b>${baht(b.workingCapital.available)}</b>`,
        MAIN_KB,
      );
      await refreshLiveBoards();
      return;
    }
    if (pocketCmd.kind === "clear_advance") {
      try {
        const res = await clearAdvanceReimbursements(sql, { payFromPocket: pocketCmd.payFrom, staff: `tg:${name}` });
        await sendTelegram(
          chat,
          `✅ เคลียร์คืนยอดสำรองจ่าย <b>${baht(res.cleared)}</b> จาก <b>${pocketMeta(pocketCmd.payFrom).label}</b> แล้ว!\n` +
            `💵 สดหน้าเคาน์เตอร์: <b>${baht(res.balances.counterCash.available)}</b> · 🏦 พักทุน: <b>${baht(res.balances.workingCapital.available)}</b>`,
          MAIN_KB,
        );
        await refreshLiveBoards();
      } catch (e) {
        await sendTelegram(chat, `⚠️ ${esc(e instanceof Error ? e.message : "เคลียร์คืนไม่สำเร็จ")}`, [[{ text: "💼 ดู 3 กระเป๋าเงิน", callback_data: "c:exp" }]]);
      }
      return;
    }
    const hub = await expenseAndMixerHub(sql);
    await sendTelegram(chat, hub.text, hub.kb);
    return;
  }

  // 4) Natural stock restock / count ("รับของ แดง 30", "นับสต๊อก คิง 10")
  const stockList = await listStock(sql);
  const stockAct = parseNaturalStockAction(trimmed, stockList);
  if (stockAct) {
    const r = await moveStock(sql, {
      itemId: stockAct.row.id,
      kind: stockAct.mode === "set" ? "adjust" : "receive",
      amount: stockAct.qty,
      mode: stockAct.mode === "set" ? "set" : "delta",
      staff: `tg:${name}`.slice(0, 40),
      ref: "telegram",
    });
    const verb = stockAct.mode === "set" ? "อัปเดตสต๊อก" : `รับเข้า +${stockAct.qty}`;
    await sendTelegram(chat, `✅ ${verb} <b>${esc(stockAct.row.name)}</b> → คงเหลือ <b>${r.qty}</b>`, MAIN_KB);
    await refreshLiveBoards();
    return;
  }

  // 5) Natural Boil Pot shortcut ("ต้มแดง ได้ 30 ขวด 45 นาที")
  const boilParsed = parseNaturalBoilText(trimmed);
  if (boilParsed) {
    if (boilParsed.autoSave) {
      const b = await recordBoilBatch(sql, {
        flavor: boilParsed.flavor,
        palmSugarQty: boilParsed.palmSugarQty,
        dingfongQty: boilParsed.dingfongQty,
        syrupFlavor: boilParsed.flavor,
        syrupQty: boilParsed.syrupQty,
        syrupUnitCost: 60,
        iceSackQty: boilParsed.iceSackQty,
        leafOtherCost: 0,
        bottlesYield: boilParsed.bottlesYield,
        boilMinutes: boilParsed.boilMinutes,
        addToStock: true,
        logExpense: false,
        staff: `tg:${name}`,
      });
      const meta = FLAVOR_META[b.flavor];
      await sendTelegram(
        chat,
        `✅ <b>บันทึกหม้อต้ม ${esc(b.batchCode)} สำเร็จ!</b>\n` +
          `${meta.emoji} สูตร: <b>${meta.label}</b> · ได้ <b>${b.bottlesYield} ขวด</b> (${b.boilMinutes} นาที)\n` +
          `💰 ต้นทุนรวม <b>${baht(b.totalCost)}</b> (เฉลี่ย <b>฿${b.costPerBottle}/ขวด</b>) · เติมเข้าสต๊อก +${b.bottlesYield} ขวดแล้ว!`,
        [[{ text: "🫖 เปิดเครื่องคำนวณหม้อต้ม", callback_data: "c:boil" }, { text: "📦 ดูสต๊อก", callback_data: "c:stock" }]],
      );
      await refreshLiveBoards();
      return;
    }
    const cur = await loadBoilDraft(sql, uid);
    cur.flavor = boilParsed.flavor;
    await saveBoilDraft(sql, uid, cur);
    const v = boilDraftView(cur);
    await sendTelegram(chat, v.text, v.kb);
    return;
  }

  // 6) Natural Staff Withdrawal ("บอย เบิก 300", "เบิกเงิน 300", "เบิก บอส 500 พักทุน")
  const draw = parseNaturalWithdrawal(trimmed);
  if (draw) {
    if (!draw.employeeName) {
      const dm = await drawMenu(sql, draw.amount);
      await sendTelegram(chat, dm.text, dm.kb);
      return;
    }
    try {
      await commitWithdrawalAndNotify(sql, chat, name, draw.employeeName, draw.amount, draw.note, draw.pocket);
    } catch (e) {
      await sendTelegram(chat, `⚠️ ${esc(e instanceof Error ? e.message : "บันทึกเบิกไม่สำเร็จ")}`);
    }
    return;
  }
  if (/^เบิก(?:\s|$)/i.test(trimmed)) {
    const dm = await drawMenu(sql);
    await sendTelegram(chat, dm.text, dm.kb);
    return;
  }

  // 7) Smart POS shorthand ("น้ำท่อมแดง 2 โอน", "แดง 2 โอน 100", "แดง2เงิน1สด")
  const posRes = await handleSmartPosText(sql, "tg", String(chat), uid, name, text);
  if (posRes.handled) {
    await deliverSmartPosReply(sql, chat, name, posRes);
    return;
  }

  // 8) Natural Expense (with single or dual pocket + multi-mixer auto-commit!)
  const exp = parseNaturalExpense(trimmed);
  if (exp) {
    if (exp.autoCommit) {
      try {
        const cat = BOT_CATS.find((c) => c.key === exp.catKey) ?? BOT_CATS[BOT_CATS.length - 1];
        const res = await addEntry(sql, {
          kind: "expense",
          amount: exp.amount,
          category: cat.label,
          note: exp.note,
          slipRef: null,
          staff: `tg:${name}`.slice(0, 40),
          pocket: exp.pocket ?? "counter_cash",
          pocketAmount: exp.pocketAmount,
          pocket2: exp.pocket2,
        });
        const b = await getPocketBalances(sql);
        const totals = await todayTotals(sql);
        await sendTelegram(
          chat,
          `🧾 <b>บันทึกรายจ่ายแล้ว -${baht(exp.amount)}</b> · ${cat.icon} ${esc(cat.label)}\n` +
            `${exp.note ? `📝 ${esc(exp.note)}\n` : ""}` +
            `💼 จ่ายจาก: <b>${esc(res.pocketLabel)}</b>\n` +
            `<i>คงเหลือ: 💵 สด ${baht(b.counterCash.available)} · 🏦 พักทุน ${baht(b.workingCapital.available)} · วันนี้รวมรับ ${baht(totals.income)} จ่าย ${baht(totals.expense)}</i>`,
          quickExpenseKb(res.id),
        );
        await refreshLiveBoards();
      } catch (e) {
        await sendTelegram(chat, `⚠️ ${esc(e instanceof Error ? e.message : "บันทึกรายจ่ายไม่สำเร็จ")}`);
      }
      return;
    }

    if (isPrivate || exp.note) {
      const d = await newDraft(sql, { chat: String(chat), user: uid, amount: exp.amount, note: exp.note });
      if (exp.pocket) await setDraftPocket(sql, d.id, { p1: exp.pocket, p2: exp.pocket2 ?? null });
      const dv = await draftView(sql, d);
      await sendTelegram(chat, dv.text, dv.kb);
      return;
    }
  }

  // 9) Conversational Thai Shop Brain (Q&A, business advice, optional LLM fallback)
  const qa = await answerShopConversation(sql, trimmed, name, { isPrivate, isMentioned, allowAi: true });
  if (qa.handled) {
    if (qa.cardKind) {
      await cardCommand(qa.cardKind, chat, m.message_id);
      if (qa.html) await sendTelegram(chat, qa.html, toTgKb(qa.buttons));
    } else {
      await sendTelegram(chat, qa.html, toTgKb(qa.buttons) ?? (isPrivate ? MAIN_KB : undefined));
    }
    return;
  }
}
