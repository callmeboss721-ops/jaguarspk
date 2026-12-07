/**
 * Facebook Messenger Bot integration (server-only) — shares the exact same Smart Chat POS
 * & shop ledger/stock engine as Telegram!
 *
 * Config comes from EITHER env vars (`FB_PAGE_ACCESS_TOKEN`, `FB_VERIFY_TOKEN`, `FB_APP_SECRET`)
 * OR runtime `bot_config` rows editable by the Owner directly in `/bot-settings` (zero redeploy needed).
 */
import crypto from "node:crypto";
import { getSql, type Sql } from "@/lib/db";
import {
  buildSaleReceiptData,
  ensureChatPosTables,
  handleSmartPosCallback,
  handleSmartPosText,
  openQuickPosMenu,
  suggestSlipMatches,
  undoLastChatSale,
  type PosBtn,
  type SmartPosReply,
} from "@/lib/chat-pos.server";
import { addEntry, BOT_CATS, guessCat, ledgerSnapshot, todayTotals, vaultSnapshot } from "@/lib/ledger.server";
import { adjustPocketBalance, clearAdvanceReimbursements, getPocketBalances, recordBoilBatch, recordStaffWithdrawal } from "@/lib/batch.server";
import { FLAVOR_META, pocketMeta } from "@/lib/batch-constants";
import { assertStaff, loginStaff, staffPin } from "@/lib/staff.server";
import { listStock, moveStock } from "@/lib/stock.server";
import { parseAmountText } from "@/lib/telegram-flow.server";
import { notifyLowStock, refreshLiveBoards } from "@/lib/telegram.server";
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

const GRAPH_API = "https://graph.facebook.com/v20.0";
const baht = (n: number) => `฿${Math.round(n).toLocaleString("en-US")}`;

export type MessengerConfig = {
  pageAccessToken: string | null;
  verifyToken: string;
  appSecret: string | null;
};

export async function getMessengerConfig(sql?: Sql): Promise<MessengerConfig> {
  const q = sql ?? (await getSql());
  await ensureChatPosTables(q);
  const rows = await q<{ key: string; value: string }>`
    select key, value from bot_config where key in ('fb_page_token', 'fb_verify_token', 'fb_app_secret')`;
  const map = new Map(rows.map((r) => [r.key, r.value.trim()]));

  const pageAccessToken = map.get("fb_page_token") || process.env.FB_PAGE_ACCESS_TOKEN?.trim() || null;
  const verifyToken = map.get("fb_verify_token") || process.env.FB_VERIFY_TOKEN?.trim() || "jaguarspk-fb-verify";
  const appSecret = map.get("fb_app_secret") || process.env.FB_APP_SECRET?.trim() || null;

  return { pageAccessToken, verifyToken, appSecret };
}

export function verifyFbSignature(rawBody: string, signatureHeader: string | null, appSecret: string | null): boolean {
  if (!appSecret) return true; // Optional unless configured
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(?:b|strong|i|em|code|pre)>/gi, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

/** Send text + Quick Replies (up to 13 chips) on Facebook Messenger. */
export async function sendMessenger(psid: string, textHtml: string, buttons?: PosBtn[][], tokenOverride?: string): Promise<boolean> {
  const sql = await getSql();
  const cfg = await getMessengerConfig(sql);
  const token = tokenOverride || cfg.pageAccessToken;
  if (!token) return false;

  const text = stripHtml(textHtml).slice(0, 1900);
  const flatBtns = (buttons ?? []).flat().slice(0, 13);

  const message: Record<string, unknown> = { text };
  if (flatBtns.length > 0) {
    message.quick_replies = flatBtns.map((b) => ({
      content_type: "text",
      title: b.text.slice(0, 20),
      payload: b.data.slice(0, 1000),
    }));
  }

  try {
    const r = await fetch(`${GRAPH_API}/me/messages?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        recipient: { id: psid },
        messaging_type: "RESPONSE",
        message,
      }),
    });
    if (!r.ok) console.error("messenger send http", r.status, await r.text());
    return r.ok;
  } catch (e) {
    console.error("messenger send failed", e);
    return false;
  }
}

/** Upload a rendered PNG card image directly into a Messenger thread. */
export async function sendMessengerImage(psid: string, png: Buffer, tokenOverride?: string): Promise<boolean> {
  const sql = await getSql();
  const cfg = await getMessengerConfig(sql);
  const token = tokenOverride || cfg.pageAccessToken;
  if (!token) return false;
  try {
    const f = new FormData();
    f.set("recipient", JSON.stringify({ id: psid }));
    f.set("message", JSON.stringify({ attachment: { type: "image", payload: { is_reusable: false } } }));
    f.set("filedata", new Blob([new Uint8Array(png)], { type: "image/png" }), "card.png");
    const r = await fetch(`${GRAPH_API}/me/messages?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      body: f,
    });
    return r.ok;
  } catch {
    return false;
  }
}

