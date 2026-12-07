/**
 * Smart Chat POS Engine (server-only) — shared by Telegram & Facebook Messenger.
 *
 * Lets staff sell products & log orders directly from chat in 1–2 taps with ultra-short Thai slang:
 *   • Ambiguous group shorthand: "น้ำ1", "ท่อ 2", "ดอก1", "บุหรี่ 1", "บูฟ" → pops flavor/strain picker buttons!
 *   • Exact item shorthand:      "แดง2", "เงิน1", "ไก่ 3", "คิง1", "โมชิ2", "ไมอามี่ 1", "ทริม 2", "บูฟโปร",
 *                                "เวสแดง1", "เวสเขียว 2", "กรองทิพย์ 1", "เท็กซัส 1", "คอมโบ", "#1 2"
 *   • Multi-item combo line:     "แดง2 คิง1 เวสแดง1" or "แดง2 โอน" → adds all & records POS sale!
 *   • 1-tap checkout buttons:    💵 เงินสด  |  📲 โอน/QR  |  ➕ เพิ่มของ  |  🗑 ล้างบิล
 *   • Undo last sale:            "ยกเลิกบิล" / "/undo" within 30 minutes restores stock & cancels order.
 */
import crypto from "node:crypto";
import type { Sql } from "@/lib/db";
import { COMBO } from "@/lib/catalog";
import { deductForOrder, listStock, type StockRow } from "@/lib/stock.server";
import type { SaleReceiptData } from "@/lib/batch-constants";

export type ChatPlatform = "tg" | "fb";

export type CartItem = {
  id: string;
  name: string;
  qty: number;
  price: number;
};

export type ChatCart = {
  items: CartItem[];
  pendingGroup: "bottle" | "flower" | "smoke" | "boof" | null;
  pendingQty: number;
  presetMethod: "cash" | "qr" | null;
};

export type PosBtn = { text: string; data: string };

export type SmartPosReply = {
  handled: boolean;
  text?: string;
  buttons?: PosBtn[][];
  saleCompleted?: {
    orderCode: string;
    total: number;
    method: "cash" | "qr";
    items: CartItem[];
    lowStock: { id: string; qty: number }[];
  };
};

const baht = (n: number) => `฿${Math.round(n).toLocaleString("en-US")}`;

export async function ensureChatPosTables(sql: Sql) {
  await sql`
    create table if not exists chat_pos_carts (
      id             bigserial primary key,
      platform       text not null default 'tg',
      chat_id        text not null,
      user_id        text not null,
      items_json     text not null default '[]',
      pending_group  text,
      pending_qty    integer not null default 1,
      preset_method  text,
      slip_ref       text,
      updated_at     timestamptz not null default now(),
      unique (platform, chat_id, user_id)
    )`;
  await sql`
    create table if not exists messenger_chats (
      psid        text primary key,
      name        text,
      notify      boolean not null default true,
      created_at  timestamptz not null default now()
    )`;
  await sql`
    create table if not exists bot_config (
      key         text primary key,
      value       text not null,
      updated_at  timestamptz not null default now()
    )`;
}

