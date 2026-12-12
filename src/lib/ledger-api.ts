import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { parsePositiveIntId } from "./ops-validators.ts";
import { pocketMeta, type ExpensePocket, type PocketBalances } from "@/lib/batch-constants";

export type Range = "today" | "7d" | "30d";
export const EXPENSE_CATS = ["ค่าน้ำแข็ง", "มิกเซอร์/ไซรัป", "พนักงานเบิก", "ค่าของ/สต๊อก", "ค่าส่ง", "ค่าแรง", "ค่าเช่า", "ค่าน้ำ-ไฟ", "การตลาด", "อื่นๆ"] as const;

export type FeedItem = {
  key: string;
  id: number | null; // ledger id (editable/deletable) — null for orders
  orderCode?: string; // order_code when src === "order" (editable via staffUpdateOrder)
  kind: "income" | "expense";
  src: "order" | "manual" | "slip" | "telegram";
  amount: number;
  label: string;
  sub: string;
  category?: string;
  method?: string;
  pocket?: ExpensePocket;
  pocketAmount?: number | null;
  pocket2?: ExpensePocket | null;
  pocket2Amount?: number;
  advanceCleared?: boolean;
  advancedBy?: string | null;
  note?: string | null;
  area?: string | null;
  at: string;
  counted: boolean;
};

export type LedgerSummary = {
  range: Range;
  income: number;
  expense: number;
  net: number;
  orderCount: number;
  incomeByMethod: { cash: number; qr: number; other: number };
  expenseByCat: { cat: string; amount: number }[];
  days: { date: string; income: number; expense: number }[];
  feed: FeedItem[];
  slipsToday: number;
  pockets: PocketBalances;
  /** Changes whenever anything changes — the client polls and re-renders on difference. */
  version: string;
};

const rangeDays = (r: Range) => (r === "today" ? 1 : r === "7d" ? 7 : 30);

const bkkIsoDateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function bangkokWindowStartIso(days: number): string {
  const bkkToday = bkkIsoDateFmt.format(new Date());
  const todayStartMs = Date.parse(`${bkkToday}T00:00:00+07:00`);
  return new Date(todayStartMs - (days - 1) * 86_400_000).toISOString();
}

