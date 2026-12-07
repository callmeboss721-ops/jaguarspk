/**
 * Intelligent Thai Shop Brain + Optional Vision/LLM Engine (server-only).
 * Shared by Telegram Bot, Facebook Messenger Bot, and Backoffice Bot Tester.
 *
 * Works 100% locally with zero API key using deep Thai shop NLU + live SQL analytics,
 * AND automatically upgrades slip OCR (Vision) & open-ended advice when an AI key
 * (`XAI_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `GROQ_API_KEY`, or `bot_config.ai_api_key`) is present.
 */
import type { Sql } from "@/lib/db";
import {
  FLAVOR_META,
  MIXER_PRESETS,
  type ExpensePocket,
  type FlavorKey,
  type MixerPresetKey,
} from "@/lib/batch-constants";
import { ensureBatchAndWithdrawalTables, getPocketBalances } from "@/lib/batch.server";
import { resolveProductAlias, type PosBtn } from "@/lib/chat-pos.server";
import { BOT_CATS, guessCat, ledgerSnapshot, vaultSnapshot } from "@/lib/ledger.server";
import { parseSlipText, type SlipInfo } from "@/lib/slip-ocr";
import { listStock, resolveStockRow, type StockRow } from "@/lib/stock.server";
import {
  callGeminiText,
  callGeminiVision,
  DEFAULT_GEMINI_MODEL,
  FALLBACK_GEMINI_MODEL,
  normalizeGeminiModel,
} from "@/lib/gemini-interactions.server";

const baht = (n: number) => `฿${Math.round(n).toLocaleString("en-US")}`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* ============================================================================
 * 1. Optional AI / Vision Config & Inference (`bot_config` + env fallbacks)
 * ========================================================================== */

export type AiProvider = "xai" | "gemini" | "groq" | "openai";

export type BotAiConfig = {
  configured: boolean;
  provider: AiProvider | null;
  endpoint: string | null;
  textModel: string | null;
  textFallbackModel: string | null;
  visionModel: string | null;
  visionFallbackModel: string | null;
  apiKey: string | null;
  source: "db" | "env" | null;
};

let aiConfigCache: { value: BotAiConfig; expiresAt: number } | null = null;
let botConfigTableEnsured = false;

function detectAiProvider(key: string, explicitModel?: string | null): {
  provider: AiProvider;
  endpoint: string;
  textModel: string;
  textFallbackModel: string;
  visionModel: string;
  visionFallbackModel: string;
} {
  const m = explicitModel?.trim() || "";
  if (key.startsWith("xai-") || (!key.startsWith("AIza") && !key.startsWith("gsk_") && !key.startsWith("sk-") && process.env.XAI_API_KEY === key)) {
    return {
      provider: "xai",
      endpoint: "https://api.x.ai/v1/chat/completions",
      textModel: m || "grok-3-mini-fast",
      textFallbackModel: "grok-3-mini",
      visionModel: m && /vision|grok-4/i.test(m) ? m : "grok-2-vision-1212",
      visionFallbackModel: "grok-4-fast-non-reasoning",
    };
  }
  if (key.startsWith("AIza") || /gemini/i.test(m) || process.env.GEMINI_API_KEY === key) {
    const primary = normalizeGeminiModel(m) || DEFAULT_GEMINI_MODEL;
    return {
      provider: "gemini",
      endpoint: "https://generativelanguage.googleapis.com/v1/interactions",
      textModel: primary,
      textFallbackModel: FALLBACK_GEMINI_MODEL,
      visionModel: primary,
      visionFallbackModel: FALLBACK_GEMINI_MODEL,
    };
  }
  if (key.startsWith("gsk_") || /llama|mixtral|qwen/i.test(m)) {
    return {
      provider: "groq",
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      textModel: m || "llama-3.3-70b-versatile",
      textFallbackModel: "llama-3.1-8b-instant",
      visionModel: m && /vision|scout|maverick/i.test(m) ? m : "meta-llama/llama-4-scout-17b-16e-instruct",
      visionFallbackModel: "llama-3.2-11b-vision-preview",
    };
  }
  return {
    provider: "openai",
    endpoint: "https://api.openai.com/v1/chat/completions",
    textModel: m || "gpt-4o-mini",
    textFallbackModel: "gpt-4o-mini",
    visionModel: m || "gpt-4o-mini",
    visionFallbackModel: "gpt-4o-mini",
  };
}

export async function getBotAiConfig(sql: Sql): Promise<BotAiConfig> {
  if (aiConfigCache && aiConfigCache.expiresAt > Date.now()) {
    return aiConfigCache.value;
  }
  if (!botConfigTableEnsured) {
    await sql`
      create table if not exists bot_config (
        key text primary key,
        value text not null,
        updated_at timestamptz not null default now()
      )`;
    botConfigTableEnsured = true;
  }
  const rows = await sql<{ key: string; value: string }>`
    select key, value from bot_config where key in ('ai_api_key', 'ai_model')`;
  const map = new Map(rows.map((r) => [r.key, r.value.trim()]));

  const dbKey = map.get("ai_api_key") || "";
  const dbModel = map.get("ai_model") || "";
  const envKey =
    process.env.XAI_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim() ||
    process.env.GROQ_API_KEY?.trim() ||
    "";

  const apiKey = dbKey || envKey;
  if (!apiKey) {
    const empty: BotAiConfig = {
      configured: false,
      provider: null,
      endpoint: null,
      textModel: null,
      textFallbackModel: null,
      visionModel: null,
      visionFallbackModel: null,
      apiKey: null,
      source: null,
    };
    aiConfigCache = { value: empty, expiresAt: Date.now() + 30_000 };
    return empty;
  }

  const info = detectAiProvider(apiKey, dbModel || null);
  const cfg: BotAiConfig = {
    configured: true,
    provider: info.provider,
    endpoint: info.endpoint,
    textModel: info.textModel,
    textFallbackModel: info.textFallbackModel,
    visionModel: info.visionModel,
    visionFallbackModel: info.visionFallbackModel,
    apiKey,
    source: dbKey ? "db" : "env",
  };
  aiConfigCache = { value: cfg, expiresAt: Date.now() + 30_000 };
  return cfg;
}

export async function saveBotAiConfig(
  sql: Sql,
  opts: { apiKey?: string; model?: string; clearKey?: boolean },
): Promise<void> {
  aiConfigCache = null;
  await sql`
    create table if not exists bot_config (
      key text primary key,
      value text not null,
      updated_at timestamptz not null default now()
    )`;
  botConfigTableEnsured = true;
  if (opts.clearKey) {
    await sql`delete from bot_config where key in ('ai_api_key', 'ai_model')`;
    return;
  }
  const keyClean = opts.apiKey?.trim();
  const modelClean = opts.model?.trim();
  if (keyClean) {
    await sql`
      insert into bot_config (key, value, updated_at) values ('ai_api_key', ${keyClean}, now())
      on conflict (key) do update set value = excluded.value, updated_at = now()`;
  }
  if (modelClean !== undefined) {
    if (modelClean) {
      await sql`
        insert into bot_config (key, value, updated_at) values ('ai_model', ${modelClean}, now())
        on conflict (key) do update set value = excluded.value, updated_at = now()`;
    } else {
      await sql`delete from bot_config where key = 'ai_model'`;
    }
  }
}