const FB_HOME_BTNS: PosBtn[][] = [
  [
    { text: "⚡ ขายด่วน", data: "c:pos" },
    { text: "🧊 น้ำ", data: "p:grp:bottle" },
    { text: "🌿 ดอก", data: "p:grp:flower" },
    { text: "🚬 บุหรี่", data: "p:grp:smoke" },
    { text: "💰 ยอดวันนี้", data: "c:today" },
    { text: "📦 สต๊อก", data: "c:stock" },
    { text: "🔐 เซฟกำไร", data: "c:vault" },
  ],
];

async function isFbLinked(sql: Sql, psid: string): Promise<{ linked: boolean; name: string }> {
  await ensureChatPosTables(sql);
  const r = await sql<{ name: string | null }>`select name from messenger_chats where psid = ${psid} limit 1`;
  return { linked: r.length > 0, name: r[0]?.name || "พนักงาน FB" };
}

type FbWebhookPayload = {
  object?: string;
  entry?: {
    id?: string;
    messaging?: {
      sender?: { id?: string };
      message?: {
        mid?: string;
        is_echo?: boolean;
        text?: string;
        quick_reply?: { payload?: string };
        attachments?: { type?: string; payload?: { url?: string } }[];
      };
      postback?: { payload?: string; title?: string };
    }[];
  }[];
};

async function deliverFbPosReply(sql: Sql, psid: string, staffName: string, res: SmartPosReply) {
  if (res.text) {
    await sendMessenger(psid, res.text, res.buttons ?? FB_HOME_BTNS);
  }
  if (res.saleCompleted) {
    try {
      const cards = await import("@/lib/bot-cards.server");
      const receipt = await buildSaleReceiptData(sql, {
        orderCode: res.saleCompleted.orderCode,
        total: res.saleCompleted.total,
        method: res.saleCompleted.method,
        items: res.saleCompleted.items,
        staffName,
      });
      const png = await cards.saleReceiptCard(receipt);
      await sendMessengerImage(psid, png);
      await sendMessenger(
        psid,
        `✅ ออเดอร์ ${receipt.orderCode} · เสร็จสิ้น\n💰 รายรับ +${baht(receipt.incomeAmount)} · ${receipt.productSummary}\n👤 ทำรายการโดย ${receipt.staffName} · วันที่ ${receipt.dateText}\n📦 คงเหลือ ${receipt.remainingText} · ขายแล้ววันนี้ ${receipt.soldTodayText}`,
        FB_HOME_BTNS,
      );
    } catch (e) {
      console.error("fb receipt card failed", e);
    }
    if (res.saleCompleted.lowStock.length > 0) await notifyLowStock(res.saleCompleted.lowStock);
    await refreshLiveBoards();
  }
}