export const staffLedgerSummary = createServerFn({ method: "POST" })
  .validator((i: { token: string; range: Range }) => ({
    token: String(i?.token ?? ""),
    range: (["today", "7d", "30d"].includes(i?.range) ? i.range : "today") as Range,
  }))
  .handler(async ({ data }): Promise<LedgerSummary> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const { ensureBatchAndWithdrawalTables, getPocketBalances } = await import("@/lib/batch.server");
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);
    const start = bangkokWindowStartIso(rangeDays(data.range));

    const [pockets, [ord], [li], [ex], cats, series, orders, entries, [sl]] = await Promise.all([
      getPocketBalances(sql),
      sql<{ n: number; total: number; cash: number; qr: number }>`
        select count(*)::int as n, coalesce(sum(total),0)::float8 as total,
          coalesce(sum(total) filter (where area ilike '%เงินสด%'),0)::float8 as cash,
          coalesce(sum(total) filter (where area ilike '%QR%'),0)::float8 as qr
        from orders where status <> 'cancelled' and created_at >= ${start}::timestamptz`,
      sql<{ total: number; cash: number; qr: number }>`
        select coalesce(sum(amount),0)::float8 as total,
          coalesce(sum(amount) filter (where method='cash'),0)::float8 as cash,
          coalesce(sum(amount) filter (where method<>'cash'),0)::float8 as qr
        from ledger_entries where kind='income' and counts and created_at >= ${start}::timestamptz`,
      sql<{ total: number }>`
        select coalesce(sum(amount),0)::float8 as total from ledger_entries where kind='expense' and created_at >= ${start}::timestamptz`,
      sql<{ cat: string; amount: number }>`
        select category as cat, sum(amount)::float8 as amount from ledger_entries
        where kind='expense' and created_at >= ${start}::timestamptz group by category order by 2 desc`,
      sql<{ d: string; income: number; expense: number }>`
        with d as (select generate_series((now() at time zone 'Asia/Bangkok')::date - 6, (now() at time zone 'Asia/Bangkok')::date, interval '1 day')::date as d)
        select d.d::text as d,
          (coalesce((select sum(total) from orders o where o.status <> 'cancelled' and (o.created_at at time zone 'Asia/Bangkok')::date = d.d),0)
           + coalesce((select sum(amount) from ledger_entries l where l.kind='income' and l.counts and (l.created_at at time zone 'Asia/Bangkok')::date = d.d),0))::float8 as income,
          coalesce((select sum(amount) from ledger_entries l where l.kind='expense' and (l.created_at at time zone 'Asia/Bangkok')::date = d.d),0)::float8 as expense
        from d order by d.d`,
      sql<{
        id: number;
        order_code: string;
        items_json: string;
        total: number;
        area: string | null;
        note: string | null;
        staff_label: string | null;
        status: string;
        at: string;
      }>`
        select id, order_code, items_json, total::float8 as total, area, note, staff_label, status, created_at::text as at
        from orders where status <> 'cancelled' and created_at >= ${start}::timestamptz order by created_at desc limit 40`,
      sql<{
        id: number; kind: "income" | "expense"; amount: number; category: string; method: string; note: string | null;
        source: "manual" | "slip" | "telegram"; slip_bank: string | null; order_code: string | null; counts: boolean; at: string;
        pocket: string | null; pocket_amount: number | null; pocket2: string | null; pocket2_amount: number | null; advance_cleared: boolean | null; advanced_by: string | null;
      }>`select id::int as id, kind, amount::float8 as amount, category, method, note, source, slip_bank, order_code, counts, created_at::text as at,
          pocket, pocket_amount::float8 as pocket_amount, pocket2, coalesce(pocket2_amount,0)::float8 as pocket2_amount, advance_cleared, advanced_by
         from ledger_entries where created_at >= ${start}::timestamptz order by created_at desc limit 40`,
      sql<{ n: number }>`
        select count(*)::int as n from ledger_entries where source='slip'
        and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date`,
    ]);

    const feed: FeedItem[] = [
      ...orders.map<FeedItem>((o) => {
        const parsed = (() => {
          try {
            const v = JSON.parse(String(o.items_json || "[]")) as unknown;
            return Array.isArray(v) ? (v as { name?: string; qty?: number }[]) : [];
          } catch {
            return [];
          }
        })();
        const itemLine = parsed
          .slice(0, 3)
          .map((i) => `${i.name ?? ""}${i.qty && i.qty > 1 ? ` ×${i.qty}` : ""}`)
          .filter(Boolean)
          .join(", ");
        const extra = parsed.length > 3 ? ` +${parsed.length - 3}` : "";
        const subParts = [
          o.area ?? "เดลิเวอรี่",
          itemLine ? `${itemLine}${extra}` : null,
          o.note ?? null,
          o.staff_label ? `โดย ${o.staff_label}` : null,
        ].filter(Boolean);
        return {
          key: `o${o.id}`,
          id: null,
          orderCode: o.order_code,
          kind: "income",
          src: "order",
          amount: o.total,
          label: `บิล ${o.order_code}`,
          sub: subParts.join(" · "),
          area: o.area,
          note: o.note,
          at: o.at,
          counted: true,
        };
      }),
      ...entries.map<FeedItem>((e) => {
        const pocketTag =
          e.kind === "expense"
            ? (() => {
                const p1 = pocketMeta(e.pocket);
                if (e.pocket2 && (e.pocket2_amount ?? 0) > 0) {
                  const p2 = pocketMeta(e.pocket2);
                  return `${p1.icon}${p1.short} ฿${Math.round(e.pocket_amount ?? 0)} + ${p2.icon}${p2.short} ฿${Math.round(e.pocket2_amount ?? 0)}`;
                }
                const advBy = e.pocket === "advance" && e.advanced_by ? ` โดย ${e.advanced_by}` : "";
                const advNote = e.pocket === "advance" ? (e.advance_cleared ? " (คืนแล้ว)" : " (รอคืน)") : "";
                return `${p1.icon}${p1.short}${advBy}${advNote}`;
              })()
            : null;
        return {
          key: `l${e.id}`,
          id: e.id,
          kind: e.kind,
          src: e.source,
          amount: e.amount,
          label: e.kind === "expense" ? e.category : e.source === "slip" ? `สลิป${e.slip_bank ? ` ${e.slip_bank}` : ""}` : e.category,
          sub: [e.note, pocketTag, e.order_code ? `ยืนยัน ${e.order_code}` : null].filter(Boolean).join(" · ") || (e.method === "cash" ? "เงินสด" : "โอน"),
          category: e.category,
          method: e.method,
          pocket: (e.pocket as ExpensePocket) ?? undefined,
          pocketAmount: e.pocket_amount,
          pocket2: (e.pocket2 as ExpensePocket | null) ?? null,
          pocket2Amount: e.pocket2_amount ?? 0,
          advanceCleared: Boolean(e.advance_cleared),
          advancedBy: e.advanced_by ?? null,
          note: e.note,
          at: e.at,
          counted: e.counts,
        };
      }),
    ].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 50);

    const income = ord.total + li.total;
    return {
      range: data.range,
      income,
      expense: ex.total,
      net: income - ex.total,
      orderCount: ord.n,
      incomeByMethod: { cash: ord.cash + li.cash, qr: ord.qr + li.qr, other: Math.max(0, income - ord.cash - li.cash - ord.qr - li.qr) },
      expenseByCat: cats.map((c) => ({ cat: c.cat, amount: c.amount })),
      days: series.map((s) => ({ date: s.d, income: s.income, expense: s.expense })),
      feed,
      slipsToday: sl.n,
      pockets,
      version: `${feed[0]?.key ?? "-"}|${feed[0]?.at ?? ""}|${income}|${ex.total}|${pockets.counterCash.available}|${pockets.workingCapital.available}|${pockets.advance.pendingReimburse}|${feed.length}`,
    };
  });