async function callChatCompletion(
  endpoint: string,
  apiKey: string,
  models: string[],
  payload: Omit<Record<string, unknown>, "model">,
  timeoutMs: number,
): Promise<string | null> {
  const uniqueModels = [...new Set(models.filter(Boolean))];
  const deadline = Date.now() + timeoutMs;

  for (const model of uniqueModels) {
    const remaining = deadline - Date.now();
    if (remaining < 400) break;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), remaining);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model, ...payload }),
      });
      if (!res.ok) continue;
      const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const content = body.choices?.[0]?.message?.content?.trim() ?? "";
      if (content) return content;
    } catch {
      /* try fallback model */
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

/**
 * High-speed Vision OCR for BOTH Thai Bank Transfer Slips AND Thai Cash (Banknotes/Coins) + Printed Receipts.
 * Bounded to 5.2s with automatic model fallback so Telegram/Messenger webhooks stay snappy.
 */
export async function ocrSlipWithVision(buf: Buffer, mimeType: string, sql: Sql): Promise<SlipInfo | null> {
  const cfg = await getBotAiConfig(sql);
  if (!cfg.configured || !cfg.apiKey || !cfg.endpoint || !cfg.visionModel) return null;

  const b64 = buf.toString("base64");
  const systemPrompt =
    "You are an ultra-accurate Thai POS Vision OCR engine. Analyze the image and classify it as:\n" +
    '1) "slip": Thai bank transfer slip (K PLUS, SCB, KTB, BBL, KMA, ttb, MyMo, PromptPay, TrueMoney, LINE BK, Make). Extract exact transfer amount (NEVER count 0.00 fee), bank name in Thai, and reference ID.\n' +
    '2) "cash": Photo of Thai Baht cash banknotes (20 green, 50 blue, 100 red, 500 purple, 1000 gray/brown) and/or Thai coins (1, 2, 5, 10). Carefully count EVERY visible bill/coin, sum total THB into "amount", and summarize bills in Thai in "cashBreakdown" (e.g. "แบงก์ 100×2 + แบงก์ 50×1").\n' +
    '3) "receipt": Printed store/expense receipt or bill. Extract grand total THB.\n' +
    'Respond ONLY with raw JSON: {"sourceType":"slip"|"cash"|"receipt","amount":number|null,"bank":string|null,"ref":string|null,"cashBreakdown":string|null,"confidence":"high"|"medium"|"low"}.';
  const userPrompt =
    "Identify whether this is a Thai bank slip, Thai cash banknotes/coins, or a receipt, and extract the exact THB amount.";

  const content =
    cfg.provider === "gemini"
      ? await callGeminiVision({
          apiKey: cfg.apiKey,
          models: [cfg.visionModel, cfg.visionFallbackModel ?? ""],
          systemInstruction: systemPrompt,
          prompt: userPrompt,
          base64Data: b64,
          mimeType: mimeType || "image/jpeg",
          timeoutMs: 5200,
        })
      : await callChatCompletion(
          cfg.endpoint,
          cfg.apiKey,
          [cfg.visionModel, cfg.visionFallbackModel ?? ""],
          {
            temperature: 0,
            max_tokens: 240,
            messages: [
              { role: "system", content: systemPrompt },
              {
                role: "user",
                content: [
                  { type: "text", text: userPrompt },
                  { type: "image_url", image_url: { url: `data:${mimeType || "image/jpeg"};base64,${b64}` } },
                ],
              },
            ],
          },
          5200,
        );
  if (!content) return null;

  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as {
        sourceType?: string | null;
        amount?: number | string | null;
        bank?: string | null;
        ref?: string | null;
        cashBreakdown?: string | null;
        confidence?: string | null;
      };
      const amt = Number(String(parsed.amount ?? "").replace(/,/g, ""));
      const srcType =
        parsed.sourceType === "cash" || parsed.sourceType === "receipt" || parsed.sourceType === "slip"
          ? parsed.sourceType
          : "slip";
      const conf =
        parsed.confidence === "high" || parsed.confidence === "medium" || parsed.confidence === "low"
          ? parsed.confidence
          : "high";
      if (Number.isFinite(amt) && amt > 0 && amt < 1_000_000) {
        return {
          amount: Math.round(amt * 100) / 100,
          bank: parsed.bank ? String(parsed.bank).slice(0, 40) : null,
          ref: parsed.ref ? String(parsed.ref).slice(0, 40) : null,
          dateIso: new Date().toISOString(),
          raw: content,
          sourceType: srcType,
          cashBreakdown: parsed.cashBreakdown ? String(parsed.cashBreakdown).slice(0, 80) : null,
          confidence: conf,
        };
      }
    } catch {
      /* fall through to text parser */
    }
  }
  const textParsed = parseSlipText(content);
  return textParsed.amount ? textParsed : null;
}

async function buildLiveShopContext(sql: Sql) {
  await ensureBatchAndWithdrawalTables(sql);
  const [snap, pockets, stock, vault, batches, withdrawals] = await Promise.all([
    ledgerSnapshot(sql),
    getPocketBalances(sql),
    listStock(sql),
    vaultSnapshot(sql),
    sql<{ batch_code: string; flavor: string; total_cost: number; bottles_yield: number; cost_per_bottle: number; boil_minutes: number }>`
      select batch_code, flavor, total_cost::float8 as total_cost, bottles_yield::int as bottles_yield,
             cost_per_bottle::float8 as cost_per_bottle, boil_minutes::int as boil_minutes
      from boil_batches order by created_at desc limit 3`,
    sql<{ employee_name: string; total: number }>`
      select employee_name, coalesce(sum(amount), 0)::float8 as total
      from staff_withdrawals
      where (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date
      group by employee_name order by total desc`,
  ]);

  return {
    today: {
      income: snap.income,
      cashIncome: snap.cash,
      transferIncome: Math.max(0, snap.income - snap.cash),
      expense: snap.expense,
      net: snap.income - snap.expense,
      orders: snap.orders,
      pendingOrders: snap.pending,
      topItems: snap.top,
    },
    pockets: {
      counterCash: pockets.counterCash.available,
      workingCapital: pockets.workingCapital.available,
      advancePending: pockets.advance.pendingReimburse,
    },
    lowStock: stock.filter((s) => s.tracked && s.qty <= s.low).map((s) => ({ name: s.name, qty: s.qty, low: s.low })),
    stock: stock.map((s) => ({ name: s.name, price: s.price, qty: s.tracked ? s.qty : "unlimited" })),
    latestBatches: batches,
    todayWithdrawals: withdrawals,
    vault: { netProfit: vault.netProfit, sweptTotal: vault.sweptTotal, unswept: vault.unsweptAvailable },
  };
}

/** Open-ended conversational shop AI assistant (3.6s fast timeout with fallback). */
export async function askShopAi(sql: Sql, userText: string, staffName: string): Promise<string | null> {
  const cfg = await getBotAiConfig(sql);
  if (!cfg.configured || !cfg.apiKey || !cfg.endpoint || !cfg.textModel) return null;

  const ctx = await buildLiveShopContext(sql);
  const systemPrompt =
    "คุณคือผู้ช่วยผู้จัดการร้านอัจฉริยะของ JAGUAR SPK (ขายน้ำสมุนไพร 3 สูตร, ดอกกัญชาคัดเกรด, บุหรี่ซอง, มิกเซอร์น้ำแข็ง/น้ำตาลสด)\n" +
    "กฎเหล็ก:\n" +
    "1. ตอบภาษาไทยสั้น กระชับ ตรงประเด็น ทันใจ (ไม่เกิน 4-5 บรรทัด) ขึ้นตัวเลขจริงก่อนเสมอ\n" +
    "2. อ้างอิงเฉพาะตัวเลขจริงจากข้อมูลร้านที่แนบเท่านั้น ห้ามเดาหรือแต่งตัวเลข\n" +
    "3. ถ้าเกี่ยวข้อง แนะนำคำสั่งสั้น 1 ตัวอย่าง (เช่น แดง2 โอน, ค่าน้ำแข็ง 100 พักทุน, บอย เบิก 300, ส่งรูปสลิป/รูปเงินสด)";
  const userPrompt = `พนักงาน: ${staffName}\nข้อมูลร้านตอนนี้: ${JSON.stringify(ctx)}\nคำถาม: ${userText}`;

  const reply =
    cfg.provider === "gemini"
      ? await callGeminiText({
          apiKey: cfg.apiKey,
          models: [cfg.textModel, cfg.textFallbackModel ?? ""],
          systemInstruction: systemPrompt,
          prompt: userPrompt,
          timeoutMs: 3600,
        })
      : await callChatCompletion(
          cfg.endpoint,
          cfg.apiKey,
          [cfg.textModel, cfg.textFallbackModel ?? ""],
          {
            temperature: 0.25,
            max_tokens: 280,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
          },
          3600,
        );
  return reply ? esc(reply) : null;
}

/* ============================================================================
 * 2. Natural Thai Action Parsers (Zero API Key Needed)
 * ========================================================================== */

export type NaturalPocketCmd =
  | { kind: "topup"; pocket: "counter_cash" | "working_capital"; amount: number }
  | { kind: "clear_advance"; payFrom: "counter_cash" | "working_capital" }
  | { kind: "status" };

export function parseNaturalPocketCommand(text: string): NaturalPocketCmd | null {
  const t = text.trim();
  if (!t || t.startsWith("/")) return null;

  const mCounter = t.match(/^(?:เติม|ใส่|เพิ่ม)\s*(?:เงิน)?(?:เก๊ะ|เงินทอน|สดหน้าเคาน์เตอร์|หน้าเคาน์เตอร์)\s*฿?\s*(\d[\d,]*)(?:\s*บาท)?$/i);
  if (mCounter) {
    const amount = Math.round(Number(mCounter[1].replace(/,/g, "")));
    if (amount > 0 && amount <= 10_000_000) return { kind: "topup", pocket: "counter_cash", amount };
  }

  const mWork = t.match(/^(?:เติม|ใส่|เพิ่ม|โอนเข้า)\s*(?:เงิน)?(?:พักทุน|ทุนหมุนเวียน|สำรองทุน)\s*฿?\s*(\d[\d,]*)(?:\s*บาท)?$/i);
  if (mWork) {
    const amount = Math.round(Number(mWork[1].replace(/,/g, "")));
    if (amount > 0 && amount <= 10_000_000) return { kind: "topup", pocket: "working_capital", amount };
  }

  const mClear = t.match(/^(?:เคลียร์|คืน)\s*(?:เงิน|ยอด)?สำรอง(?:จ่าย)?(.*)$/i);
  if (mClear) {
    return {
      kind: "clear_advance",
      payFrom: /พักทุน/.test(mClear[1]) ? "working_capital" : "counter_cash",
    };
  }

  const isSpendingOther = /(?:ค่า|ซื้อ|เบิก|จ่าย)/.test(t) && /\d/.test(t);
  if (
    !isSpendingOther &&
    /(?:กระเป๋าเงิน|กระเป๋า\s*3|เก๊ะ|เงินทอน|เงินพักทุน|พักทุน|สำรองจ่าย|สำรองค้าง|มีเงิน(?:สด)?เท่าไหร่|มีเงินเท่าไร|สดหน้าเคาน์เตอร์)/.test(t)
  ) {
    return { kind: "status" };
  }

  return null;
}