function newOrderCode() {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.randomBytes(4);
  let out = "SPK-";
  for (let i = 0; i < 4; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export async function loadCart(sql: Sql, platform: ChatPlatform, chatId: string, userId: string): Promise<ChatCart> {
  await ensureChatPosTables(sql);
  await sql`delete from chat_pos_carts where updated_at < now() - interval '6 hours'`;
  const rows = await sql<{ items_json: string; pending_group: string | null; pending_qty: number; preset_method: string | null }>`
    select items_json, pending_group, pending_qty, preset_method
    from chat_pos_carts
    where platform = ${platform} and chat_id = ${chatId} and user_id = ${userId}
    limit 1`;
  if (!rows[0]) return { items: [], pendingGroup: null, pendingQty: 1, presetMethod: null };
  let items: CartItem[] = [];
  try {
    const parsed = JSON.parse(rows[0].items_json);
    if (Array.isArray(parsed)) items = parsed;
  } catch {
    items = [];
  }
  const pg = rows[0].pending_group;
  const pendingGroup = pg === "bottle" || pg === "flower" || pg === "smoke" || pg === "boof" ? pg : null;
  const pm = rows[0].preset_method;
  return {
    items,
    pendingGroup,
    pendingQty: Math.max(1, Number(rows[0].pending_qty) || 1),
    presetMethod: pm === "cash" || pm === "qr" ? pm : null,
  };
}

export async function saveCart(sql: Sql, platform: ChatPlatform, chatId: string, userId: string, cart: ChatCart) {
  await ensureChatPosTables(sql);
  if (cart.items.length === 0 && !cart.pendingGroup) {
    await sql`delete from chat_pos_carts where platform = ${platform} and chat_id = ${chatId} and user_id = ${userId}`;
    return;
  }
  await sql`
    insert into chat_pos_carts (platform, chat_id, user_id, items_json, pending_group, pending_qty, preset_method, updated_at)
    values (${platform}, ${chatId}, ${userId}, ${JSON.stringify(cart.items)}, ${cart.pendingGroup}, ${cart.pendingQty}, ${cart.presetMethod}, now())
    on conflict (platform, chat_id, user_id) do update set
      items_json = excluded.items_json,
      pending_group = excluded.pending_group,
      pending_qty = excluded.pending_qty,
      preset_method = excluded.preset_method,
      updated_at = now()`;
}

function mergeItem(items: CartItem[], add: CartItem): CartItem[] {
  const next = [...items];
  const idx = next.findIndex((i) => i.id === add.id);
  if (idx >= 0) {
    next[idx] = { ...next[idx], qty: Math.min(99, next[idx].qty + add.qty) };
  } else {
    next.push({ ...add, qty: Math.min(99, add.qty) });
  }
  return next;
}

function cartTotal(items: CartItem[]): number {
  return items.reduce((s, i) => s + i.price * i.qty, 0);
}

/** Exact item keyword rules (checked BEFORE generic category words). */
const EXACT_ALIASES: { re: RegExp; id: string }[] = [
  // Combos
  { re: /^(?:ชุด)?คอมโบ$/, id: COMBO.id },
  { re: /^โปรแดง$|^เซตแดง$/, id: "trio-red" },
  { re: /^โปรเงิน$|^เซตเงิน$/, id: "trio-silver" },
  { re: /^โปรไก่$|^เซตไก่$/, id: "trio-kai" },
  // Herbal bottles
  { re: /^(?:น้ำ|น้ำท่อม|ท่อม|ท่อ|กระท่อม|น้ำกระท่อม|น้ำสมุนไพร|สมุนไพร|สูตร|ขวด|ฝา)?แดง$/, id: "red" },
  { re: /^(?:น้ำ|น้ำท่อม|ท่อม|ท่อ|กระท่อม|น้ำกระท่อม|น้ำสมุนไพร|สมุนไพร|สูตร|ขวด|ฝา)?(?:เงิน|ขาว|ซิลเวอร์|silver)$/i, id: "silver" },
  { re: /^(?:น้ำ|น้ำท่อม|ท่อม|ท่อ|กระท่อม|น้ำกระท่อม|น้ำสมุนไพร|สมุนไพร|สูตร|ขวด|ฝา)?ไก่$/, id: "kai" },
  // Flowers
  { re: /^(?:ดอก)?(?:คิง|คิงทาร์|king)$/i, id: "king" },
  { re: /^(?:ซุปเปอร์)?บูฟ(?:โปร|3|3g|ร้อย|แพ็ก|แพ็ค)?$/i, id: "superboof" },
  { re: /^(?:ซุปเปอร์)?บูฟ(?:1|1g)$/i, id: "superboof1" },
  { re: /^(?:ซุปเปอร์บูฟ)?(?:ทริม|trim|เศษ)$/i, id: "trim" },
  { re: /^(?:ดอก)?(?:โมชิ|โมจิ|moshi|mochi)$/i, id: "mochi" },
  { re: /^(?:ดอก)?(?:ไมอามี่|ไมอามี|miami)$/i, id: "miami" },
  // Cigarettes
  { re: /^(?:บุหรี่)?(?:เวสแดง|vessแดง|vessred|แดงซอง|บุหรี่แดง)$/i, id: "vess-red" },
  { re: /^(?:บุหรี่)?(?:เวสเขียว|vessเขียว|vessgreen|เขียวซอง|บุหรี่เขียว)$/i, id: "vess-green" },
  { re: /^(?:บุหรี่)?(?:กรองทิพย์|กรอง|ทิพย์|krongthip)$/i, id: "kruengthip" },
  { re: /^(?:บุหรี่)?(?:เท็กซัส|เทกซัส|เท็กซัสฟ้า|texas|texasฟ้า|ฟ้า|บุหรี่ฟ้า)$/i, id: "texas-blue" },
];

const GROUP_ALIASES: { re: RegExp; group: NonNullable<ChatCart["pendingGroup"]> }[] = [
  { re: /^(?:น้ำ|น้ำท่อม|ท่อม|ท่อ|ขวด|สมุนไพร|น้ำสมุนไพร|กระท่อม|น้ำกระท่อม)$/, group: "bottle" },
  { re: /^(?:ดอก|กัญ|กัญชา|เขียว)$/, group: "flower" },
  { re: /^(?:บุหรี่|ซอง|ยาสูบ|เวส|vess)$/i, group: "smoke" },
  { re: /^(?:ซุปเปอร์)?บูฟ$|^superboof$/i, group: "boof" },
];

/** Look up any StockRow by Thai nickname, id, or substring (used by stock commands & Q&A). */
export function resolveProductAlias(raw: string, stock: StockRow[]): StockRow | undefined {
  const clean = raw.trim().toLowerCase().replace(/\s+/g, "");
  if (!clean) return undefined;
  for (const rule of EXACT_ALIASES) {
    if (rule.re.test(clean)) {
      const targetId = rule.id.startsWith("trio-") ? rule.id.replace("trio-", "") : rule.id;
      const found = stock.find((s) => s.id === targetId);
      if (found) return found;
    }
  }
  return stock.find(
    (s) =>
      s.id.toLowerCase() === clean ||
      s.shortCode.toLowerCase() === clean ||
      s.name.toLowerCase().replace(/\s+/g, "").includes(clean),
  );
}

type ParsedToken =
  | { kind: "item"; item: CartItem }
  | { kind: "group"; group: NonNullable<ChatCart["pendingGroup"]>; qty: number }
  | { kind: "method"; method: "cash" | "qr" };

const POS_QUESTION_GUARD = /(?:เหลือ|กี่ขวด|กี่ซอง|กี่ชิ้น|กี่กรัม|เท่าไหร่|เท่าไร|มั้ย|ไหม|หรือยัง|เช็ค|เช็ก|ราคา|ต้นทุน|กำไร|\?)/i;
const POS_ACTION_GUARD =
  /(?:^ค่า|จ่ายค่า|รายจ่าย|ซื้อ|เบิก|ต้ม|หม้อ|น้ำตาลสด|ติ่งฟง|น้ำแข็ง|ไซรัป|syrup|เติมเก๊ะ|เติมเงิน|เติมพักทุน|พักทุน|สำรอง|รับของ|เข้าของ|เติมสต๊อก|เติมสต็อก|นับสต๊อก|นับสต็อก)/i;
const POS_FILLERS = new Set([
  "ขาย",
  "สั่ง",
  "เปิดบิล",
  "บิล",
  "เอา",
  "รับ",
  "จัด",
  "ลูกค้า",
  "เพิ่งขาย",
  "กับ",
  "และ",
  "บวก",
  "รวม",
  "เป็น",
  "ทั้งหมด",
  "ด้วย",
  "ครับ",
  "ค่ะ",
  "คะ",
  "จ้า",
  "นะ",
  "แล้ว",
  "เรียบร้อย",
  "บาท",
  "฿",
]);

function resolveToken(rawToken: string, stock: StockRow[]): ParsedToken | null {
  const clean = rawToken.trim();
  if (!clean) return null;

  if (/^(?:สด|เงินสด|จ่ายสด|รับสด|หน้าร้าน|cash)$/i.test(clean)) return { kind: "method", method: "cash" };
  if (/^(?:โอน|โอนแล้ว|จ่ายโอน|รับโอน|ลูกค้าโอน|สลิป|คิวอาร์|พร้อมเพย์|qr|transfer)$/i.test(clean)) return { kind: "method", method: "qr" };

  // Short code pattern: #1, #1x2, jspk1, jspk-1*3
  const codeMatch = clean.match(/^(?:jspk-?|#)(\d{1,2})(?:[x×*]?(\d{1,2}))?$/i);
  if (codeMatch) {
    const idx = Number(codeMatch[1]) - 1;
    const qty = Math.max(1, Number(codeMatch[2] || 1));
    const row = stock[idx];
    if (row) return { kind: "item", item: { id: row.id, name: row.name, price: row.price, qty } };
  }

  // Special check for "บูฟ3g" / "บูฟ1g" / "บูฟ1" before stripping number
  if (/^(?:ซุปเปอร์)?บูฟ(?:3g?|โปร|ร้อย)$/i.test(clean)) {
    const sb3 = stock.find((s) => s.id === "superboof");
    if (sb3) return { kind: "item", item: { id: sb3.id, name: sb3.name, price: sb3.price, qty: 1 } };
  }
  if (/^(?:ซุปเปอร์)?บูฟ(?:1g?|กรัม)$/i.test(clean)) {
    const sb1 = stock.find((s) => s.id === "superboof1");
    if (sb1) return { kind: "item", item: { id: sb1.id, name: sb1.name, price: sb1.price, qty: 1 } };
  }

  const m = clean.match(/^(.+?)(?:[\s*x×]*(\d{1,2}))?(?:ขวด|ซอง|กรัม|จี|g|ถุง|กระปุก|ชุด|ดอก|ห่อ|แพ็ค|ชิ้น)?$/i);
  if (!m) return null;
  const word = m[1].trim().replace(/[x×*]$/i, "").trim();
  const qty = Math.max(1, Math.min(99, Number(m[2] || 1)));

  for (const rule of EXACT_ALIASES) {
    if (rule.re.test(word)) {
      if (rule.id === COMBO.id) {
        return { kind: "item", item: { id: COMBO.id, name: COMBO.name, price: COMBO.price, qty } };
      }
      if (rule.id.startsWith("trio-")) {
        const baseId = rule.id.replace("trio-", "");
        const base = stock.find((s) => s.id === baseId);
        if (base) return { kind: "item", item: { id: base.id, name: base.name, price: base.price, qty: qty * 3 } };
      }
      const row = stock.find((s) => s.id === rule.id);
      if (row) return { kind: "item", item: { id: row.id, name: row.name, price: row.price, qty } };
    }
  }

  for (const g of GROUP_ALIASES) {
    if (g.re.test(word)) {
      return { kind: "group", group: g.group, qty };
    }
  }

  return null;
}

/** Parse a full chat message like "น้ำ1", "แดง 2 คิง 1", "แดง2 โอน 100", "น้ำท่อมแดง 2 โอน", "แดง2เงิน1สด". */
export function parseSmartSaleInput(text: string, stock: StockRow[]): ParsedToken[] | null {
  let body = text.trim();
  if (!body || body.startsWith("/")) return null;
  if (POS_QUESTION_GUARD.test(body) || POS_ACTION_GUARD.test(body)) return null;

  body = body.replace(/^(?:เพิ่ง)?(?:ขาย|สั่ง|เปิดบิล|บิล|เอา|รับ|จัด)\s+/i, "").trim();

  // Protect บูฟ3g/1g before splitting glued digit+Thai boundaries, then split e.g. "แดง2เงิน1โอน" -> "แดง2 เงิน1 โอน"
  const normalized = body
    .replace(/((?:ซุปเปอร์)?บูฟ)\s*([13])\s*(?:g|กรัม)?/gi, "$1__G$2__")
    .replace(/(น้ำท่อม|น้ำสมุนไพร|น้ำ|ท่อม|กระท่อม|สูตร|ดอก|บุหรี่|เวส|vess|เท็กซัส|texas|ซุปเปอร์|ลูกค้า|จ่าย|รับ)\s+(แดง|เขียว|ฟ้า|เงิน|ขาว|ไก่|บูฟ|คิง|โมชิ|ไมอามี่|ทริม|โอน|สด|เงินสด)/gi, "$1$2")
    .replace(/([ก-๙a-zA-Z#]+)\s*[x×*]?\s*(\d{1,2})\s*(ขวด|ซอง|กรัม|จี|g|ถุง|กระปุก|ชุด|ดอก|ห่อ|แพ็ค|ชิ้น)?(?=\s|$|[ก-๙a-zA-Z])/gi, (_m, a: string, b: string, c?: string) => `${a}${b}${c ?? ""} `)
    .replace(/__G1__/g, "1g")
    .replace(/__G3__/g, "3g")
    .trim();

  const parts = normalized
    .split(/[\s,+]+/)
    .map((p) => p.replace(/(?:ครับ|ค่ะ|คะ|จ้า|นะ|แล้ว)$/i, "").trim())
    .filter((p) => p && !POS_FILLERS.has(p));
  if (parts.length === 0 || parts.length > 14) return null;

  const out: ParsedToken[] = [];
  const bareNumbers: number[] = [];
  for (const part of parts) {
    if (/^\d{2,6}(?:บาท|฿)?$/i.test(part)) {
      bareNumbers.push(Number(part.replace(/[^\d]/g, "")));
      continue;
    }
    const tok = resolveToken(part, stock);
    if (!tok) return null; // Unrecognized word -> let natural expense or Shop Brain Q&A handle it
    out.push(tok);
  }

  const items = out.filter((t): t is Extract<ParsedToken, { kind: "item" }> => t.kind === "item").map((t) => t.item);
  const hasGroup = out.some((t) => t.kind === "group");
  if (!items.length && !hasGroup) return null;

  // Tolerate redundant total number at end/middle only if there are concrete items and total matches!
  if (bareNumbers.length > 0) {
    if (hasGroup || bareNumbers.length > 1) return null;
    const sum = items.reduce((s, i) => s + i.price * i.qty, 0);
    if (sum !== bareNumbers[0]) return null;
  }

  return out;
}

function groupPickerView(group: NonNullable<ChatCart["pendingGroup"]>, qty: number, stock: StockRow[], cart: CartItem[]): { text: string; buttons: PosBtn[][] } {
  const titles: Record<NonNullable<ChatCart["pendingGroup"]>, string> = {
    bottle: `🧊 เลือกสูตรน้ำสมุนไพร (×${qty} ขวด)`,
    flower: `🌿 เลือกสายพันธุ์ดอก (×${qty} ชิ้น)`,
    smoke: `🚬 เลือกยี่ห้อบุหรี่ (×${qty} ซอง)`,
    boof: `🌿 เลือกขนาด ซุปเปอร์บูฟ`,
  };

  let candidates: StockRow[] = [];
  if (group === "boof") {
    candidates = stock.filter((s) => s.id === "superboof1" || s.id === "superboof" || s.id === "trim");
  } else {
    candidates = stock.filter((s) => s.cat === group);
  }

  const rows: PosBtn[][] = [];
  const btns: PosBtn[] = candidates.map((c) => {
    const shortName = c.name.replace(/^บุหรี่\s*/, "");
    const stockHint = c.tracked ? (c.qty <= 0 ? " 🔴หมด" : ` (${c.qty})`) : "";
    return {
      text: `${shortName} · ฿${c.price * qty}${stockHint}`,
      data: `p:pick:${c.id}:${qty}`,
    };
  });
  for (let i = 0; i < btns.length; i += 2) rows.push(btns.slice(i, i + 2));

  // Quantity quick-adjust row
  rows.push(
    [1, 2, 3, 5].map((n) => ({
      text: n === qty ? `✅ ×${n}` : `×${n}`,
      data: `p:gqty:${group}:${n}`,
    })),
  );
  rows.push([{ text: "🚫 ยกเลิก", data: "p:clear" }]);

  const existing = cart.length
    ? `\n\n🛒 ในบิลตอนนี้: ${cart.map((i) => `${i.name} ×${i.qty}`).join(", ")} (<b>${baht(cartTotal(cart))}</b>)`
    : "";

  return {
    text: `${titles[group]}${existing}\nกดเลือกได้เลย 👇`,
    buttons: rows,
  };
}

function cartView(cart: ChatCart): { text: string; buttons: PosBtn[][] } {
  const total = cartTotal(cart.items);
  const lines = cart.items.map((i, idx) => `${idx + 1}. <b>${i.name}</b> ×${i.qty} = ${baht(i.price * i.qty)}`).join("\n");
  const text = `🧾 <b>บิลขายด่วน (${cart.items.reduce((s, i) => s + i.qty, 0)} ชิ้น)</b>\n${lines}\n━━━━━━━━━━━━━━\n💰 ยอดรวมสุทธิ: <b>${baht(total)}</b>\n\nกดรับเงินเพื่อตัดสต๊อก & ลงยอดขายทันที 👇\n<i>(หรือพิมพ์เพิ่มต่อได้เลย เช่น <code>คิง1</code>, <code>น้ำ2</code>)</i>`;

  const buttons: PosBtn[][] = [
    [
      { text: `💵 รับเงินสด ${baht(total)}`, data: "p:pay:cash" },
      { text: `📲 โอน/QR ${baht(total)}`, data: "p:pay:qr" },
    ],
    [
      { text: "🧊 +น้ำ", data: "p:grp:bottle" },
      { text: "🌿 +ดอก", data: "p:grp:flower" },
      { text: "🚬 +บุหรี่", data: "p:grp:smoke" },
    ],
    [{ text: "🗑 ล้างบิล", data: "p:clear" }],
  ];
  return { text, buttons };
}

/** Commit cart into `orders` (status='delivered'), deduct stock, and return summary. */
export async function commitCartSale(
  sql: Sql,
  cart: ChatCart,
  method: "cash" | "qr",
  staffName: string,
  platform: ChatPlatform,
): Promise<NonNullable<SmartPosReply["saleCompleted"]>> {
  const total = cartTotal(cart.items);
  const area = method === "cash" ? "แชท POS · เงินสด" : "แชท POS · โอน/QR";
  const staffLabel = `${platform}:${staffName}`.slice(0, 40);
  const itemsJson = JSON.stringify(cart.items);

  let orderCode = newOrderCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newOrderCode();
    const r = await sql<{ order_code: string }>`
      insert into orders (order_code, user_id, items_json, total, status, area, note, staff_label)
      values (${code}, null, ${itemsJson}, ${total}, 'delivered', ${area}, 'บันทึกขายด่วนผ่านแชทบอท', ${staffLabel})
      on conflict (order_code) do nothing
      returning order_code`;
    if (r[0]) {
      orderCode = r[0].order_code;
      break;
    }
  }

  const lowStock = await deductForOrder(sql, cart.items, orderCode, staffLabel, false);
  return { orderCode, total, method, items: cart.items, lowStock };
}

/** Cancel the most recent chat POS order within 30 minutes and restore stock. */
export async function undoLastChatSale(sql: Sql, staffName: string, platform: ChatPlatform): Promise<{ ok: boolean; text: string }> {
  const rows = await sql<{ order_code: string; total: number; items_json: string }>`
    select order_code, total::float8 as total, items_json
    from orders
    where status = 'delivered'
      and area like 'แชท POS%'
      and created_at > now() - interval '30 minutes'
    order by created_at desc
    limit 1`;
  if (!rows[0]) {
    return { ok: false, text: "ไม่พบบิลขายจากแชทในช่วง 30 นาทีล่าสุดให้ยกเลิก" };
  }
  const o = rows[0];
  await sql`update orders set status = 'cancelled', updated_at = now() where order_code = ${o.order_code}`;
  try {
    const items = JSON.parse(o.items_json) as CartItem[];
    await deductForOrder(sql, items, o.order_code, `${platform}:${staffName}`.slice(0, 40), true);
  } catch {
    /* ignore */
  }
  return { ok: true, text: `↩️ <b>ยกเลิกบิล ${o.order_code}</b> (${baht(o.total)}) และคืนสต๊อกเรียบร้อยแล้ว` };
}

/** Quick POS menu launcher ("ขาย" / "/pos"). */
export async function openQuickPosMenu(sql: Sql, platform: ChatPlatform, chatId: string, userId: string): Promise<SmartPosReply> {
  const cart = await loadCart(sql, platform, chatId, userId);
  if (cart.items.length > 0) {
    const v = cartView(cart);
    return { handled: true, text: v.text, buttons: v.buttons };
  }
  return {
    handled: true,
    text:
      `⚡ <b>ขายด่วนผ่านแชท (Smart POS)</b>\n` +
      `พิมพ์สั้นๆ ได้เลย บอทเข้าใจภาษาหน้าร้าน:\n` +
      `• <code>น้ำ1</code> หรือ <code>ดอก1</code> หรือ <code>บุหรี่1</code> → เด้งปุ่มเลือกสูตร\n` +
      `• <code>แดง2</code> · <code>คิง1</code> · <code>เวสแดง1</code> → ใส่บิลทันที\n` +
      `• <code>แดง2 คิง1 โอน</code> → ปิดบิลโอนในประโยคเดียว!\n\n` +
      `หรือกดเลือกหมวดเริ่มขายเลย 👇`,
    buttons: [
      [
        { text: "🧊 น้ำสมุนไพร", data: "p:grp:bottle" },
        { text: "🌿 ดอกกัญชา", data: "p:grp:flower" },
      ],
      [
        { text: "🚬 บุหรี่", data: "p:grp:smoke" },
        { text: "🎁 ชุดคอมโบ ฿150", data: `p:pick:${COMBO.id}:1` },
      ],
    ],
  };
}

/** Handle free-text message if it matches Smart POS shorthand. */
export async function handleSmartPosText(
  sql: Sql,
  platform: ChatPlatform,
  chatId: string,
  userId: string,
  staffName: string,
  text: string,
): Promise<SmartPosReply> {
  const trimmed = text.trim();
  if (/^(?:ขาย|เปิดบิล|ขายของ|pos)$/i.test(trimmed)) {
    return openQuickPosMenu(sql, platform, chatId, userId);
  }
  if (/^(?:ยกเลิกบิล|ลบบิลล่าสุด|undo)$/i.test(trimmed)) {
    const u = await undoLastChatSale(sql, staffName, platform);
    return { handled: true, text: u.text };
  }
  if (/^(?:ล้างบิล|ยกเลิกตะกร้า)$/i.test(trimmed)) {
    await saveCart(sql, platform, chatId, userId, { items: [], pendingGroup: null, pendingQty: 1, presetMethod: null });
    return { handled: true, text: "🗑 ล้างบิลค้างเรียบร้อยแล้ว" };
  }

  // If staff already has items in cart and replies "สด" or "โอน", settle right away!
  if (/^(?:สด|เงินสด|โอน|สลิป|qr)$/i.test(trimmed)) {
    const cart = await loadCart(sql, platform, chatId, userId);
    if (cart.items.length > 0) {
      const method: "cash" | "qr" = /^(?:สด|เงินสด)$/i.test(trimmed) ? "cash" : "qr";
      const sale = await commitCartSale(sql, cart, method, staffName, platform);
      await saveCart(sql, platform, chatId, userId, { items: [], pendingGroup: null, pendingQty: 1, presetMethod: null });
      return finishSaleReply(sale);
    }
  }

  const stock = await listStock(sql);
  const tokens = parseSmartSaleInput(trimmed, stock);
  if (!tokens) return { handled: false };

  const cart = await loadCart(sql, platform, chatId, userId);
  let pendingGroup: ChatCart["pendingGroup"] = null;
  let pendingQty = 1;

  for (const t of tokens) {
    if (t.kind === "item") {
      cart.items = mergeItem(cart.items, t.item);
    } else if (t.kind === "group") {
      pendingGroup = t.group;
      pendingQty = t.qty;
    } else if (t.kind === "method") {
      cart.presetMethod = t.method;
    }
  }

  cart.pendingGroup = pendingGroup;
  cart.pendingQty = pendingQty;

  // If an ambiguous group like "น้ำ1" was typed, ask which flavor/strain first!
  if (pendingGroup) {
    await saveCart(sql, platform, chatId, userId, cart);
    const v = groupPickerView(pendingGroup, pendingQty, stock, cart.items);
    return { handled: true, text: v.text, buttons: v.buttons };
  }

  // If all items are exact AND payment method was included (e.g. "แดง2 โอน"), complete sale in 1 shot!
  if (cart.items.length > 0 && cart.presetMethod) {
    const method = cart.presetMethod;
    const sale = await commitCartSale(sql, cart, method, staffName, platform);
    await saveCart(sql, platform, chatId, userId, { items: [], pendingGroup: null, pendingQty: 1, presetMethod: null });
    return finishSaleReply(sale);
  }

  await saveCart(sql, platform, chatId, userId, cart);
  const v = cartView(cart);
  return { handled: true, text: v.text, buttons: v.buttons };
}

/** Handle `p:*` button callbacks from Telegram or Messenger. */
export async function handleSmartPosCallback(
  sql: Sql,
  platform: ChatPlatform,
  chatId: string,
  userId: string,
  staffName: string,
  data: string,
): Promise<SmartPosReply> {
  const parts = data.split(":");
  const act = parts[1];
  const stock = await listStock(sql);
  const cart = await loadCart(sql, platform, chatId, userId);

  if (act === "clear") {
    await saveCart(sql, platform, chatId, userId, { items: [], pendingGroup: null, pendingQty: 1, presetMethod: null });
    return { handled: true, text: "🗑 ล้างบิลเรียบร้อย — พิมพ์รายการใหม่ได้เลย เช่น <code>น้ำ1</code> หรือ <code>แดง2</code>" };
  }

  if (act === "undo") {
    const u = await undoLastChatSale(sql, staffName, platform);
    return { handled: true, text: u.text };
  }

  if (act === "grp") {
    const g = parts[2] as ChatCart["pendingGroup"];
    if (g === "bottle" || g === "flower" || g === "smoke" || g === "boof") {
      cart.pendingGroup = g;
      cart.pendingQty = 1;
      await saveCart(sql, platform, chatId, userId, cart);
      const v = groupPickerView(g, 1, stock, cart.items);
      return { handled: true, text: v.text, buttons: v.buttons };
    }
  }

  if (act === "gqty") {
    const g = parts[2] as ChatCart["pendingGroup"];
    const q = Math.max(1, Math.min(99, Number(parts[3]) || 1));
    if (g === "bottle" || g === "flower" || g === "smoke" || g === "boof") {
      cart.pendingGroup = g;
      cart.pendingQty = q;
      await saveCart(sql, platform, chatId, userId, cart);
      const v = groupPickerView(g, q, stock, cart.items);
      return { handled: true, text: v.text, buttons: v.buttons };
    }
  }

  if (act === "pick") {
    const itemId = parts[2];
    const qty = Math.max(1, Math.min(99, Number(parts[3]) || cart.pendingQty || 1));
    const item: CartItem | null =
      itemId === COMBO.id
        ? { id: COMBO.id, name: COMBO.name, price: COMBO.price, qty }
        : (() => {
            const row = stock.find((s) => s.id === itemId);
            return row ? { id: row.id, name: row.name, price: row.price, qty } : null;
          })();
    if (!item) return { handled: true, text: "ไม่พบสินค้านี้" };
    cart.items = mergeItem(cart.items, item);
    cart.pendingGroup = null;

    if (cart.presetMethod) {
      const method = cart.presetMethod;
      const sale = await commitCartSale(sql, cart, method, staffName, platform);
      await saveCart(sql, platform, chatId, userId, { items: [], pendingGroup: null, pendingQty: 1, presetMethod: null });
      return finishSaleReply(sale);
    }

    await saveCart(sql, platform, chatId, userId, cart);
    const v = cartView(cart);
    return { handled: true, text: v.text, buttons: v.buttons };
  }

  if (act === "pay") {
    const method: "cash" | "qr" = parts[2] === "qr" ? "qr" : "cash";
    if (cart.items.length === 0) {
      return { handled: true, text: "บิลนี้ถูกบันทึกหรือล้างไปแล้ว พิมพ์รายการใหม่ได้เลย เช่น <code>น้ำ1</code>" };
    }
    const sale = await commitCartSale(sql, cart, method, staffName, platform);
    await saveCart(sql, platform, chatId, userId, { items: [], pendingGroup: null, pendingQty: 1, presetMethod: null });
    return finishSaleReply(sale);
  }

  return { handled: false };
}

function finishSaleReply(sale: NonNullable<SmartPosReply["saleCompleted"]>): SmartPosReply {
  const lines = sale.items.map((i) => `• ${i.name} ×${i.qty} (${baht(i.price * i.qty)})`).join("\n");
  const mLabel = sale.method === "cash" ? "💵 เงินสด" : "📲 โอน/QR";
  return {
    handled: true,
    saleCompleted: sale,
    text: `✅ <b>บันทึกขายสำเร็จ ${sale.orderCode}</b>\n${lines}\n💰 ยอดรับสุทธิ: <b>${baht(sale.total)}</b> · ${mLabel}`,
    buttons: [
      [
        { text: "⚡ ขายบิลต่อไป", data: "p:grp:bottle" },
        { text: "↩️ ยกเลิกบิลนี้", data: "p:undo" },
      ],
    ],
  };
}

/* ---------------- Smart Slip-to-Product & Order Matcher + Completed Sale Receipt Data ---------------- */

export type SlipProductSuggestion = {
  code: string;
  label: string;
  shortLabel: string;
  items: CartItem[];
  total: number;
  image?: string;
};

export type SlipOrderSuggestion = {
  code: string;
  total: number;
  area: string | null;
  at: string;
  summary: string;
};

export type SlipMatchSuggestions = {
  orders: SlipOrderSuggestion[];
  products: SlipProductSuggestion[];
};

const POPULAR_PRIORITY = [
  "red",
  "silver",
  "kai",
  "combo-150",
  "superboof",
  "king",
  "superboof1",
  "vess-red",
  "vess-green",
  "kruengthip",
  "texas-blue",
  "mochi",
  "miami",
  "trim",
];

function unitWordOf(item: { id: string; name: string }, stock?: StockRow[]): string {
  if (item.id === COMBO.id) return "ชุด";
  const cat = stock?.find((s) => s.id === item.id)?.cat;
  if (cat === "bottle" || item.id === "red" || item.id === "silver" || item.id === "kai") return "ขวด";
  if (cat === "smoke" || item.id.startsWith("vess") || item.id === "kruengthip" || item.id === "texas-blue") return "ซอง";
  return "ชิ้น";
}

function shortTagOf(item: { id: string; name: string }): string {
  if (item.id === "red") return "❤️ น้ำแดง 1L";
  if (item.id === "silver") return "🤍 น้ำเงิน 1L";
  if (item.id === "kai") return "🐔 น้ำไก่ 1L";
  if (item.id === COMBO.id) return "🎁 ชุดคอมโบ";
  return item.name.replace(/^บุหรี่\s*/, "").slice(0, 18);
}

/** Generate compact smart product & open-order suggestions matching a slip amount. */
export async function suggestSlipMatches(sql: Sql, amount: number): Promise<SlipMatchSuggestions> {
  const cleanAmt = Math.round(Number(amount) || 0);
  if (!(cleanAmt > 0 && cleanAmt <= 1_000_000)) return { orders: [], products: [] };

  const orderRows = await sql<{ code: string; total: number; area: string | null; items_json: string; at: string }>`
    select order_code as code, total::float8 as total, area, items_json, created_at::text as at
    from orders o
    where status <> 'cancelled'
      and total = ${cleanAmt}
      and created_at > now() - interval '48 hours'
      and not exists (select 1 from ledger_entries l where l.order_code = o.order_code)
    order by created_at desc
    limit 4`;

  const orders: SlipOrderSuggestion[] = orderRows.map((o) => {
    let summary = "";
    try {
      const parsed = JSON.parse(String(o.items_json || "[]")) as { name?: string; qty?: number }[];
      if (Array.isArray(parsed)) {
        summary = parsed.map((i) => `${i.name ?? ""}${i.qty && i.qty > 1 ? `×${i.qty}` : ""}`).filter(Boolean).join(", ");
      }
    } catch {
      /* ignore */
    }
    return { code: o.code, total: o.total, area: o.area, at: o.at, summary };
  });

  const stock = await listStock(sql);
  const catalog: { id: string; name: string; price: number; image?: string }[] = [
    ...stock.map((s) => ({ id: s.id, name: s.name, price: s.price, image: s.image })),
    { id: COMBO.id, name: COMBO.name, price: COMBO.price, image: stock.find((s) => s.id === "red")?.image },
  ];

  // Order catalog by shop popularity first
  catalog.sort((a, b) => {
    const ia = POPULAR_PRIORITY.indexOf(a.id);
    const ib = POPULAR_PRIORITY.indexOf(b.id);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  const products: SlipProductSuggestion[] = [];
  const seen = new Set<string>();
  const pushSuggestion = (items: CartItem[], image?: string) => {
    const code = items.map((i) => `${i.id}*${i.qty}`).join("+");
    if (seen.has(code)) return;
    seen.add(code);
    const label = items.map((i) => `${i.name} ×${i.qty} ${unitWordOf(i, stock)}`).join(" + ");
    const shortLabel = items.map((i) => `${shortTagOf(i)}${i.qty > 1 ? ` ×${i.qty}` : " ×1"}`).join(" + ");
    products.push({
      code,
      label,
      shortLabel,
      items,
      total: cleanAmt,
      image: image ?? stock.find((s) => s.id === items[0]?.id)?.image,
    });
  };

  // 1. Exact single item (qty = 1)
  for (const item of catalog) {
    if (item.price === cleanAmt) {
      pushSuggestion([{ id: item.id, name: item.name, price: item.price, qty: 1 }], item.image);
    }
  }

  // 2. Clean multiples (e.g. ฿100 → น้ำแดง×2, ฿150 → น้ำแดง×3, ฿70 → VESS×2, etc.)
  for (const item of catalog) {
    if (item.price > 0 && cleanAmt > item.price && cleanAmt % item.price === 0) {
      const qty = cleanAmt / item.price;
      if (qty >= 2 && qty <= 20) {
        pushSuggestion([{ id: item.id, name: item.name, price: item.price, qty }], item.image);
      }
    }
  }

  // 3. Popular 2-item shop combos summing to cleanAmt (e.g. น้ำ1+บุหรี่1 = 85, น้ำ1+TEXAS = 90, บูฟ3G+VESS = 135)
  const bottles = catalog.filter((c) => ["red", "silver", "kai"].includes(c.id));
  const addOns = catalog.filter((c) => ["king", "superboof", "superboof1", "mochi", "miami", "vess-red", "vess-green", "kruengthip", "texas-blue"].includes(c.id));
  if (products.length < 8) {
    for (const b of bottles) {
      for (const a of addOns) {
        if (b.price + a.price === cleanAmt) {
          pushSuggestion(
            [
              { id: b.id, name: b.name, price: b.price, qty: 1 },
              { id: a.id, name: a.name, price: a.price, qty: 1 },
            ],
            b.image,
          );
          if (products.length >= 8) break;
        }
      }
      if (products.length >= 8) break;
    }
  }

  // Fallback for general 2-item combinations if still fewer than 6
  if (products.length < 6) {
    for (let i = 0; i < catalog.length && products.length < 6; i++) {
      for (let j = i; j < catalog.length && products.length < 6; j++) {
        const a = catalog[i];
        const b = catalog[j];
        if (a.id !== b.id && a.price + b.price === cleanAmt) {
          pushSuggestion(
            [
              { id: a.id, name: a.name, price: a.price, qty: 1 },
              { id: b.id, name: b.name, price: b.price, qty: 1 },
            ],
            a.image,
          );
        }
      }
    }
  }

  return { orders, products: products.slice(0, 8) };
}

/** Decode compact suggestion code ("red*2" or "red*1+vess-red*1") into CartItem[]. */
export async function parseSlipProductCode(sql: Sql, code: string): Promise<CartItem[] | null> {
  const stock = await listStock(sql);
  const parts = code.split("+").filter(Boolean);
  if (!parts.length || parts.length > 4) return null;
  const items: CartItem[] = [];
  for (const p of parts) {
    const [id, qStr] = p.split("*");
    const qty = Math.max(1, Math.min(99, Math.round(Number(qStr) || 1)));
    if (id === COMBO.id) {
      items.push({ id: COMBO.id, name: COMBO.name, price: COMBO.price, qty });
    } else {
      const row = stock.find((s) => s.id === id);
      if (!row) return null;
      items.push({ id: row.id, name: row.name, price: row.price, qty });
    }
  }
  return items;
}

/**
 * Confirm a transfer slip against EITHER an existing pending order OR suggested product items.
 * Never double-counts revenue (`counts = false` in ledger_entries because `orders` counts it!).
 */
export async function commitSlipSale(
  sql: Sql,
  opts: {
    amount: number;
    items?: CartItem[];
    orderCode?: string | null;
    staffName: string;
    platform?: ChatPlatform | "web";
    method?: "cash" | "transfer";
    slipRef?: string | null;
    slipBank?: string | null;
    slipAt?: string | null;
    note?: string | null;
  },
): Promise<{
  duplicate?: boolean;
  orderCode: string;
  total: number;
  items: CartItem[];
  lowStock: { id: string; qty: number }[];
}> {
  const plat = opts.platform ?? "tg";
  const payMethod = opts.method ?? "transfer";
  const isCash = payMethod === "cash";
  const staffLabel = opts.staffName.includes(":") ? opts.staffName.slice(0, 40) : `${plat}:${opts.staffName}`.slice(0, 40);

  if (opts.slipRef) {
    const existing = await sql<{ id: number }>`select id from ledger_entries where slip_ref = ${opts.slipRef} limit 1`;
    if (existing[0]) {
      return { duplicate: true, orderCode: opts.orderCode || "", total: opts.amount, items: opts.items ?? [], lowStock: [] };
    }
  }

  let orderCode = (opts.orderCode || "").trim().toUpperCase();
  let total = Math.round(opts.amount);
  let items: CartItem[] = opts.items ?? [];
  let lowStock: { id: string; qty: number }[] = [];

  if (orderCode) {
    const found = await sql<{ order_code: string; total: number; items_json: string }>`
      select order_code, total::float8 as total, items_json from orders where order_code = ${orderCode} limit 1`;
    if (found[0]) {
      total = found[0].total;
      try {
        const parsed = JSON.parse(String(found[0].items_json || "[]"));
        if (Array.isArray(parsed)) items = parsed;
      } catch {
        /* ignore */
      }
      await sql`
        update orders set status = 'delivered', staff_label = coalesce(staff_label, ${staffLabel}), updated_at = now()
        where order_code = ${orderCode} and status in ('received','delivering')`;
    } else {
      orderCode = "";
    }
  }

  if (!orderCode) {
    if (!items.length) throw new Error("ไม่มีรายการสินค้าให้บันทึก");
    const itemsTotal = cartTotal(items);
    if (!(total > 0)) total = itemsTotal;
    const area = isCash
      ? plat === "web"
        ? "ภาพเงินสด · จับคู่สินค้า"
        : "แชท POS · เงินสด"
      : plat === "web"
        ? "สลิปโอน · จับคู่สินค้า"
        : "แชท POS · สลิปโอน";
    const itemsJson = JSON.stringify(items);
    orderCode = newOrderCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = newOrderCode();
      const r = await sql<{ order_code: string }>`
        insert into orders (order_code, user_id, items_json, total, status, area, note, staff_label)
        values (${code}, null, ${itemsJson}, ${total}, 'delivered', ${area}, ${opts.note || (isCash ? "ยืนยันจากภาพเงินสด" : "ยืนยันจากสลิปโอน")}, ${staffLabel})
        on conflict (order_code) do nothing
        returning order_code`;
      if (r[0]) {
        orderCode = r[0].order_code;
        break;
      }
    }
    lowStock = await deductForOrder(sql, items, orderCode, staffLabel, false);
  }

  const itemSummary = items.map((i) => `${i.name} ×${i.qty}`).join(", ").slice(0, 80);
  await sql`
    insert into ledger_entries (kind, amount, category, method, note, source, slip_ref, slip_bank, slip_at, order_code, counts, staff_label)
    values (
      'income',
      ${total},
      ${isCash ? "ขายหน้าร้าน" : "ลูกค้าโอน"},
      ${payMethod},
      ${(opts.note || itemSummary || `${isCash ? "ยืนยันเงินสด" : "ยืนยันสลิป"} ${orderCode}`).slice(0, 120)},
      ${plat === "web" ? "slip" : plat === "fb" ? "messenger" : "telegram"},
      ${opts.slipRef ?? null},
      ${opts.slipBank ?? null},
      ${opts.slipAt ?? null},
      ${orderCode},
      false,
      ${staffLabel}
    )`;

  return { orderCode, total, items, lowStock };
}

/** Build the complete SaleReceiptData needed for the post-confirmation card (คงเหลือ, ขายแล้ววันนี้, รูปสินค้า, เสร็จสิ้น). */
export async function buildSaleReceiptData(
  sql: Sql,
  sale: {
    orderCode: string;
    total: number;
    method: "cash" | "qr" | "transfer";
    items: CartItem[];
    staffName: string;
  },
): Promise<SaleReceiptData> {
  const stock = await listStock(sql);
  const first = sale.items[0] ?? { id: "red", name: "น้ำสมุนไพร 1L", qty: 1, price: sale.total };
  const firstRow = stock.find((s) => s.id === first.id) ?? stock.find((s) => s.id === "red");

  // Compute remaining stock display
  const remParts = sale.items.slice(0, 2).map((it) => {
    const r = stock.find((s) => s.id === it.id);
    if (!r) return "พร้อมขาย";
    if (!r.tracked) return `${r.name.replace(/^บุหรี่\s*/, "").slice(0, 12)}: พร้อมขาย`;
    const u = unitWordOf(it, stock);
    return sale.items.length === 1 ? `${r.qty} ${u}` : `${r.name.slice(0, 8)} เหลือ ${r.qty}`;
  });
  const remainingText = remParts.join(" · ") || "พร้อมขาย";

  // Compute today's sold quantity of first item + total bottles sold today + today's order revenue
  const todays = await sql<{ items_json: string; total: number }>`
    select items_json, total::float8 as total
    from orders
    where status <> 'cancelled'
      and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date`;

  let itemSoldToday = 0;
  let allSoldToday = 0;
  let revToday = 0;
  for (const o of todays) {
    revToday += Number(o.total) || 0;
    try {
      const parsed = JSON.parse(String(o.items_json || "[]")) as { id?: string; qty?: number }[];
      if (Array.isArray(parsed)) {
        for (const it of parsed) {
          const q = Number(it?.qty) || 0;
          allSoldToday += q;
          if (String(it?.id ?? "") === first.id) itemSoldToday += q;
        }
      }
    } catch {
      /* ignore */
    }
  }

  const uFirst = unitWordOf(first, stock);
  const productSummary =
    sale.items.length === 1
      ? `${first.name} · ${first.qty} ${uFirst}`
      : sale.items.map((i) => `${i.name.replace(/^บุหรี่\s*/, "").slice(0, 12)}×${i.qty}`).join(" + ");

  const cleanStaff = sale.staffName.replace(/^(?:tg|fb|web):/i, "").trim() || "พนักงาน";
  const dateText =
    new Date().toLocaleString("th-TH", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }) + " น.";

  const soldCount = itemSoldToday || allSoldToday || first.qty;
  const soldTodayText = `${soldCount} ${uFirst} (รวมวันนี้ ${baht(revToday)})`;
  const methodLabel = sale.method === "cash" ? "เงินสดหน้าร้าน" : "โอน/สลิป QR";

  return {
    orderCode: sale.orderCode.startsWith("#") ? sale.orderCode : `#${sale.orderCode}`,
    incomeAmount: sale.total,
    productName: first.name,
    productSummary,
    productImage: firstRow?.image,
    staffName: cleanStaff,
    dateText,
    remainingText,
    soldTodayText,
    methodLabel,
  };
}