export type OrderMatch = { code: string; total: number; area: string | null; at: string };

export type SlipProductMatch = {
  code: string;
  label: string;
  shortLabel: string;
  items: { id: string; name: string; qty: number; price: number }[];
  total: number;
  image?: string;
};

export type SlipOrderMatch = {
  code: string;
  total: number;
  area: string | null;
  at: string;
  summary: string;
};

export type SlipMatchesResult = {
  orders: SlipOrderMatch[];
  products: SlipProductMatch[];
};

/** Orders that could be paid by a slip of this amount (last 48h, not yet confirmed by a slip). */
export const staffMatchOrders = createServerFn({ method: "POST" })
  .validator((i: { token: string; amount: number }) => ({ token: String(i?.token ?? ""), amount: Number(i?.amount) }))
  .handler(async ({ data }): Promise<OrderMatch[]> => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    if (!Number.isFinite(data.amount) || data.amount <= 0 || data.amount !== Math.round(data.amount)) return [];
    const sql = await getSql();
    const rows = await sql<{ code: string; total: number; area: string | null; at: string }>`
      select order_code as code, total::float8 as total, area, created_at::text as at from orders o
      where status <> 'cancelled' and total = ${Math.round(data.amount)}
        and created_at > now() - interval '48 hours'
        and not exists (select 1 from ledger_entries l where l.order_code = o.order_code)
      order by created_at desc limit 5`;
    return rows;
  });