const NON_EMPLOYEE_NAMES = new Set([
  "เงิน",
  "สด",
  "เงินสด",
  "เก๊ะ",
  "พักทุน",
  "สำรอง",
  "สำรองจ่าย",
  "ค่าแรง",
  "ค่าข้าว",
  "ค่าขนม",
  "ค่าน้ำมัน",
  "พนักงาน",
  "ลูกน้อง",
  "ตัวเอง",
  "ก่อน",
  "เพิ่ม",
  "บาท",
  "฿",
  "หน่อย",
  "ครับ",
  "ค่ะ",
  "นะ",
]);

export type NaturalWithdrawalParsed = {
  employeeName: string | null;
  amount: number;
  note: string | null;
  pocket?: ExpensePocket;
};

function stripPocketHint(text: string): { clean: string; pocket?: ExpensePocket } {
  let clean = text;
  let pocket: ExpensePocket | undefined;
  if (/(?:จาก|ด้วย|ใช้)?\s*(?:เงิน)?พักทุน/i.test(clean)) {
    pocket = "working_capital";
    clean = clean.replace(/(?:จาก|ด้วย|ใช้)?\s*(?:เงิน)?พักทุน/gi, " ");
  } else if (/(?:จาก|ด้วย|ใช้)?\s*(?:สำรองจ่าย|สำรอง|ออกก่อน)/i.test(clean)) {
    pocket = "advance";
    clean = clean.replace(/(?:จาก|ด้วย|ใช้)?\s*(?:สำรองจ่าย|สำรอง|ออกก่อน)/gi, " ");
  } else if (/(?:จาก|ด้วย|ใช้)?\s*(?:สดหน้าเคาน์เตอร์|หน้าเคาน์เตอร์|เงินเก๊ะ|เก๊ะ|เงินสด|จ่ายสด)/i.test(clean)) {
    pocket = "counter_cash";
    clean = clean.replace(/(?:จาก|ด้วย|ใช้)?\s*(?:สดหน้าเคาน์เตอร์|หน้าเคาน์เตอร์|เงินเก๊ะ|เก๊ะ|เงินสด|จ่ายสด)/gi, " ");
  }
  return { clean: clean.replace(/\s+/g, " ").trim(), pocket };
}

export function parseNaturalWithdrawal(text: string): NaturalWithdrawalParsed | null {
  const trimmed = text.trim();
  if (!trimmed || !/เบิก/.test(trimmed) || trimmed.startsWith("/")) return null;
  if (/(?:ใครเบิก|เบิกไปเท่าไหร่|ยอดเบิก|สรุปเบิก|พนักงานเบิกทั้งหมด)/.test(trimmed)) return null;

  const { clean, pocket } = stripPocketHint(trimmed);
  const sanitizeName = (s: string) => s.replace(/^(?:น้อง|พี่|นาย|คุณ)/, "").trim();

  // Pattern 1: "บอย เบิก 300 [หมายเหตุ]" or "บอยเบิก 300"
  const mPrefixName = clean.match(/^([ก-๙a-zA-Z]{2,20})\s*เบิก(?:เงิน|ค่าแรง)?\s*฿?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(?:บาท|฿)?\s*(.*)$/i);
  if (mPrefixName && !NON_EMPLOYEE_NAMES.has(mPrefixName[1].toLowerCase())) {
    const amt = Number(mPrefixName[2].replace(/,/g, ""));
    if (amt > 0 && amt <= 10_000_000) {
      return {
        employeeName: sanitizeName(mPrefixName[1]),
        amount: amt,
        note: mPrefixName[3]?.trim() || null,
        pocket,
      };
    }
  }

  // Pattern 2: "เบิก บอย 300" or "เบิก เงิน 300"
  const mDrawFirst = clean.match(/^เบิก(?:เงิน|ค่าแรง)?\s+([ก-๙a-zA-Z]{1,20})\s+฿?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(?:บาท|฿)?\s*(.*)$/i);
  if (mDrawFirst) {
    const candidate = sanitizeName(mDrawFirst[1]);
    const amt = Number(mDrawFirst[2].replace(/,/g, ""));
    if (amt > 0 && amt <= 10_000_000) {
      const isFake = NON_EMPLOYEE_NAMES.has(candidate.toLowerCase()) || /^ค่า/.test(candidate);
      return {
        employeeName: isFake ? null : candidate,
        amount: amt,
        note: (isFake && /^ค่า/.test(candidate) ? `${candidate} ` : "") + (mDrawFirst[3]?.trim() || "") || null,
        pocket,
      };
    }
  }

  // Pattern 3: "เบิก 300 บอย [หมายเหตุ]" or "เบิกเงิน 300"
  const mAmtFirst = clean.match(/^เบิก(?:เงิน|ค่าแรง)?\s*฿?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(?:บาท|฿)?(?:\s+(\S+))?\s*(.*)$/i);
  if (mAmtFirst) {
    const amt = Number(mAmtFirst[1].replace(/,/g, ""));
    if (amt > 0 && amt <= 10_000_000) {
      const candidate = mAmtFirst[2] ? sanitizeName(mAmtFirst[2]) : "";
      const validEmp = candidate && !NON_EMPLOYEE_NAMES.has(candidate.toLowerCase()) && !/^ค่า/.test(candidate);
      const tailNote = [validEmp ? "" : mAmtFirst[2] ?? "", mAmtFirst[3] ?? ""].join(" ").trim() || null;
      return {
        employeeName: validEmp ? candidate : null,
        amount: amt,
        note: tailNote,
        pocket,
      };
    }
  }

  return null;
}

export type NaturalExpenseParsed = {
  amount: number;
  catKey: (typeof BOT_CATS)[number]["key"] | null;
  note: string | null;
  pocket?: ExpensePocket;
  pocketAmount?: number | null;
  pocket2?: ExpensePocket | null;
  autoDual?: boolean;
  mixerItems?: { presetKey: MixerPresetKey; qty: number; label: string; unit: string; unitPrice: number; category: string }[];
  autoCommit: boolean;
};

function parsePocketTokenWord(w: string): ExpensePocket | null {
  const s = w.toLowerCase();
  if (/พักทุน/.test(s)) return "working_capital";
  if (/สำรอง|ออกก่อน/.test(s)) return "advance";
  if (/สด|เก๊ะ|เคาน์เตอร์/.test(s)) return "counter_cash";
  return null;
}

function extractPocketFromExpense(text: string): {
  clean: string;
  pocket?: ExpensePocket;
  pocketAmount?: number | null;
  pocket2?: ExpensePocket | null;
  autoDual?: boolean;
} {
  let clean = text;
  let pocket: ExpensePocket | undefined;
  let pocketAmount: number | null | undefined;
  let pocket2: ExpensePocket | null | undefined;
  let autoDual = false;

  // Explicit dual pocket with amounts e.g. "สด 200 พักทุน 300" or "พักทุน 400 สำรอง 100"
  const dualAmtRe =
    /(?:จาก|จ่าย)?\s*(สดหน้าเคาน์เตอร์|หน้าเคาน์เตอร์|เงินสด|สด|เก๊ะ|เงินพักทุน|พักทุน|สำรองจ่าย|สำรอง)\s*[:=]?\s*(\d[\d,]*)\s*(?:บาท)?\s*(?:[,+กับและ/\s]+)\s*(สดหน้าเคาน์เตอร์|หน้าเคาน์เตอร์|เงินสด|สด|เก๊ะ|เงินพักทุน|พักทุน|สำรองจ่าย|สำรอง)\s*[:=]?\s*(\d[\d,]*)\s*(?:บาท)?/i;
  const dm = clean.match(dualAmtRe);
  if (dm) {
    const p1 = parsePocketTokenWord(dm[1]);
    const a1 = Number(dm[2].replace(/,/g, ""));
    const p2 = parsePocketTokenWord(dm[3]);
    if (p1 && p2 && p1 !== p2 && a1 > 0) {
      pocket = p1;
      pocketAmount = a1;
      pocket2 = p2;
      clean = clean.replace(dm[0], " ").replace(/\s+/g, " ").trim();
      return { clean, pocket, pocketAmount, pocket2, autoDual: true };
    }
  }

  // Dual auto-split words e.g. "สดกับพักทุน", "พักทุนกับสำรอง", "จ่ายผสม", "2 ส่วน"
  const pairRe =
    /(?:จาก|จ่าย)?\s*(สดหน้าเคาน์เตอร์|หน้าเคาน์เตอร์|เงินสด|สด|เก๊ะ|เงินพักทุน|พักทุน|สำรองจ่าย|สำรอง)\s*(?:กับ|และ|\+|\/|ผสม)\s*(สดหน้าเคาน์เตอร์|หน้าเคาน์เตอร์|เงินสด|สด|เก๊ะ|เงินพักทุน|พักทุน|สำรองจ่าย|สำรอง)/i;
  const pm = clean.match(pairRe);
  if (pm) {
    const p1 = parsePocketTokenWord(pm[1]);
    const p2 = parsePocketTokenWord(pm[2]);
    if (p1 && p2 && p1 !== p2) {
      pocket = p1;
      pocket2 = p2;
      autoDual = true;
      clean = clean.replace(pm[0], " ").replace(/\s+/g, " ").trim();
      return { clean, pocket, pocket2, autoDual };
    }
  }

  if (/จ่ายผสม|2\s*ส่วน|สองส่วน/.test(clean)) {
    autoDual = true;
    pocket = "counter_cash";
    pocket2 = "working_capital";
    clean = clean.replace(/(?:แบบ)?(?:จ่ายผสม|2\s*ส่วน|สองส่วน)/gi, " ").replace(/\s+/g, " ").trim();
  }

  // Single pocket mention
  const singlePocketRes: [RegExp, ExpensePocket][] = [
    [/(?:ใช้|จ่าย(?:จาก|ด้วย)?|จาก)?\s*(?:เงิน)?พักทุน/gi, "working_capital"],
    [/(?:ใช้|จ่าย(?:จาก|ด้วย)?|จาก)?\s*(?:สำรองจ่าย|สำรอง|ออกก่อน)/gi, "advance"],
    [/(?:ใช้|จ่าย(?:จาก|ด้วย)?|จาก)?\s*(?:สดหน้าเคาน์เตอร์|หน้าเคาน์เตอร์|เงินเก๊ะ|เก๊ะ|จ่ายสด|เงินสด)/gi, "counter_cash"],
  ];
  for (const [re, pk] of singlePocketRes) {
    if (re.test(clean)) {
      pocket = pocket ?? pk;
      clean = clean.replace(re, " ").replace(/\s+/g, " ").trim();
      break;
    }
  }

  return { clean, pocket, pocketAmount, pocket2, autoDual };
}