export async function handleMessengerWebhook(body: FbWebhookPayload) {
  if (body.object !== "page" || !Array.isArray(body.entry)) return;
  const sql = await getSql();
  await ensureChatPosTables(sql);

  for (const entry of body.entry) {
    for (const ev of entry.messaging ?? []) {
      if (ev.message?.is_echo) continue;
      const psid = ev.sender?.id;
      if (!psid) continue;

      const payload = ev.message?.quick_reply?.payload || ev.postback?.payload || null;
      const rawText = (ev.message?.text ?? "").trim();

      // 1. Login command: "/login 2468" or "รหัส 2468" or "pin 2468"
      const loginMatch = rawText.match(/^(?:\/?login|รหัส|pin)\s+(\d{4,12})(?:\s+(.+))?$/i);
      if (loginMatch) {
        if (!staffPin()) {
          await sendMessenger(psid, "ยังไม่ได้ตั้งค่า STAFF_PIN ในระบบร้าน");
          continue;
        }
        try {
          const { token } = await loginStaff(loginMatch[1]);
          assertStaff(token);
        } catch (e) {
          await sendMessenger(psid, `❌ ${e instanceof Error ? e.message : "PIN ไม่ถูกต้อง"}`);
          continue;
        }
        const nick = (loginMatch[2]?.trim() || `FB-${psid.slice(-4)}`).slice(0, 40);
        await sql`
          insert into messenger_chats (psid, name, notify)
          values (${psid}, ${nick}, true)
          on conflict (psid) do update set name = excluded.name`;
        await sendMessenger(
          psid,
          `✅ เชื่อมต่อแชท Facebook สำเร็จ (${nick})!\n\nพิมพ์ขายสั้นๆ ได้เลย เช่น:\n• น้ำ1 · ดอก1 · บุหรี่1\n• แดง2 · คิง1 · เวสแดง1\n• แดง2 คิง1 โอน\n• รายจ่าย: 350 ค่าขวด`,
          FB_HOME_BTNS,
        );
        continue;
      }

      const auth = await isFbLinked(sql, psid);
      if (!auth.linked) {
        // Ignore unlinked strangers unless they explicitly try a bot command, so normal Page customers aren't spammed!
        if (/^(?:\/start|\/help|\/login|เชื่อมบอท|พนักงาน)$/i.test(rawText)) {
          await sendMessenger(psid, "🔐 สำหรับพนักงาน JAGUAR SPK:\nพิมพ์  รหัส <PIN> ตามด้วยชื่อเล่น เช่น\nรหัส 2468 บอส");
        }
        continue;
      }

      // 2. Quick Reply / Postback payloads
      if (payload) {
        if (payload.startsWith("p:")) {
          const res = await handleSmartPosCallback(sql, "fb", psid, psid, auth.name, payload);
          if (res.handled) await deliverFbPosReply(sql, psid, auth.name, res);
          continue;
        }
        if (payload === "c:pos") {
          const res = await openQuickPosMenu(sql, "fb", psid, psid);
          await deliverFbPosReply(sql, psid, auth.name, res);
          continue;
        }
        if (payload === "c:today" || payload === "c:stock" || payload === "c:vault") {
          await sendFbCardCommand(sql, psid, payload.slice(2));
          continue;
        }
        if (payload === "c:exp") {
          const b = await getPocketBalances(sql);
          await sendMessenger(
            psid,
            `💼 กระเป๋าเงิน 3 ส่วน\n• สดหน้าเคาน์เตอร์: ${baht(b.counterCash.available)}\n• เงินพักทุน: ${baht(b.workingCapital.available)}\n• สำรองจ่ายรอคืน: ${baht(b.advance.pendingReimburse)}\n\nพิมพ์ลงรายจ่ายได้เลย เช่น ค่าน้ำแข็ง 100 พักทุน หรือ เติมเก๊ะ 500 👇`,
            FB_HOME_BTNS,
          );
          continue;
        }
        if (payload.startsWith("fd:")) {
          const [, empName, amtS] = payload.split(":");
          const amt = Number(amtS);
          if (empName && amt > 0) {
            const r = await recordStaffWithdrawal(sql, { employeeName: empName, amount: amt, staff: `fb:${auth.name}`, autoSplit: true });
            await sendMessenger(psid, `👷 พนักงานเบิก · ${empName} -${baht(amt)} (${r.pocketLabel})\n📊 รวมวันนี้ ${baht(r.todayTotal)} · เดือนนี้ ${baht(r.monthTotal)}`, FB_HOME_BTNS);
            await refreshLiveBoards();
          }
          continue;
        }
        if (payload.startsWith("s:add:")) {
          const [, , id, nStr] = payload.split(":");
          const n = Math.max(1, Math.min(1000, Number(nStr) || 10));
          const row = (await listStock(sql)).find((x) => x.id === id);
          if (row) {
            const mv = await moveStock(sql, { itemId: row.id, kind: "receive", amount: n, staff: `fb:${auth.name}`.slice(0, 40), ref: "fb" });
            await sendMessenger(psid, `✅ เติมสต๊อก ${row.name} +${n} → คงเหลือ ${mv.qty}`, FB_HOME_BTNS);
            await refreshLiveBoards();
          }
          continue;
        }
        if (payload.startsWith("fx:")) {
          const [, amtS, catKey, noteEnc] = payload.split(":");
          const amt = Number(amtS);
          const cat = BOT_CATS.find((c) => c.key === catKey) ?? BOT_CATS[BOT_CATS.length - 1];
          const note = noteEnc ? decodeURIComponent(noteEnc) : null;
          if (amt > 0) {
            const res = await addEntry(sql, { kind: "expense", amount: amt, category: cat.label, note, slipRef: null, staff: `fb:${auth.name}`.slice(0, 40) });
            const snap = await ledgerSnapshot(sql);
            await sendMessenger(
              psid,
              `✅ บันทึกรายจ่าย ${baht(amt)} · ${cat.label} (${res.pocketLabel})${note ? ` · ${note}` : ""}\n📒 วันนี้ รายรับ ${baht(snap.income)} · รายจ่าย ${baht(snap.expense)}`,
              FB_HOME_BTNS,
            );
            await refreshLiveBoards();
          }
          continue;
        }
      }

      // 2.5 Image attachment OCR (Thai Bank Slip + Thai Cash Banknotes + Receipt)
      const imgUrl = ev.message?.attachments?.find((a) => a.type === "image" && a.payload?.url)?.payload?.url;
      if (imgUrl && !rawText) {
        try {
          const r = await fetch(imgUrl);
          if (r.ok) {
            const buf = Buffer.from(await r.arrayBuffer());
            const mime = r.headers.get("content-type")?.split(";")[0] || "image/jpeg";
            const info = await ocrSlipWithVision(buf, mime, sql);
            if (info?.amount) {
              const isCash = info.sourceType === "cash";
              const isReceipt = info.sourceType === "receipt";
              const detail = isCash
                ? info.cashBreakdown
                  ? ` (${info.cashBreakdown})`
                  : ""
                : [info.bank, info.ref ? `Ref:${info.ref.slice(-8)}` : null].filter(Boolean).join(" · ");
              if (isReceipt) {
                await sendMessenger(
                  psid,
                  `🧾 อ่านใบเสร็จได้ ${baht(info.amount)}${detail ? `\n📝 ${detail}` : ""}\nพิมพ์หมวดรายจ่ายเพื่อบันทึกได้เลย เช่น "ค่าของ ${Math.round(info.amount)} พักทุน"`,
                  FB_HOME_BTNS,
                );
              } else {
                const matches = await suggestSlipMatches(sql, info.amount);
                const hint = matches.products.slice(0, 3).map((p) => `• ${p.shortLabel}`).join("\n");
                await sendMessenger(
                  psid,
                  `${isCash ? "💵 ตรวจพบภาพเงินสด" : "📲 ตรวจพบสลิปโอน"} +${baht(info.amount)}${detail ? `\n📝 ${detail}` : ""}` +
                    `${hint ? `\n\n🎯 สินค้าที่ตรงยอด:\n${hint}` : ""}\n\nพิมพ์ยืนยันสั้นๆ ได้เลย เช่น "${isCash ? "แดง 1 สด" : "แดง 1 โอน"}"`,
                  FB_HOME_BTNS,
                );
              }
              continue;
            }
          }
        } catch {
          /* fall through */
        }
        await sendMessenger(
          psid,
          "📷 ได้รับรูปแล้วครับ · พิมพ์ยอดหรือสินค้าสั้นๆ เพื่อบันทึกได้เลย เช่น \"แดง 1 โอน\" หรือ \"แดง 1 สด\"",
          FB_HOME_BTNS,
        );
        continue;
      }

      if (!rawText) continue;

      if (/^\/?(?:logout|ออกบอท)$/i.test(rawText)) {
        await sql`delete from messenger_chats where psid = ${psid}`;
        await sendMessenger(psid, "👋 ยกเลิกการเชื่อมต่อแชท Facebook นี้แล้ว");
        continue;
      }

      if (/^\/?(?:today|ยอด|สรุป)$/i.test(rawText)) {
        await sendFbCardCommand(sql, psid, "today");
        continue;
      }
      if (/^\/?(?:stock|menu|สต๊อก|เมนู)$/i.test(rawText)) {
        await sendFbCardCommand(sql, psid, "stock");
        continue;
      }
      if (/^\/?(?:vault|เซฟ|เซฟกำไร)$/i.test(rawText)) {
        await sendFbCardCommand(sql, psid, "vault");
        continue;
      }
      if (/^\/?(?:undo|ยกเลิกบิล)$/i.test(rawText)) {
        const u = await undoLastChatSale(sql, auth.name, "fb");
        await sendMessenger(psid, u.text, FB_HOME_BTNS);
        if (u.ok) await refreshLiveBoards();
        continue;
      }
      if (/^(?:ยกเลิกรายจ่าย|ลบรายจ่ายล่าสุด|ยกเลิกค่าใช้จ่าย)$/i.test(rawText)) {
        const u = await undoRecentExpense(sql);
        await sendMessenger(psid, u.text, FB_HOME_BTNS);
        if (u.ok) await refreshLiveBoards();
        continue;
      }

      // 3-pocket wallet natural commands
      const pocketCmd = parseNaturalPocketCommand(rawText);
      if (pocketCmd) {
        if (pocketCmd.kind === "topup") {
          const b = await adjustPocketBalance(sql, {
            pocket: pocketCmd.pocket,
            delta: pocketCmd.amount,
            note: `${pocketMeta(pocketCmd.pocket).label} (FB)`,
            staff: `fb:${auth.name}`,
          });
          await sendMessenger(
            psid,
            `✅ เติม${pocketMeta(pocketCmd.pocket).label} +${baht(pocketCmd.amount)} แล้ว!\n💵 สดเก๊ะ: ${baht(b.counterCash.available)} · 🏦 พักทุน: ${baht(b.workingCapital.available)}`,
            FB_HOME_BTNS,
          );
          await refreshLiveBoards();
          continue;
        }
        if (pocketCmd.kind === "clear_advance") {
          try {
            const res = await clearAdvanceReimbursements(sql, { payFromPocket: pocketCmd.payFrom, staff: `fb:${auth.name}` });
            await sendMessenger(psid, `✅ เคลียร์คืนยอดสำรองจ่าย ${baht(res.cleared)} จาก${pocketMeta(pocketCmd.payFrom).label}แล้ว!`, FB_HOME_BTNS);
            await refreshLiveBoards();
          } catch (e) {
            await sendMessenger(psid, `⚠️ ${e instanceof Error ? e.message : "เคลียร์คืนไม่สำเร็จ"}`, FB_HOME_BTNS);
          }
          continue;
        }
        const b = await getPocketBalances(sql);
        await sendMessenger(
          psid,
          `💼 กระเป๋าเงิน 3 ส่วน\n• สดหน้าเคาน์เตอร์: ${baht(b.counterCash.available)}\n• เงินพักทุน: ${baht(b.workingCapital.available)}\n• สำรองจ่ายรอคืน: ${baht(b.advance.pendingReimburse)}`,
          FB_HOME_BTNS,
        );
        continue;
      }

      // Natural stock restock / adjust
      const stockList = await listStock(sql);
      const stockAct = parseNaturalStockAction(rawText, stockList);
      if (stockAct) {
        const r = await moveStock(sql, {
          itemId: stockAct.row.id,
          kind: stockAct.mode === "set" ? "adjust" : "receive",
          amount: stockAct.qty,
          mode: stockAct.mode === "set" ? "set" : "delta",
          staff: `fb:${auth.name}`.slice(0, 40),
          ref: "fb",
        });
        await sendMessenger(psid, `✅ ${stockAct.mode === "set" ? "ตั้งสต๊อก" : `เติม +${stockAct.qty}`} ${stockAct.row.name} → คงเหลือ ${r.qty}`, FB_HOME_BTNS);
        await refreshLiveBoards();
        continue;
      }

      // Natural Boil Batch
      const boil = parseNaturalBoilText(rawText);
      if (boil?.autoSave) {
        const b = await recordBoilBatch(sql, {
          flavor: boil.flavor,
          palmSugarQty: boil.palmSugarQty,
          dingfongQty: boil.dingfongQty,
          syrupFlavor: boil.flavor,
          syrupQty: boil.syrupQty,
          syrupUnitCost: 60,
          iceSackQty: boil.iceSackQty,
          leafOtherCost: 0,
          bottlesYield: boil.bottlesYield,
          boilMinutes: boil.boilMinutes,
          addToStock: true,
          logExpense: false,
          staff: `fb:${auth.name}`,
        });
        await sendMessenger(
          psid,
          `✅ บันทึกหม้อต้ม ${b.batchCode} (${FLAVOR_META[b.flavor].label}) ได้ ${b.bottlesYield} ขวด · ทุน ${baht(b.totalCost)} (฿${b.costPerBottle}/ขวด)`,
          FB_HOME_BTNS,
        );
        await refreshLiveBoards();
        continue;
      }

      // Natural Staff Withdrawal
      const fbDraw = parseNaturalWithdrawal(rawText);
      if (fbDraw) {
        if (!fbDraw.employeeName) {
          const empBtns: PosBtn[][] = [["บอส", "แบงค์", "เอ็ม", "บอย"].map((emp) => ({ text: `👷 ${emp} ${baht(fbDraw.amount)}`, data: `fd:${emp}:${Math.round(fbDraw.amount)}` }))];
          await sendMessenger(psid, `👷 เบิกเงิน ${baht(fbDraw.amount)} · เลือกชื่อพนักงานหรือพิมพ์ "เบิก ชื่อ ${Math.round(fbDraw.amount)}" 👇`, empBtns);
          continue;
        }
        try {
          const r = await recordStaffWithdrawal(sql, {
            employeeName: fbDraw.employeeName,
            amount: fbDraw.amount,
            note: fbDraw.note,
            staff: `fb:${auth.name}`,
            pocket: fbDraw.pocket,
            autoSplit: fbDraw.pocket == null,
          });
          await sendMessenger(
            psid,
            `👷 พนักงานเบิก · ${fbDraw.employeeName} -${baht(fbDraw.amount)} (${r.pocketLabel})\n📊 รวมวันนี้ ${baht(r.todayTotal)} · เดือนนี้ ${baht(r.monthTotal)}`,
            FB_HOME_BTNS,
          );
          await refreshLiveBoards();
        } catch (e) {
          await sendMessenger(psid, `⚠️ ${e instanceof Error ? e.message : "บันทึกเบิกไม่สำเร็จ"}`, FB_HOME_BTNS);
        }
        continue;
      }

      // Smart POS shorthand ("น้ำ1", "แดง2", "คิง1 โอน", etc.)
      const posRes = await handleSmartPosText(sql, "fb", psid, psid, auth.name, rawText);
      if (posRes.handled) {
        await deliverFbPosReply(sql, psid, auth.name, posRes);
        continue;
      }

      // Natural Expense ("ค่าน้ำแข็ง 100 พักทุน", "ค่าของ 500 สด 200 พักทุน 300", "350 ค่าขวด")
      const exp = parseNaturalExpense(rawText);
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
              staff: `fb:${auth.name}`.slice(0, 40),
              pocket: exp.pocket ?? "counter_cash",
              pocketAmount: exp.pocketAmount,
              pocket2: exp.pocket2,
            });
            const [b, totals] = await Promise.all([getPocketBalances(sql), todayTotals(sql)]);
            await sendMessenger(
              psid,
              `🧾 บันทึกรายจ่ายแล้ว -${baht(exp.amount)} · ${cat.label} (${res.pocketLabel})\n💵 สดเก๊ะ ${baht(b.counterCash.available)} · 🏦 พักทุน ${baht(b.workingCapital.available)} · รวมจ่ายวันนี้ ${baht(totals.expense)}`,
              FB_HOME_BTNS,
            );
            await refreshLiveBoards();
          } catch (e) {
            await sendMessenger(psid, `⚠️ ${e instanceof Error ? e.message : "บันทึกรายจ่ายไม่สำเร็จ"}`, FB_HOME_BTNS);
          }
          continue;
        }

        const guess = guessCat(exp.note ?? "");
        const cats = [...BOT_CATS].sort((a, b) => (a.key === guess ? -1 : b.key === guess ? 1 : 0)).slice(0, 8);
        const enc = encodeURIComponent((exp.note ?? "").slice(0, 40));
        const btns: PosBtn[][] = [
          cats.map((c) => ({
            text: `${c.icon} ${c.label}`,
            data: `fx:${Math.round(exp.amount)}:${c.key}:${enc}`,
          })),
        ];
        await sendMessenger(
          psid,
          `💸 รายจ่าย ${baht(exp.amount)}${exp.note ? ` · ${exp.note}` : ""}\nกดเลือกหมวดเพื่อบันทึก 👇`,
          btns,
        );
        continue;
      }

      // Conversational Thai Shop Brain Q&A / Advice
      const qa = await answerShopConversation(sql, rawText, auth.name, { isPrivate: true, allowAi: true });
      if (qa.cardKind === "today" || qa.cardKind === "stock" || qa.cardKind === "vault") {
        await sendFbCardCommand(sql, psid, qa.cardKind);
        if (qa.html) await sendMessenger(psid, qa.html, qa.buttons ?? FB_HOME_BTNS);
        continue;
      }
      await sendMessenger(psid, qa.html || "⚡ พิมพ์ถามหรือสั่งงานเป็นภาษาคนได้เลยครับ เช่น วันนี้ขายได้เท่าไหร่, น้ำแดงเหลือกี่ขวด, ค่าน้ำแข็ง 100", qa.buttons ?? FB_HOME_BTNS);
    }
  }
}