/** Smart suggestions: BOTH unpaid orders AND catalog product combos matching slip amount. */
export const staffSuggestSlipMatches = createServerFn({ method: "POST" })
  .validator((i: { token: string; amount: number }) => ({ token: String(i?.token ?? ""), amount: Number(i?.amount) }))
  .handler(async ({ data }): Promise<SlipMatchesResult> => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    if (!Number.isFinite(data.amount) || data.amount <= 0) return { orders: [], products: [] };
    const { suggestSlipMatches } = await import("@/lib/chat-pos.server");
    const sql = await getSql();
    return suggestSlipMatches(sql, data.amount);
  });

/** Confirm slip + matched product or order → records order, deducts stock, prevents double counting, and emits Completed Sale Card. */
export const staffConfirmSlipMatch = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      amount: number;
      orderCode?: string;
      productCode?: string;
      staffLabel?: string;
      slip?: { ref: string | null; bank: string | null; at: string | null };
    }) => ({
      token: String(i?.token ?? ""),
      amount: Math.round(Number(i?.amount) * 100) / 100,
      orderCode: i?.orderCode ? String(i.orderCode).trim().toUpperCase().slice(0, 16) : undefined,
      productCode: i?.productCode ? String(i.productCode).trim().slice(0, 64) : undefined,
      staff: String(i?.staffLabel ?? "").trim().slice(0, 40) || "เจ้าของร้าน",
      slipRef: i?.slip?.ref ? String(i.slip.ref).trim().toUpperCase().slice(0, 40) : null,
      slipBank: i?.slip?.bank ? String(i.slip.bank).slice(0, 30) : null,
      slipAt: i?.slip?.at && !Number.isNaN(Date.parse(i.slip.at)) ? i.slip.at : null,
    }),
  )
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    if (!(data.amount > 0)) throw new Error("จำนวนเงินไม่ถูกต้อง");
    const { parseSlipProductCode, commitSlipSale, buildSaleReceiptData } = await import("@/lib/chat-pos.server");
    const sql = await getSql();

    const items = data.productCode ? (await parseSlipProductCode(sql, data.productCode)) ?? [] : [];
    if (!data.orderCode && items.length === 0) {
      throw new Error("กรุณาเลือกออเดอร์หรือรายการสินค้าที่ตรงกับสลิป");
    }

    const res = await commitSlipSale(sql, {
      amount: data.amount,
      items,
      orderCode: data.orderCode,
      staffName: data.staff,
      platform: "web",
      slipRef: data.slipRef,
      slipBank: data.slipBank,
      slipAt: data.slipAt,
    });
    if (res.duplicate) {
      throw new Error(`สลิปนี้ถูกบันทึกแล้ว (อ้างอิง ${data.slipRef}) — กันบันทึกซ้ำ`);
    }

    const receipt = await buildSaleReceiptData(sql, {
      orderCode: res.orderCode,
      total: res.total,
      method: "transfer",
      items: res.items,
      staffName: data.staff,
    });

    const { invalidatePublicCaches, runInBackground } = await import("@/lib/bg-task.server");
    invalidatePublicCaches();
    if (process.env.TELEGRAM_BOT_TOKEN?.trim() || process.env.FB_PAGE_ACCESS_TOKEN?.trim()) {
      runInBackground("slip-sale-notify", async () => {
        const { notifyLowStock, notifyStaffCard, refreshLiveBoards, esc } = await import("@/lib/telegram.server");
        const cards = await import("@/lib/bot-cards.server");
        const cap =
          `✅ <b>ออเดอร์ ${esc(receipt.orderCode)} · เสร็จสิ้น</b>\n` +
          `💰 รายรับ <b>+฿${Math.round(receipt.incomeAmount).toLocaleString("en-US")}</b>\n` +
          `🛍 สินค้า: ${esc(receipt.productSummary)}\n` +
          `👤 ทำรายการโดย: ${esc(receipt.staffName)} · วันที่ ${esc(receipt.dateText)}\n` +
          `📦 คงเหลือ: ${esc(receipt.remainingText)} · ขายแล้ววันนี้: ${esc(receipt.soldTodayText)}`;

        await Promise.all([
          notifyStaffCard(
            () => cards.saleReceiptCard(receipt),
            cap,
            undefined,
            () => cards.saleReceiptGif(receipt),
          ),
          res.lowStock.length > 0 ? notifyLowStock(res.lowStock) : Promise.resolve(),
        ]);
        await refreshLiveBoards();
      });
    }

    return { orderCode: res.orderCode, receipt };
  });