export function parseNaturalExpense(text: string): NaturalExpenseParsed | null {
  const raw = text.trim();
  if (!raw || raw.startsWith("/")) return null;
  if (/(?:เหลือ|กี่|เท่าไหร่|เท่าไร|มั้ย|ไหม|\?)/.test(raw)) return null;
  if (/^(?:เติมเก๊ะ|เติมเงินทอน|เติมพักทุน|ต้ม|หม้อต้ม)/.test(raw)) return null;

  const { clean, pocket, pocketAmount, pocket2, autoDual } = extractPocketFromExpense(raw);

  // 1) Multi-mixer & Syrup detection: e.g. "ซื้อน้ำตาลสด 4 ติ่งฟง 1 น้ำแข็ง 2" or "ไซรัปแดง 2"
  // Do NOT treat "ค่าน้ำแข็ง 100" or "น้ำแข็ง 100 บาท" as 100 sacks unless explicit unit (ขวด/กระสอบ/ถุง) or ×/* is present!
  const hasExplicitUnitOrMul = /(?:\d+\s*(?:ขวด|กระสอบ|ถุง)|[x×*]\s*\d+)/i.test(clean);
  const looksLikeBahtFee = /^(?:จ่าย)?ค่า|บาท\s*$|฿/i.test(clean) && !hasExplicitUnitOrMul;
  const mixerRe = /(น้ำตาลสด|ติ่งฟง|น้ำแข็ง|ไซรัป\s*(?:แดง|เงิน|ขาว|ไก่)|syrup\s*(?:แดง|เงิน|ขาว|ไก่|red|silver|kai))\s*[x×*]?\s*(\d{1,3})\s*(?:ขวด|กระสอบ|ถุง)?/gi;
  const mixerMatches = looksLikeBahtFee ? [] : [...clean.matchAll(mixerRe)];
  if (mixerMatches.length > 0) {
    const allSensibleQty = mixerMatches.every((m) => Number(m[2]) <= 24 || /(?:ขวด|กระสอบ|ถุง|[x×*])/i.test(m[0]));
    if (allSensibleQty) {
      let residual = clean;
      const mixerItems: NonNullable<NaturalExpenseParsed["mixerItems"]> = [];
      for (const m of mixerMatches) {
        residual = residual.replace(m[0], " ");
        const qty = Math.max(1, Math.min(500, Number(m[2])));
        const tok = m[1].toLowerCase().replace(/\s+/g, "");
        let presetKey: MixerPresetKey = "palm_sugar";
        if (tok.includes("ติ่งฟง")) presetKey = "dingfong";
        else if (tok.includes("น้ำแข็ง")) presetKey = "ice_sack";
        else if (tok.includes("แดง") || tok.includes("red")) presetKey = "syrup_red";
        else if (tok.includes("เงิน") || tok.includes("ขาว") || tok.includes("silver")) presetKey = "syrup_silver";
        else if (tok.includes("ไก่") || tok.includes("kai")) presetKey = "syrup_kai";
        const preset = MIXER_PRESETS.find((p) => p.key === presetKey)!;
        mixerItems.push({
          presetKey,
          qty,
          label: preset.label,
          unit: preset.unit,
          unitPrice: preset.unitPrice,
          category: preset.category,
        });
      }
      const cleanRes = residual.replace(/^(?:ซื้อ|สั่ง|ลง|จ่าย|รับ|ค่า|กับ|และ|\+|,|\s)+|(?:ครับ|ค่ะ|นะ|แล้ว|รวม|\s)+$/gi, "").trim();
      if (!/\d/.test(cleanRes)) {
        const amount = mixerItems.reduce((s, it) => s + it.unitPrice * it.qty, 0);
        const onlyIce = mixerItems.every((m) => m.presetKey === "ice_sack");
        const summaryNote = mixerItems.map((m) => `${m.label} ${m.unitPrice}฿×${m.qty}${m.unit}`).join(" + ");
        return {
          amount,
          catKey: onlyIce ? "ice" : "mixer",
          note: cleanRes ? `${summaryNote} · ${cleanRes}` : summaryNote,
          pocket,
          pocketAmount,
          pocket2,
          autoDual,
          mixerItems,
          autoCommit: true,
        };
      }
    }
  }

  // 2) If dual pocket split already captured exact pocket1Amount & pocket2Amount from raw text e.g. "ค่าของ 500 สด 200 พักทุน 300" or "ค่าของ สด 200 พักทุน 300"
  const dualAmountsMatch = raw.match(
    /(?:สดหน้าเคาน์เตอร์|หน้าเคาน์เตอร์|เงินสด|สด|เก๊ะ|เงินพักทุน|พักทุน|สำรองจ่าย|สำรอง)\s*[:=]?\s*(\d[\d,]*)\s*(?:บาท)?\s*(?:[,+กับและ/\s]+)\s*(?:สดหน้าเคาน์เตอร์|หน้าเคาน์เตอร์|เงินสด|สด|เก๊ะ|เงินพักทุน|พักทุน|สำรองจ่าย|สำรอง)\s*[:=]?\s*(\d[\d,]*)/i,
  );

  // Extract primary expense amount whether at beginning or end
  let amount: number | null = null;
  let note: string | null = null;

  const strippedPrefix = clean.replace(/^(?:รายจ่าย|ลงรายจ่าย|บันทึกจ่าย|จ่าย|ซื้อ)\s+/i, "").trim();
  const hasExplicitCue = /^(?:รายจ่าย|ลงรายจ่าย|บันทึกจ่าย|จ่าย|ซื้อ|ค่า|เติมแก๊ส|เติมก๊าซ)/i.test(clean);

  // Case A: number first e.g. "350 ค่าขวด" or "100"
  const mFirst = strippedPrefix.match(/^฿?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(?:บาท|฿)?\s*(.*)$/i);
  // Case B: number at end e.g. "ค่าน้ำแข็ง 100" or "ซื้อถุงหิ้ว 80 บาท"
  const mEnd = strippedPrefix.match(/^(.+?)\s+฿?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(?:บาท|฿)?$/i);

  if (mFirst && Number(mFirst[1].replace(/,/g, "")) > 0) {
    amount = Number(mFirst[1].replace(/,/g, ""));
    note = mFirst[2]?.trim() || null;
  } else if (mEnd && Number(mEnd[2].replace(/,/g, "")) > 0) {
    amount = Number(mEnd[2].replace(/,/g, ""));
    note = mEnd[1]?.trim() || null;
  } else if (dualAmountsMatch) {
    const a1 = Number(dualAmountsMatch[1].replace(/,/g, ""));
    const a2 = Number(dualAmountsMatch[2].replace(/,/g, ""));
    if (a1 > 0 && a2 > 0) {
      amount = a1 + a2;
      note = strippedPrefix || "รายจ่าย 2 ส่วน";
    }
  }

  if (!amount || amount <= 0 || amount > 10_000_000) return null;

  const cleanNote = note?.replace(/(?:ครับ|ค่ะ|คะ|นะ|จ้า)$/i, "").trim() || null;
  const catKey = guessCat(`${cleanNote ?? ""} ${clean}`);
  const autoCommit = Boolean((hasExplicitCue || catKey) && cleanNote);

  return {
    amount,
    catKey: catKey ?? (hasExplicitCue ? "other" : null),
    note: cleanNote,
    pocket,
    pocketAmount,
    pocket2,
    autoDual,
    autoCommit,
  };
}

export type NaturalStockAction = {
  mode: "receive" | "set";
  row: StockRow;
  qty: number;
};

export function parseNaturalStockAction(text: string, stock: StockRow[]): NaturalStockAction | null {
  const t = text.trim();
  if (!t || t.startsWith("/")) return null;
  const m = t.match(/^(รับของ|รับเข้า|เติมสต๊อก|เติมสต็อก|เข้าของ|ลงสต๊อก|นับสต๊อก|นับสต็อก|ตั้งสต๊อก|เช็คสต๊อกเป็น)\s+(.+?)\s*[x×*+]?\s*(\d{1,5})\s*(?:ขวด|ซอง|กรัม|จี|g|ชิ้น|ถุง)?$/i);
  if (!m) return null;
  const mode = /นับ|ตั้ง|เช็ค/.test(m[1]) ? "set" : "receive";
  const row = resolveStockRow(stock, m[2]);
  const qty = Math.floor(Number(m[3]));
  if (!row || !Number.isFinite(qty) || qty < (mode === "set" ? 0 : 1) || qty > 100_000) return null;
  return { mode, row, qty };
}