async function sendFbCardCommand(sql: Sql, psid: string, kind: string) {
  const cards = await import("@/lib/bot-cards.server");
  if (kind === "stock") {
    const rows = await listStock(sql);
    const png = await cards.stockCard(rows, "JAGUAR SPK · เมนู & สต๊อก");
    await sendMessengerImage(psid, png);
    await sendMessenger(psid, "📦 อัปเดตสต๊อกล่าสุดแล้ว กดปุ่มด้านล่างเพื่อขายต่อได้เลย 👇", FB_HOME_BTNS);
    return;
  }
  if (kind === "vault") {
    const v = await vaultSnapshot(sql);
    const png = await cards.vaultCard(v);
    await sendMessengerImage(psid, png);
    await sendMessenger(psid, `🔐 กำไรสะสม ${baht(v.netProfit)} · เก็บเข้าเซฟแล้ว ${baht(v.sweptTotal)} · รอตัดโอน ${baht(v.unsweptAvailable)}`, FB_HOME_BTNS);
    return;
  }
  const snap = await ledgerSnapshot(sql);
  const png = await cards.summaryCard(snap, "สรุปยอดวันนี้");
  await sendMessengerImage(psid, png);
  await sendMessenger(psid, `💰 วันนี้ รายรับ ${baht(snap.income)} · รายจ่าย ${baht(snap.expense)} · คงเหลือ ${baht(snap.income - snap.expense)}`, FB_HOME_BTNS);
}