export type EntryInput = {
  token: string;
  kind: "income" | "expense";
  amount: number;
  category?: string;
  method?: "cash" | "qr" | "transfer";
  note?: string;
  staffLabel?: string;
  slip?: { ref: string | null; bank: string | null; at: string | null };
  orderCode?: string;
  pocket?: ExpensePocket;
  pocketAmount?: number | null;
  pocket2?: ExpensePocket | null;
  pocket2Amount?: number | null;
  advancedBy?: string | null;
};

export const staffAddEntry = createServerFn({ method: "POST" })
  .validator((i: EntryInput) => {
    if (i?.kind !== "income" && i?.kind !== "expense") throw new Error("ประเภทไม่ถูกต้อง");
    const amount = Math.round(Number(i.amount) * 100) / 100;
    if (!(amount > 0 && amount <= 10_000_000)) throw new Error("จำนวนเงินไม่ถูกต้อง");
    const method = i.method === "qr" || i.method === "transfer" ? i.method : "cash";
    const slipRef = i.slip?.ref ? String(i.slip.ref).trim().toUpperCase().slice(0, 40) : null;
    const p1 = i.pocket === "working_capital" || i.pocket === "advance" ? i.pocket : "counter_cash";
    const p2 = i.pocket2 === "counter_cash" || i.pocket2 === "working_capital" || i.pocket2 === "advance" ? i.pocket2 : null;
    return {
      token: String(i.token ?? ""),
      kind: i.kind,
      amount,
      category: String(i.category ?? "").trim().slice(0, 30) || (i.kind === "expense" ? "อื่นๆ" : "รายรับอื่น"),
      method,
      note: String(i.note ?? "").trim().slice(0, 120) || null,
      staff: String(i.staffLabel ?? "").trim().slice(0, 40) || null,
      slipRef,
      slipBank: i.slip?.bank ? String(i.slip.bank).slice(0, 30) : null,
      slipAt: i.slip?.at && !Number.isNaN(Date.parse(i.slip.at)) ? i.slip.at : null,
      orderCode: i.orderCode ? String(i.orderCode).trim().toUpperCase().slice(0, 16) : null,
      pocket: p1 as ExpensePocket,
      pocketAmount: i.pocketAmount != null ? Number(i.pocketAmount) : undefined,
      pocket2: p2 as ExpensePocket | null,
      advancedBy: i.advancedBy ? String(i.advancedBy).trim().slice(0, 40) || null : null,
    };
  })
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const { ensureBatchAndWithdrawalTables, resolveExpensePockets } = await import("@/lib/batch.server");
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);
    const isSlip = !!(data.slipRef || data.slipBank || data.slipAt);
    // A slip that confirms an existing order must not add income a second time.
    const counts = !(data.orderCode && data.kind === "income");

    const pocketRes =
      data.kind === "expense"
        ? await resolveExpensePockets(sql, data.amount, {
            pocket: data.pocket,
            pocketAmount: data.pocketAmount,
            pocket2: data.pocket2,
            autoSplit: false,
          })
        : { pocket: "counter_cash" as ExpensePocket, pocketAmount: null, pocket2: null, pocket2Amount: 0 };

    try {
      const r = await sql<{ id: number }>`
        insert into ledger_entries (kind, amount, category, method, note, source, slip_ref, slip_bank, slip_at, order_code, counts, staff_label, pocket, pocket_amount, pocket2, pocket2_amount, advanced_by)
        values (${data.kind}, ${data.amount}, ${data.category}, ${isSlip ? "transfer" : data.method}, ${data.note},
                ${isSlip ? "slip" : "manual"}, ${data.slipRef}, ${data.slipBank}, ${data.slipAt}, ${data.orderCode}, ${counts}, ${data.staff},
                ${pocketRes.pocket}, ${pocketRes.pocketAmount}, ${pocketRes.pocket2}, ${pocketRes.pocket2Amount}, ${data.advancedBy})
        returning id::int as id`;
      if (process.env.TELEGRAM_BOT_TOKEN?.trim()) {
        const { runInBackground } = await import("@/lib/bg-task.server");
        runInBackground("ledger-add-live-board", async () => {
          const { refreshLiveBoards } = await import("@/lib/telegram.server");
          await refreshLiveBoards();
        });
      }
      return { id: r[0].id };
    } catch (e) {
      if (data.slipRef && /ledger_slip_ref_uidx|unique|duplicate/i.test(String(e instanceof Error ? e.message : e))) {
        throw new Error(`สลิปนี้ถูกบันทึกแล้ว (อ้างอิง ${data.slipRef}) — กันบันทึกซ้ำ`);
      }
      throw e;
    }
  });