export type NaturalBoilParsed = {
  flavor: FlavorKey;
  palmSugarQty: number;
  dingfongQty: number;
  syrupQty: number;
  iceSackQty: number;
  bottlesYield: number;
  boilMinutes: number;
  autoSave: boolean;
};

export function parseNaturalBoilText(text: string): NaturalBoilParsed | null {
  const t = text.trim();
  if (!t || t.startsWith("/") || !/(?:ต้ม|หม้อต้ม|หม้อ)/.test(t)) return null;
  if (/(?:กี่บาท|กี่ขวด|ล่าสุด|ประวัติ|เท่าไหร่|\?)/.test(t)) return null;

  let flavor: FlavorKey = "red";
  if (/เงิน|ขาว|silver/i.test(t)) flavor = "silver";
  else if (/ไก่|kai/i.test(t)) flavor = "kai";

  const mPalm = t.match(/น้ำตาลสด\s*[x×*]?\s*(\d{1,3})/i);
  const mDing = t.match(/ติ่งฟง\s*[x×*]?\s*(\d{1,3})/i);
  const mSyr = t.match(/(?:ไซรัป|syrup)\s*(?:แดง|เงิน|ไก่)?\s*[x×*]?\s*(\d{1,3})/i);
  const mIce = t.match(/น้ำแข็ง\s*[x×*]?\s*(\d{1,3})/i);
  const mYield = t.match(/(?:ได้|ออก|จำนวน)\s*(\d{1,4})\s*ขวด/i) || t.match(/(\d{1,4})\s*ขวด/);
  const mMin = t.match(/(\d{1,4})\s*(?:นาที|น\.|min)/i);

  const hasAnyField = Boolean(mPalm || mDing || mSyr || mIce || mYield || mMin || /^ต้ม\s*(?:แดง|เงิน|ไก่|หม้อ)/i.test(t));
  if (!hasAnyField) return null;

  return {
    flavor,
    palmSugarQty: mPalm ? Number(mPalm[1]) : 4,
    dingfongQty: mDing ? Number(mDing[1]) : 1,
    syrupQty: mSyr ? Number(mSyr[1]) : 1,
    iceSackQty: mIce ? Number(mIce[1]) : 2,
    bottlesYield: mYield ? Math.max(1, Number(mYield[1])) : 30,
    boilMinutes: mMin ? Math.max(1, Number(mMin[1])) : 45,
    autoSave: Boolean(mYield),
  };
}

/* ============================================================================
 * 3. Conversational Shop Q&A & Smart Advisor
 * ========================================================================== */

export type ShopConversationReply = {
  handled: boolean;
  html: string;
  buttons?: PosBtn[][];
  cardKind?: "today" | "stock" | "vault" | "low";
};

function findMentionedProducts(text: string, stock: StockRow[]): StockRow[] {
  const hits: StockRow[] = [];
  const words = text
    .replace(/[?？!.,]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/(?:เหลือกี่ขวด|เหลือกี่ซอง|เหลือกี่ชิ้น|เหลือกี่|เหลือเท่าไหร่|เหลือมั้ย|เหลือไหม|มีมั้ย|มีไหม|เท่าไหร่|ราคา|กี่บาท|กี่ขวด|กี่ซอง|บ้าง|มั่ง|ล่ะ|หน่อย|ครับ|ค่ะ|นะ)$/i, "").trim())
    .filter(Boolean);
  for (const w of words) {
    const r = resolveProductAlias(w, stock);
    if (r && !hits.some((h) => h.id === r.id)) hits.push(r);
  }
  if (!hits.length) {
    for (const s of stock) {
      const short = s.name.replace(/^บุหรี่\s*/, "").split(" ")[0];
      if (short && text.toLowerCase().includes(short.toLowerCase())) hits.push(s);
    }
  }
  return hits;
}

export async function answerShopConversation(
  sql: Sql,
  text: string,
  staffName: string,
  opts?: { isPrivate?: boolean; isMentioned?: boolean; allowAi?: boolean },
): Promise<ShopConversationReply> {
  const t = text.trim();
  if (!t) return { handled: false, html: "" };
  const allowAi = opts?.allowAi !== false;

  // 0a. Ultra-fast conversational acknowledgements (no wasted DB/LLM latency)
  if (/^(?:ขอบคุณ(?:ครับ|ค่ะ|มาก|จ้า)?|ขอบใจ|โอเค(?:ครับ|ค่ะ)?|ok|okay|รับทราบ(?:ครับ|ค่ะ)?|เยี่ยม|สุดยอด|ดีมาก|จัดไป|555+|🙏+|👍+)$/i.test(t)) {
    return {
      handled: true,
      html: `รับทราบครับ ${esc(staffName)} ⚡ มีอะไรให้ช่วยพิมพ์สั่งหรือส่งรูปสลิป/รูปเงินสดมาได้เลย!`,
    };
  }

  // 0b. Instant Cash vs Transfer breakdown ("ยอดโอนวันนี้", "รับสดเท่าไหร่", "โอนเข้ากี่บาท")
  if (/(?:ยอดโอน|โอนเข้า|รับโอน|ยอดสด|รับสด|ขายสด|เงินสดวันนี้|สดกับโอน|โอนกับสด)/.test(t)) {
    const [snap, pockets] = await Promise.all([ledgerSnapshot(sql), getPocketBalances(sql)]);
    const transfer = Math.max(0, snap.income - snap.cash);
    return {
      handled: true,
      html:
        `💳 <b>แยกยอดรับวันนี้ (${snap.orders} บิล)</b>\n` +
        `• 📲 โอน / QR: <b>${baht(transfer)}</b>\n` +
        `• 💵 เงินสดขายหน้าร้าน: <b>${baht(snap.cash)}</b>\n` +
        `• 💰 รวมรายรับทั้งหมด: <b>${baht(snap.income)}</b>\n` +
        `• 🧾 สดเหลือในเก๊ะตอนนี้: <b>${baht(pockets.counterCash.available)}</b>`,
      buttons: [
        [
          { text: "📊 สรุปยอดวันนี้", data: "c:today" },
          { text: "💼 3 กระเป๋าเงิน", data: "c:exp" },
        ],
      ],
    };
  }

  // 0c. Instant Yesterday vs Today / Shift Close summary ("เมื่อวาน", "เทียบเมื่อวาน", "ปิดกะ", "ปิดร้าน", "สรุปกะ")
  if (/(?:เมื่อวาน|เทียบเมื่อวาน|ปิดกะ|ปิดร้าน|สรุปกะ|ส่งกะ)/.test(t)) {
    const [snap, pockets, yRows] = await Promise.all([
      ledgerSnapshot(sql),
      getPocketBalances(sql),
      sql<{ kind: string; total: number }>`
        select kind, coalesce(sum(amount), 0)::float8 as total
        from ledger_entries
        where (created_at at time zone 'Asia/Bangkok')::date = ((now() at time zone 'Asia/Bangkok')::date - interval '1 day')::date
        group by kind`,
    ]);
    const yInc = yRows.find((r) => r.kind === "income")?.total ?? 0;
    const yExp = yRows.find((r) => r.kind === "expense")?.total ?? 0;
    const diff = snap.income - yInc;
    const pct = yInc > 0 ? Math.round((diff / yInc) * 100) : null;
    const trend = diff >= 0 ? `📈 +${baht(diff)}${pct !== null ? ` (+${pct}%)` : ""}` : `📉 -${baht(Math.abs(diff))}${pct !== null ? ` (${pct}%)` : ""}`;
    return {
      handled: true,
      html:
        `🌙 <b>สรุปกะ & เทียบเมื่อวาน</b>\n` +
        `• วันนี้: รับ <b>${baht(snap.income)}</b> · จ่าย <b>${baht(snap.expense)}</b> · สุทธิ <b>${baht(snap.income - snap.expense)}</b>\n` +
        `• เมื่อวาน: รับ <b>${baht(yInc)}</b> · จ่าย <b>${baht(yExp)}</b> · สุทธิ <b>${baht(yInc - yExp)}</b>\n` +
        `• เทียบรายรับ: <b>${trend}</b>\n` +
        `• เงินเก๊ะคงเหลือ: <b>${baht(pockets.counterCash.available)}</b> · พักทุน: <b>${baht(pockets.workingCapital.available)}</b>`,
      buttons: [
        [
          { text: "📊 การ์ดสรุปวันนี้", data: "c:today" },
          { text: "🔐 เซฟกำไร", data: "c:vault" },
        ],
      ],
    };
  }

  // 1. Low stock questions
  if (/(?:อะไรใกล้หมด|ของใกล้หมด|ใกล้หมด|อะไรหมด|ของหมด|ต้องเติมอะไร)/.test(t)) {
    const stock = await listStock(sql);
    const low = stock.filter((r) => r.tracked && r.qty <= r.low);
    if (!low.length) {
      return {
        handled: true,
        html: `✅ <b>สต๊อกทุกรายการยังเหลือเพียงพอครับ</b> (ไม่มีรายการที่ต่ำกว่าเกณฑ์)`,
        buttons: [[{ text: "📦 ดูสต๊อกทั้งหมด", data: "c:stock" }]],
      };
    }
    const lines = low.map((r) => `${r.qty <= 0 ? "🔴 หมด" : "🟠 ใกล้หมด"} <b>${esc(r.name)}</b> — เหลือ <b>${r.qty}</b> (เตือนที่ ${r.low})`).join("\n");
    return {
      handled: true,
      cardKind: "low",
      html: `⚠️ <b>รายการใกล้หมด (${low.length} รายการ)</b>\n${lines}\n\nกดเติมสต๊อก +10 ได้เลย 👇`,
      buttons: low.slice(0, 6).map((r) => [{ text: `➕ เติม ${r.name} +10`, data: `s:add:${r.id}:10` }]),
    };
  }

  // 2. Specific item or category stock / price inquiry ("น้ำแดงเหลือกี่ขวด", "คิงมีมั้ย", "ราคาบุหรี่", "ดอกเหลืออะไรบ้าง")
  if (/(?:เหลือ|กี่ขวด|กี่ซอง|กี่ชิ้น|กี่กรัม|มีมั้ย|มีไหม|เช็คของ|เช็กของ|สต๊อก|สต็อก|ราคา(?:เท่า|อะไร|กี่)?)/.test(t)) {
    const stock = await listStock(sql);
    const items = findMentionedProducts(t, stock);
    if (items.length > 0 && items.length <= 4) {
      const todays = await sql<{ items_json: string }>`
        select items_json from orders
        where status <> 'cancelled' and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date`;
      const soldMap = new Map<string, number>();
      for (const o of todays) {
        try {
          for (const it of JSON.parse(o.items_json) as { id?: string; qty?: number }[]) {
            if (it?.id) soldMap.set(it.id, (soldMap.get(it.id) ?? 0) + (Number(it.qty) || 0));
          }
        } catch {
          /* ignore */
        }
      }
      const lines = items.map((r) => {
        const icon = !r.tracked ? "⚪" : r.qty <= 0 ? "🔴" : r.qty <= r.low ? "🟠" : "🟢";
        const stockText = r.tracked ? `<b>${r.qty}</b> ชิ้น${r.qty <= r.low ? " (ใกล้หมด!)" : ""}` : "พร้อมขาย (ไม่จำกัด)";
        const sold = soldMap.get(r.id) ?? 0;
        const unitProfit = r.cost > 0 ? ` · กำไร ~${baht(r.price - r.cost)}/ชิ้น` : "";
        return `${icon} <b>${esc(r.name)}</b> (ราคา ${baht(r.price)}${unitProfit})\n   📦 คงเหลือ: ${stockText} · วันนี้ขายไป ${sold}`;
      });
      const btns: PosBtn[][] = [
        items.slice(0, 2).map((r) => ({ text: `⚡ ขาย ${r.name.replace(/^บุหรี่\s*/, "").slice(0, 14)} ×1`, data: `p:pick:${r.id}:1` })),
        items.slice(0, 2).map((r) => ({ text: `➕ เติม ${r.name.replace(/^บุหรี่\s*/, "").slice(0, 12)} +10`, data: `s:add:${r.id}:10` })),
      ];
      return { handled: true, html: `📦 <b>เช็กสินค้าหน้าร้าน</b>\n\n${lines.join("\n\n")}`, buttons: btns };
    }

    // Category level query ("น้ำเหลือกี่ขวด", "ดอกเหลืออะไรบ้าง", "บุหรี่มีอะไรบ้าง")
    let cat: string | null = null;
    if (/น้ำ|ท่อม|สมุนไพร/.test(t)) cat = "bottle";
    else if (/ดอก|กัญ|บูฟ/.test(t)) cat = "flower";
    else if (/บุหรี่|ซอง/.test(t)) cat = "smoke";

    if (cat) {
      const catRows = stock.filter((s) => s.cat === cat);
      const lines = catRows.map((r) => {
        const icon = !r.tracked ? "⚪" : r.qty <= 0 ? "🔴" : r.qty <= r.low ? "🟠" : "🟢";
        return `${icon} <b>${esc(r.name)}</b> (${baht(r.price)}) — ${r.tracked ? `เหลือ <b>${r.qty}</b>` : "พร้อมขาย"}`;
      });
      return {
        handled: true,
        html: `📦 <b>สถานะหมวด${cat === "bottle" ? "น้ำสมุนไพร" : cat === "flower" ? "ดอก" : "บุหรี่"}</b>\n${lines.join("\n")}`,
        buttons: [[{ text: `⚡ เปิดขายหมวดนี้`, data: `p:grp:${cat}` }, { text: "➕ รับของเข้า", data: "c:recv" }]],
      };
    }

    // General stock inquiry
    const lowCount = stock.filter((r) => r.tracked && r.qty <= r.low).length;
    const summaryLines = stock
      .slice(0, 10)
      .map((r) => `${!r.tracked ? "⚪" : r.qty <= 0 ? "🔴" : r.qty <= r.low ? "🟠" : "🟢"} ${esc(r.name)} — <b>${r.tracked ? r.qty : "∞"}</b>`)
      .join("\n");
    return {
      handled: true,
      cardKind: "stock",
      html: `📦 <b>สรุปสต๊อกหน้าร้านตอนนี้</b> (${lowCount ? `⚠️ ใกล้หมด ${lowCount} รายการ` : "✅ ปกติ"})\n${summaryLines}`,
    };
  }

  // 3. Today's sales / summary / shift profit
  if (/(?:วันนี้|ยอดขาย|สรุปยอด|ขายได้เท่า|ได้กี่บาท|ยอดเงินวันนี้|สรุปกะ|กำไรวันนี้|ยอดตอนนี้)/.test(t) && !/เมื่อวาน|7\s*วัน|อาทิตย์|สัปดาห์|เดือน/.test(t)) {
    const [snap, pockets] = await Promise.all([ledgerSnapshot(sql), getPocketBalances(sql)]);
    const transfer = Math.max(0, snap.income - snap.cash);
    const net = snap.income - snap.expense;
    const topLine = snap.top[0] ? `\n🏆 ขายดีสุด: <b>${esc(snap.top[0].name)}</b> (${snap.top[0].qty} ชิ้น)` : "";
    return {
      handled: true,
      cardKind: "today",
      html:
        `📊 <b>สรุปยอดร้านวันนี้</b>\n` +
        `💰 รายรับรวม: <b>${baht(snap.income)}</b> (${snap.orders} ออเดอร์)\n` +
        `   • 💵 เงินสด ${baht(snap.cash)} · 📲 โอน/QR ${baht(transfer)}\n` +
        `💸 รายจ่ายรวม: <b>${baht(snap.expense)}</b>\n` +
        `✨ คงเหลือสุทธิ: <b>${baht(net)}</b>${topLine}\n` +
        `━━━━━━━━━━━━━━\n` +
        `💼 <b>กระเป๋าเงินตอนนี้:</b>\n` +
        `• สดเก๊ะ <b>${baht(pockets.counterCash.available)}</b> · พักทุน <b>${baht(pockets.workingCapital.available)}</b> · สำรองค้าง <b>${baht(pockets.advance.pendingReimburse)}</b>`,
    };
  }

  // 4. Yesterday / 7-day / monthly performance
  if (/(?:เมื่อวาน|7\s*วัน|อาทิตย์|สัปดาห์|เดือนนี้|เปรียบเทียบ)/.test(t)) {
    const [yRow] = await sql<{ inc: number; ord: number; exp: number }>`
      select
        coalesce((select sum(total) from orders where status <> 'cancelled' and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date - 1), 0)::float8 +
        coalesce((select sum(amount) from ledger_entries where kind='income' and counts and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date - 1), 0)::float8 as inc,
        coalesce((select count(*) from orders where status <> 'cancelled' and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date - 1), 0)::int as ord,
        coalesce((select sum(amount) from ledger_entries where kind='expense' and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date - 1), 0)::float8 as exp`;

    if (/เมื่อวาน/.test(t)) {
      const snap = await ledgerSnapshot(sql);
      const diff = snap.income - yRow.inc;
      const diffText = diff >= 0 ? `📈 ดีกว่าเมื่อวาน +${baht(diff)}` : `📉 น้อยกว่าเมื่อวาน ${baht(Math.abs(diff))}`;
      return {
        handled: true,
        html:
          `📅 <b>สรุปยอดเมื่อวาน</b>\n` +
          `💰 รายรับ: <b>${baht(yRow.inc)}</b> (${yRow.ord} ออเดอร์)\n` +
          `💸 รายจ่าย: <b>${baht(yRow.exp)}</b>\n` +
          `✨ สุทธิ: <b>${baht(yRow.inc - yRow.exp)}</b>\n\n` +
          `เทียบกับวันนี้ (${baht(snap.income)}): <b>${diffText}</b>`,
      };
    }

    const daysBack = /เดือน/.test(t) ? 30 : 7;
    const label = /เดือน/.test(t) ? "30 วันล่าสุด / เดือนนี้" : "7 วันล่าสุด";
    const [agg] = await sql<{ inc: number; ord: number; exp: number }>`
      select
        coalesce((select sum(total) from orders where status <> 'cancelled' and created_at >= now() - make_interval(days => ${daysBack})), 0)::float8 +
        coalesce((select sum(amount) from ledger_entries where kind='income' and counts and created_at >= now() - make_interval(days => ${daysBack})), 0)::float8 as inc,
        coalesce((select count(*) from orders where status <> 'cancelled' and created_at >= now() - make_interval(days => ${daysBack})), 0)::int as ord,
        coalesce((select sum(amount) from ledger_entries where kind='expense' and created_at >= now() - make_interval(days => ${daysBack})), 0)::float8 as exp`;

    return {
      handled: true,
      html:
        `📆 <b>สรุปผลงานร้าน (${label})</b>\n` +
        `💰 รายรับรวม: <b>${baht(agg.inc)}</b> (${agg.ord} ออเดอร์)\n` +
        `💸 รายจ่ายรวม: <b>${baht(agg.exp)}</b>\n` +
        `✨ กำไร/สุทธิ: <b>${baht(agg.inc - agg.exp)}</b> (เฉลี่ยวันละ ${baht(agg.inc / daysBack)})`,
    };
  }

  // 5. Staff withdrawal queries
  if (/(?:ใครเบิก|เบิกไป|ยอดเบิก|พนักงานเบิก|สรุปเบิก)/.test(t)) {
    await ensureBatchAndWithdrawalTables(sql);
    const rows = await sql<{ employee_name: string; today_amt: number; month_amt: number }>`
      select
        employee_name,
        coalesce(sum(amount) filter (where (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date), 0)::float8 as today_amt,
        coalesce(sum(amount) filter (where date_trunc('month', created_at at time zone 'Asia/Bangkok') = date_trunc('month', now() at time zone 'Asia/Bangkok')), 0)::float8 as month_amt
      from staff_withdrawals
      where created_at >= now() - interval '45 days'
      group by employee_name
      order by month_amt desc
      limit 10`;

    if (!rows.length) {
      return {
        handled: true,
        html: `👷 <b>ยังไม่มีประวัติพนักงานเบิกเงินครับ</b>\nพิมพ์ <code>เบิก บอย 300</code> หรือกดปุ่มด้านล่างได้เลย`,
        buttons: [[{ text: "👷 เปิดเมนูเบิกเงิน", data: "c:draw" }]],
      };
    }
    const lines = rows.map((r) => `• <b>${esc(r.employee_name)}</b> — วันนี้ ${baht(r.today_amt)} · เดือนนี้ <b>${baht(r.month_amt)}</b>`).join("\n");
    return {
      handled: true,
      html: `👷 <b>สรุปยอดพนักงานเบิกเงิน</b>\n${lines}`,
      buttons: [[{ text: "👷 บันทึกเบิกเพิ่ม", data: "c:draw" }, { text: "💼 เช็กกระเป๋าเงิน", data: "c:exp" }]],
    };
  }

  // 6. Boil pot history / cost queries
  if (/(?:หม้อต้ม|หม้อล่าสุด|ต้นทุนน้ำ|ต้มกี่หม้อ|ต้นทุนหม้อ)/.test(t)) {
    await ensureBatchAndWithdrawalTables(sql);
    const batches = await sql<{
      batch_code: string;
      flavor: FlavorKey;
      total_cost: number;
      bottles_yield: number;
      cost_per_bottle: number;
      boil_minutes: number;
    }>`
      select batch_code, flavor, total_cost::float8 as total_cost, bottles_yield::int as bottles_yield,
             cost_per_bottle::float8 as cost_per_bottle, boil_minutes::int as boil_minutes
      from boil_batches order by created_at desc limit 4`;

    if (!batches.length) {
      return {
        handled: true,
        html: `🫖 <b>ยังไม่มีบันทึกหม้อต้มในระบบครับ</b>\nกดเปิดเครื่องคำนวณต้นทุนหม้อต้มได้เลย 👇`,
        buttons: [[{ text: "🫖 เปิดเครื่องคำนวณหม้อต้ม", data: "c:boil" }]],
      };
    }
    const latest = batches[0];
    const meta = FLAVOR_META[latest.flavor] ?? FLAVOR_META.red;
    const breakEven = Math.ceil(latest.total_cost / Math.max(1, meta.price));
    const list = batches
      .map((b) => {
        const m = FLAVOR_META[b.flavor] ?? FLAVOR_META.red;
        return `• ${m.emoji} <b>${esc(b.batch_code)}</b> (${b.bottles_yield}ขวด / ${b.boil_minutes}น.) · ทุน ${baht(b.total_cost)} (฿${b.cost_per_bottle}/ขวด)`;
      })
      .join("\n");
    return {
      handled: true,
      html:
        `🫖 <b>สรุปหม้อต้มล่าสุด (${batches.length} หม้อ)</b>\n${list}\n\n` +
        `🎯 หม้อล่าสุด ${esc(latest.batch_code)}: ขายแค่ <b>${breakEven} ขวด</b> คืนทุน · ที่เหลือกำไรล้วน +฿${Math.round(meta.price - latest.cost_per_bottle)}/ขวด`,
      buttons: [[{ text: "🫖 คำนวณ / ต้มหม้อใหม่", data: "c:boil" }]],
    };
  }

  // 7. Vault / Profit safe
  if (/(?:เซฟกำไร|กำไรสะสม|โอนเก็บ|รอตัดโอน)/.test(t)) {
    const v = await vaultSnapshot(sql);
    return {
      handled: true,
      cardKind: "vault",
      html:
        `🔐 <b>เซฟเก็บกำไร (Profit Vault)</b>\n` +
        `💰 กำไรสุทธิสะสม: <b>${baht(v.netProfit)}</b>\n` +
        `🏦 โอนเข้าเซฟแล้ว: <b>${baht(v.sweptTotal)}</b>\n` +
        `✨ รอตัดโอนได้ตอนนี้: <b>${baht(v.unsweptAvailable)}</b>`,
    };
  }

  // 8. Pending orders
  if (/(?:ออเดอร์ค้าง|มีออเดอร์|ค้างส่ง|ออร์เดอร์)/.test(t)) {
    const rows = await sql<{ order_code: string; total: number; area: string | null; status: string }>`
      select order_code, total::float8 as total, area, status
      from orders where status in ('received', 'delivering') order by created_at asc limit 8`;
    if (!rows.length) {
      return { handled: true, html: `✅ <b>ไม่มีออเดอร์ค้างส่งในตอนนี้ครับ</b>` };
    }
    const lines = rows.map((o) => `• <code>${o.order_code}</code> ${baht(o.total)} ${o.status === "delivering" ? "🚚 กำลังส่ง" : "🆕 ใหม่"} ${esc(o.area ?? "")}`).join("\n");
    return {
      handled: true,
      html: `🛵 <b>ออเดอร์ค้างส่ง (${rows.length} บิล)</b>\n${lines}`,
      buttons: rows.slice(0, 3).map((o) => [
        { text: `🚚 ส่ง ${o.order_code}`, data: `o:go:${o.order_code}` },
        { text: `✅ เสร็จ ${o.order_code}`, data: `o:done:${o.order_code}` },
      ]),
    };
  }

  // 9. Best-sellers & Store Manager Business Advice
  if (/(?:ขายดี|ขายอะไรดี|แนะนำ|วิเคราะห์|ภาพรวมร้าน|เป็นไงบ้าง|บริหาร|ร้านเป็นไง)/.test(t)) {
    const [snap, pockets, stock] = await Promise.all([ledgerSnapshot(sql), getPocketBalances(sql), listStock(sql)]);
    const topTxt = snap.top.length
      ? snap.top.map((x, idx) => `${idx + 1}. <b>${esc(x.name)}</b> (${x.qty} ชิ้น · ${baht(x.amount)})`).join("\n")
      : "ยังไม่มีบิลขายวันนี้ครับ";
    const low = stock.filter((s) => s.tracked && s.qty <= s.low);
    const tips: string[] = [];
    if (low.length > 0) tips.push(`⚠️ ควรรีบเติมสต๊อก: ${low.slice(0, 3).map((l) => `${esc(l.name)}(${l.qty})`).join(", ")}`);
    if (pockets.counterCash.available < 300) tips.push(`💵 เงินสดหน้าเคาน์เตอร์เหลือน้อย (${baht(pockets.counterCash.available)}) แนะนำพิมพ์ <code>เติมเก๊ะ 500</code>`);
    if (pockets.advance.pendingReimburse > 0) tips.push(`💳 มีสำรองจ่ายรอคืน <b>${baht(pockets.advance.pendingReimburse)}</b> พิมพ์ <code>คืนสำรอง</code> เพื่อเคลียร์ยอด`);
    if (!tips.length) tips.push("✅ สต๊อกและกระแสเงินสดหน้าร้านสมดุลดีเยี่ยมครับ!");

    return {
      handled: true,
      html:
        `🧠 <b>คำแนะนำผู้จัดการร้าน JAGUAR SPK</b>\n\n` +
        `🏆 <b>สินค้าขายดีวันนี้:</b>\n${topTxt}\n\n` +
        `💡 <b>สิ่งที่ควรโฟกัสตอนนี้:</b>\n${tips.map((x) => `• ${x}`).join("\n")}`,
      buttons: [
        [
          { text: "📊 ดูสรุปยอด", data: "c:today" },
          { text: "💼 ดู 3 กระเป๋าเงิน", data: "c:exp" },
        ],
      ],
    };
  }

  // 10. Optional external LLM AI (Grok / Gemini / OpenAI / Groq) if configured
  const looksLikeQuestion = /[?？]|(?:ไหม|มั้ย|กี่|เท่าไหร่|เท่าไร|ยังไง|อย่างไร|ทำไม|อะไร|ช่วย|แนะนำ|สรุป|วิเคราะห์)/.test(t);
  if (allowAi && (opts?.isPrivate || opts?.isMentioned || looksLikeQuestion)) {
    const aiReply = await askShopAi(sql, t, staffName);
    if (aiReply) {
      return { handled: true, html: `🤖 ${aiReply}` };
    }
  }

  // 11. Friendly intelligent greeting / help (for private chats or @mentions, never spamming groups unnecessarily)
  if (/^(?:สวัสดี|หวัดดี|ดีครับ|ดีค่ะ|ดีจ้า|ฮัลโหล|hi|hello|ทำอะไรได้|ช่วยด้วย|วิธีใช้|ใช้ยังไง|เมนูหลัก)/i.test(t) || opts?.isPrivate || opts?.isMentioned) {
    const [snap, pockets, stock] = await Promise.all([ledgerSnapshot(sql), getPocketBalances(sql), listStock(sql)]);
    const lowCount = stock.filter((r) => r.tracked && r.qty <= r.low).length;
    return {
      handled: opts?.isPrivate || opts?.isMentioned || /^(?:สวัสดี|หวัดดี|ทำอะไรได้|วิธีใช้)/i.test(t),
      html:
        `🐆 <b>สวัสดีครับ ${esc(staffName)}!</b>\n` +
        `📊 ตอนนี้ร้านรับแล้ว <b>${baht(snap.income)}</b> · จ่าย <b>${baht(snap.expense)}</b> · สดเก๊ะ <b>${baht(pockets.counterCash.available)}</b>${lowCount ? ` · ⚠️ ใกล้หมด ${lowCount}` : ""}\n\n` +
        `พิมพ์คุยหรือสั่งงานแบบภาษาคนได้เลย เช่น:\n` +
        `• ขายของ: <code>แดง 2 โอน</code> · <code>น้ำแดง 1 คิง 1 สด</code>\n` +
        `• รายจ่าย: <code>ค่าน้ำแข็ง 100 พักทุน</code> · <code>ค่าของ 500 สด 200 พักทุน 300</code>\n` +
        `• พนักงานเบิก: <code>บอย เบิก 300</code>\n` +
        `• ถามข้อมูล: <code>วันนี้ขายได้เท่าไหร่</code> · <code>ยอดโอนวันนี้</code> · <code>เทียบเมื่อวาน</code>\n` +
        `• ส่งรูปสลิป / รูปเงินสด: บอทอ่านยอด + นับแบงก์ให้อัตโนมัติ!`,
      buttons: [
        [
          { text: "⚡ ขายด่วน", data: "c:pos" },
          { text: "💰 สรุปยอดวันนี้", data: "c:today" },
        ],
        [
          { text: "🧾 รายจ่าย/กระเป๋าเงิน", data: "c:exp" },
          { text: "📦 สต๊อก", data: "c:stock" },
        ],
      ],
    };
  }

  return { handled: false, html: "" };
}