export const staffUpdateEntry = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      id: number;
      amount: number;
      category?: string;
      method?: string;
      note?: string | null;
      pocket?: ExpensePocket;
      advancedBy?: string | null;
    }) => {
      const id = parsePositiveIntId(i?.id);
      const amount = Math.round(Number(i?.amount) * 100) / 100;
      if (!(amount > 0 && amount <= 10_000_000)) throw new Error("จำนวนเงินไม่ถูกต้อง");
      const method = i?.method === "qr" || i?.method === "transfer" ? i.method : "cash";
      const pocket =
        i?.pocket === "counter_cash" || i?.pocket === "working_capital" || i?.pocket === "advance"
          ? i.pocket
          : undefined;
      return {
        token: String(i?.token ?? ""),
        id,
        amount,
        category: i?.category ? String(i.category).trim().slice(0, 30) : undefined,
        method,
        note: i?.note == null ? null : String(i.note).trim().slice(0, 120) || null,
        pocket,
        advancedBy: i?.advancedBy === undefined ? undefined : i.advancedBy ? String(i.advancedBy).trim().slice(0, 40) || null : null,
      };
    },
  )
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const sql = await getSql();
    await sql`
      update ledger_entries set
        amount = ${data.amount},
        category = coalesce(${data.category ?? null}, category),
        method = ${data.method},
        note = ${data.note},
        pocket = coalesce(${data.pocket ?? null}, pocket),
        advanced_by = case when ${data.advancedBy !== undefined}::boolean then ${data.advancedBy ?? null} else advanced_by end
      where id = ${data.id}`;
    if (process.env.TELEGRAM_BOT_TOKEN?.trim()) {
      const { runInBackground } = await import("@/lib/bg-task.server");
      runInBackground("ledger-update-live-board", async () => {
        const { refreshLiveBoards } = await import("@/lib/telegram.server");
        await refreshLiveBoards();
      });
    }
    return { ok: true };
  });

export const staffDeleteEntry = createServerFn({ method: "POST" })
  .validator((i: { token: string; id: number }) => ({
    token: String(i?.token ?? ""),
    id: parsePositiveIntId(i?.id),
  }))
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const sql = await getSql();
    await sql`delete from ledger_entries where id = ${data.id}`;
    if (process.env.TELEGRAM_BOT_TOKEN?.trim()) {
      const { runInBackground } = await import("@/lib/bg-task.server");
      runInBackground("ledger-delete-live-board", async () => {
        const { refreshLiveBoards } = await import("@/lib/telegram.server");
        await refreshLiveBoards();
      });
    }
    return { ok: true };
  });