/** Delete the most recent expense within 30 minutes (returns pocket info). */
export async function undoRecentExpense(sql: Sql): Promise<{ ok: boolean; text: string }> {
  await ensureBatchAndWithdrawalTables(sql);
  const rows = await sql<{ id: number; amount: number; category: string; note: string | null }>`
    select id::int as id, amount::float8 as amount, category, note
    from ledger_entries
    where kind = 'expense' and created_at > now() - interval '30 minutes'
    order by id desc
    limit 1`;
  if (!rows[0]) {
    return { ok: false, text: "ไม่พบรายการรายจ่ายในช่วง 30 นาทีล่าสุดให้ยกเลิกครับ" };
  }
  const e = rows[0];
  await sql`delete from staff_withdrawals where ledger_id = ${e.id}`;
  await sql`delete from ledger_entries where id = ${e.id}`;
  const b = await getPocketBalances(sql);
  return {
    ok: true,
    text:
      `↩️ <b>ยกเลิกรายจ่าย ${baht(e.amount)} (${esc(e.category)})</b>${e.note ? ` · ${esc(e.note)}` : ""} และคืนยอดกระเป๋าเงินแล้ว\n` +
      `💵 สดเก๊ะ: <b>${baht(b.counterCash.available)}</b> · 🏦 พักทุน: <b>${baht(b.workingCapital.available)}</b>`,
  };
}

/** Non-mutating live preview for `/bot-settings` Bot Brain Tester. */
export async function simulateBotBrain(sql: Sql, rawText: string, staffName = "Owner") {
  const t = rawText.trim();
  const stock = await listStock(sql);

  const pocketCmd = parseNaturalPocketCommand(t);
  if (pocketCmd) {
    if (pocketCmd.kind === "status") {
      const b = await getPocketBalances(sql);
      return {
        intent: "เช็กกระเป๋าเงิน 3 ส่วน",
        html:
          `💼 <b>กระเป๋าเงิน 3 ส่วนตอนนี้</b>\n` +
          `• 💵 สดหน้าเคาน์เตอร์: <b>${baht(b.counterCash.available)}</b>\n` +
          `• 🏦 เงินพักทุน: <b>${baht(b.workingCapital.available)}</b>\n` +
          `• 💳 สำรองจ่ายรอคืน: <b>${baht(b.advance.pendingReimburse)}</b>`,
      };
    }
    return {
      intent: pocketCmd.kind === "topup" ? "เติมเงินเข้ากระเป๋า" : "เคลียร์คืนสำรองจ่าย",
      html:
        pocketCmd.kind === "topup"
          ? `✅ จะเติมเงิน <b>+${baht(pocketCmd.amount)}</b> เข้ากระเป๋า <b>${pocketCmd.pocket === "counter_cash" ? "สดหน้าเคาน์เตอร์" : "เงินพักทุน"}</b> ทันที`
          : `✅ จะเคลียร์คืนยอดสำรองจ่ายทั้งหมดจาก <b>${pocketCmd.payFrom === "counter_cash" ? "สดหน้าเคาน์เตอร์" : "เงินพักทุน"}</b>`,
    };
  }

  const stockAct = parseNaturalStockAction(t, stock);
  if (stockAct) {
    return {
      intent: stockAct.mode === "set" ? "นับสต๊อกสินค้า" : "รับของเข้าสต๊อก",
      html: `📦 จะ${stockAct.mode === "set" ? "ตั้งสต๊อก" : "เติมเข้า"} <b>${esc(stockAct.row.name)}</b> ${stockAct.mode === "set" ? "เป็น" : "+"}${stockAct.qty} (จากเดิม ${stockAct.row.qty})`,
    };
  }

  const boil = parseNaturalBoilText(t);
  if (boil) {
    const cost = boil.palmSugarQty * 25 + boil.dingfongQty * 85 + boil.syrupQty * 60 + boil.iceSackQty * 50;
    return {
      intent: "บันทึกหม้อต้ม & คำนวณต้นทุน",
      html: `🫖 สูตร <b>${FLAVOR_META[boil.flavor].label}</b> · ได้ <b>${boil.bottlesYield} ขวด</b> · ต้ม ${boil.boilMinutes} นาที · ต้นทุนประมาณ <b>${baht(cost)}</b>`,
    };
  }

  const draw = parseNaturalWithdrawal(t);
  if (draw) {
    return {
      intent: "พนักงานเบิกเงิน",
      html: draw.employeeName
        ? `👷 จะบันทึก <b>${esc(draw.employeeName)}</b> เบิก <b>-${baht(draw.amount)}</b>${draw.pocket ? ` (${draw.pocket})` : ""}`
        : `👷 ตรวจพบยอดเบิก <b>${baht(draw.amount)}</b> — บอทจะขึ้นปุ่มชื่อพนักงานให้กดเลือกแทนการจำชื่อผิด!`,
    };
  }

  const { parseSmartSaleInput } = await import("@/lib/chat-pos.server");
  const pos = parseSmartSaleInput(t, stock);
  if (pos) {
    const items = pos.filter((x) => x.kind === "item").map((x) => `${x.item.name}×${x.item.qty} (${baht(x.item.price * x.item.qty)})`);
    const groups = pos.filter((x) => x.kind === "group").map((x) => `เลือกสูตรกลุ่ม ${x.group}×${x.qty}`);
    const m = pos.find((x) => x.kind === "method");
    return {
      intent: m ? "Smart POS (ปิดบิลอัตโนมัติใน 1 ข้อความ)" : "Smart POS (เปิดบิล / เลือกสูตร)",
      html: `⚡ จับคู่สินค้าสำเร็จ: <b>${esc([...items, ...groups].join(", "))}</b>${m ? ` · ชำระ: <b>${m.method === "cash" ? "💵 เงินสด" : "📲 โอน/QR"}</b>` : ""}`,
    };
  }

  const exp = parseNaturalExpense(t);
  if (exp) {
    const cat = BOT_CATS.find((c) => c.key === exp.catKey)?.label ?? "เลือกหมวด";
    return {
      intent: exp.autoCommit ? "บันทึกรายจ่ายด่วน (Auto-Commit)" : "สร้างร่างรายจ่ายรอเลือกหมวด",
      html: `🧾 ยอดจ่าย <b>${baht(exp.amount)}</b> · หมวด: <b>${esc(cat)}</b>${exp.pocket ? ` · กระเป๋า: ${exp.pocket}${exp.pocketAmount ? ` (${baht(exp.pocketAmount)})` : ""}${exp.pocket2 ? ` + ${exp.pocket2}` : ""}` : ""}${exp.note ? `\n📝 ${esc(exp.note)}` : ""}`,
    };
  }

  const qa = await answerShopConversation(sql, t, staffName, { isPrivate: true, allowAi: true });
  return { intent: "ถาม-ตอบ & วิเคราะห์ร้าน", html: qa.html };
}
