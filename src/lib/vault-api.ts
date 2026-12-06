import { createServerFn } from "@tanstack/react-start";
import { getSql, type Sql } from "@/lib/db";

export type VaultRange = "today" | "7d" | "30d" | "all";
export type SweepChannel = "bank" | "cash_safe" | "promptpay";

export const SWEEP_DESTINATIONS = [
  "บัญชีเก็บกำไรหลัก",
  "เซฟเงินสดเจ้าของ",
  "บัญชีสำรองทุนหมุนเวียน",
  "พร้อมเพย์ส่วนตัว",
] as const;

export interface ProfitSweepItem {
  id: number;
  amount: number;
  channel: SweepChannel;
  destination: string;
  note: string | null;
  staffLabel: string | null;
  at: string;
}

export interface VaultSummaryData {
  range: VaultRange;
  // All-time cumulative profit & vault state (so owner always knows REAL total saved & unswept balance)
  allTime: {
    revenue: number;
    cogs: number;
    expenses: number;
    netProfit: number;
    sweptTotal: number;
    unsweptAvailable: number; // Net profit earned minus already swept into vault
    byDestination: { destination: string; amount: number; count: number }[];
    byChannel: { bank: number; cash_safe: number; promptpay: number };
  };
  // Selected period breakdown (today / 7d / 30d / all)
  period: {
    revenue: number;
    orderCount: number;
    cogs: number;
    grossProfit: number;
    expenses: number;
    netProfit: number;
    sweptInPeriod: number;
    unsweptInPeriod: number;
    trackedCostItems: number;
  };
  days: { date: string; netProfit: number; swept: number }[];
  sweeps: ProfitSweepItem[];
}

async function ensureSweepTable(sql: Sql) {
  await sql`
    create table if not exists profit_sweeps (
      id          bigserial primary key,
      amount      numeric(12,2) not null check (amount > 0),
      channel     text not null default 'bank' check (channel in ('bank','cash_safe','promptpay')),
      destination text not null default 'บัญชีเก็บกำไรหลัก',
      note        text,
      staff_label text,
      created_at  timestamptz not null default now()
    )`;
  await sql`create index if not exists profit_sweeps_created_idx on profit_sweeps (created_at desc)`;
}

function parseOrderItems(jsonStr: string): { id: string; qty: number; price: number }[] {
  try {
    const v = JSON.parse(String(jsonStr || "[]")) as unknown;
    if (!Array.isArray(v)) return [];
    return v.map((it: { id?: string; qty?: number; price?: number }) => ({
      id: String(it?.id ?? ""),
      qty: Math.max(0, Number(it?.qty) || 0),
      price: Math.max(0, Number(it?.price) || 0),
    }));
  } catch {
    return [];
  }
}

export const staffVaultSummary = createServerFn({ method: "POST" })
  .validator((i: { token: string; range?: VaultRange }) => ({
    token: String(i?.token ?? ""),
    range: (["today", "7d", "30d", "all"].includes(String(i?.range)) ? i.range : "30d") as VaultRange,
  }))
  .handler(async ({ data }): Promise<VaultSummaryData> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const sql = await getSql();
    await ensureSweepTable(sql);

    // Load unit costs per item_id so we can compute COGS (ต้นทุนสินค้าที่ขายไป) accurately
    const stockRows = await sql<{ item_id: string; cost: number }>`
      select item_id, cost::float8 as cost from stock_levels where cost > 0`;
    const costMap = new Map<string, number>(stockRows.map((r) => [r.item_id, Number(r.cost) || 0]));

    // Window start for period (if not 'all')
    let startIso: string | null = null;
    if (data.range !== "all") {
      const days = data.range === "today" ? 1 : data.range === "7d" ? 7 : 30;
      startIso = (
        await sql<{ s: string }>`
          select (((now() at time zone 'Asia/Bangkok')::date - (${days - 1})::int)::timestamp at time zone 'Asia/Bangkok')::text as s`
      )[0].s;
    }

    // Fetch all non-cancelled orders to compute exact All-Time + Period Revenue & COGS
    const allOrders = await sql<{ total: number; items_json: string; at: string; bkk_date: string }>`
      select total::float8 as total, items_json, created_at::text as at,
             (created_at at time zone 'Asia/Bangkok')::date::text as bkk_date
      from orders where status <> 'cancelled'`;

    let allOrderRev = 0;
    let allCogs = 0;
    let periodOrderRev = 0;
    let periodOrderCount = 0;
    let periodCogs = 0;
    const dailyOrderNet = new Map<string, number>();

    for (const o of allOrders) {
      const lines = parseOrderItems(o.items_json);
      let orderCost = 0;
      for (const l of lines) {
        const unitCost = costMap.get(l.id) ?? 0;
        orderCost += unitCost * l.qty;
      }
      allOrderRev += o.total;
      allCogs += orderCost;

      dailyOrderNet.set(o.bkk_date, (dailyOrderNet.get(o.bkk_date) ?? 0) + (o.total - orderCost));

      if (!startIso || o.at >= startIso) {
        periodOrderRev += o.total;
        periodOrderCount += 1;
        periodCogs += orderCost;
      }
    }

    // Fetch manual/slip ledger income & shop operating expenses (excluding stock purchase cat if costMap is used?
    // Keep standard operating expenses clear: all ledger expenses are shop cash outflows, EXCEPT if category is 'ค่าของ/สต๊อก' we still count ledger expense as real cash outflow, so let's be careful not to double-deduct stock if user uses both!
    // Best accounting rule:
    // - Operating Expenses = ledger_entries where kind = 'expense'
    // - COGS from stock_levels (`cost * qty`) is reported transparently, and if an item has unit cost in stock_levels, COGS deducts unit cost on sale while non-stock expenses (ค่าส่ง/ค่าแรง/ค่าเช่า/ค่าน้ำไฟ/อื่นๆ) deduct from ledger_entries!
    const [allLedger] = await sql<{ inc: number; exp_ops: number; exp_stock: number }>`
      select
        coalesce(sum(amount) filter (where kind = 'income' and counts), 0)::float8 as inc,
        coalesce(sum(amount) filter (where kind = 'expense' and category <> 'ค่าของ/สต๊อก'), 0)::float8 as exp_ops,
        coalesce(sum(amount) filter (where kind = 'expense' and category = 'ค่าของ/สต๊อก'), 0)::float8 as exp_stock
      from ledger_entries`;

    const periodLedger = startIso
      ? (
          await sql<{ inc: number; exp_ops: number; exp_stock: number }>`
            select
              coalesce(sum(amount) filter (where kind = 'income' and counts), 0)::float8 as inc,
              coalesce(sum(amount) filter (where kind = 'expense' and category <> 'ค่าของ/สต๊อก'), 0)::float8 as exp_ops,
              coalesce(sum(amount) filter (where kind = 'expense' and category = 'ค่าของ/สต๊อก'), 0)::float8 as exp_stock
            from ledger_entries where created_at >= ${startIso}::timestamptz`
        )[0]
      : allLedger;

    // Avoid double-counting stock cost: use max(COGS from sold items, manual 'ค่าของ/สต๊อก' ledger entries) or if costMap is empty use exp_stock
    const effectiveAllStockCost = costMap.size > 0 ? allCogs + allLedger.exp_stock : allLedger.exp_stock;
    const effectivePeriodStockCost = costMap.size > 0 ? periodCogs + periodLedger.exp_stock : periodLedger.exp_stock;

    const allRevenue = allOrderRev + allLedger.inc;
    const allTotalDeduct = effectiveAllStockCost + allLedger.exp_ops;
    const allNetProfit = allRevenue - allTotalDeduct;

    const periodRevenue = periodOrderRev + periodLedger.inc;
    const periodGrossProfit = periodRevenue - effectivePeriodStockCost;
    const periodNetProfit = periodGrossProfit - periodLedger.exp_ops;

    // Profit sweeps (all-time & period)
    const [sweepTotals] = await sql<{
      total: number;
      bank: number;
      cash_safe: number;
      promptpay: number;
    }>`
      select
        coalesce(sum(amount), 0)::float8 as total,
        coalesce(sum(amount) filter (where channel = 'bank'), 0)::float8 as bank,
        coalesce(sum(amount) filter (where channel = 'cash_safe'), 0)::float8 as cash_safe,
        coalesce(sum(amount) filter (where channel = 'promptpay'), 0)::float8 as promptpay
      from profit_sweeps`;

    const periodSwept = startIso
      ? (
          await sql<{ total: number }>`
            select coalesce(sum(amount), 0)::float8 as total
            from profit_sweeps where created_at >= ${startIso}::timestamptz`
        )[0].total
      : sweepTotals.total;

    const byDestination = await sql<{ destination: string; amount: number; count: number }>`
      select destination, sum(amount)::float8 as amount, count(*)::int as count
      from profit_sweeps
      group by destination
      order by amount desc`;

    const sweepsRows = startIso
      ? await sql<{
          id: number;
          amount: number;
          channel: SweepChannel;
          destination: string;
          note: string | null;
          staff_label: string | null;
          at: string;
        }>`
          select id::int as id, amount::float8 as amount, channel, destination, note, staff_label, created_at::text as at
          from profit_sweeps
          where created_at >= ${startIso}::timestamptz
          order by created_at desc limit 60`
      : await sql<{
          id: number;
          amount: number;
          channel: SweepChannel;
          destination: string;
          note: string | null;
          staff_label: string | null;
          at: string;
        }>`
          select id::int as id, amount::float8 as amount, channel, destination, note, staff_label, created_at::text as at
          from profit_sweeps
          order by created_at desc limit 60`;

    // 7-day daily Net Profit vs Swept bars
    const last7 = await sql<{ d: string; l_inc: number; l_exp: number; swept: number }>`
      with d as (
        select generate_series(
          (now() at time zone 'Asia/Bangkok')::date - 6,
          (now() at time zone 'Asia/Bangkok')::date,
          interval '1 day'
        )::date as d
      )
      select
        d.d::text as d,
        coalesce((select sum(amount) from ledger_entries l where l.kind = 'income' and l.counts and (l.created_at at time zone 'Asia/Bangkok')::date = d.d), 0)::float8 as l_inc,
        coalesce((select sum(amount) from ledger_entries l where l.kind = 'expense' and (l.created_at at time zone 'Asia/Bangkok')::date = d.d), 0)::float8 as l_exp,
        coalesce((select sum(amount) from profit_sweeps p where (p.created_at at time zone 'Asia/Bangkok')::date = d.d), 0)::float8 as swept
      from d order by d.d`;

    const days = last7.map((row) => {
      const ordNet = dailyOrderNet.get(row.d) ?? 0;
      return {
        date: row.d,
        netProfit: Math.round(ordNet + row.l_inc - row.l_exp),
        swept: Math.round(row.swept),
      };
    });

    return {
      range: data.range,
      allTime: {
        revenue: Math.round(allRevenue),
        cogs: Math.round(effectiveAllStockCost),
        expenses: Math.round(allLedger.exp_ops),
        netProfit: Math.round(allNetProfit),
        sweptTotal: Math.round(sweepTotals.total),
        unsweptAvailable: Math.round(allNetProfit - sweepTotals.total),
        byDestination: byDestination.map((d) => ({
          destination: d.destination,
          amount: Math.round(d.amount),
          count: d.count,
        })),
        byChannel: {
          bank: Math.round(sweepTotals.bank),
          cash_safe: Math.round(sweepTotals.cash_safe),
          promptpay: Math.round(sweepTotals.promptpay),
        },
      },
      period: {
        revenue: Math.round(periodRevenue),
        orderCount: periodOrderCount,
        cogs: Math.round(effectivePeriodStockCost),
        grossProfit: Math.round(periodGrossProfit),
        expenses: Math.round(periodLedger.exp_ops),
        netProfit: Math.round(periodNetProfit),
        sweptInPeriod: Math.round(periodSwept),
        unsweptInPeriod: Math.round(periodNetProfit - periodSwept),
        trackedCostItems: costMap.size,
      },
      days,
      sweeps: sweepsRows.map((s) => ({
        id: s.id,
        amount: Math.round(s.amount),
        channel: s.channel,
        destination: s.destination,
        note: s.note,
        staffLabel: s.staff_label,
        at: s.at,
      })),
    };
  });

export const staffAddProfitSweep = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      amount: number;
      channel?: SweepChannel;
      destination?: string;
      note?: string;
      staffLabel?: string;
    }) => {
      const amount = Math.round(Number(i?.amount) * 100) / 100;
      if (!(amount > 0 && amount <= 50_000_000)) throw new Error("จำนวนเงินโอนเก็บต้องมากกว่า 0 บาท");
      const ch: SweepChannel =
        i?.channel === "cash_safe" || i?.channel === "promptpay" ? i.channel : "bank";
      const destination = String(i?.destination ?? "").trim().slice(0, 50) || "บัญชีเก็บกำไรหลัก";
      return {
        token: String(i?.token ?? ""),
        amount,
        channel: ch,
        destination,
        note: String(i?.note ?? "").trim().slice(0, 140) || null,
        staffLabel: String(i?.staffLabel ?? "").trim().slice(0, 40) || null,
      };
    },
  )
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const sql = await getSql();
    await ensureSweepTable(sql);
    const [row] = await sql<{ id: number }>`
      insert into profit_sweeps (amount, channel, destination, note, staff_label)
      values (${data.amount}, ${data.channel}, ${data.destination}, ${data.note}, ${data.staffLabel})
      returning id::int as id`;
    try {
      const { notifyStaffCard, refreshLiveBoards, esc, MAIN_KB } = await import("@/lib/telegram.server");
      const { vaultSnapshot } = await import("@/lib/ledger.server");
      const cards = await import("@/lib/bot-cards.server");
      const v = await vaultSnapshot(sql);
      const by = data.staffLabel || "Owner";
      const badge = { amount: data.amount, destination: data.destination, by };
      const cap = `🔐 <b>ตัดยอดโอนเก็บกำไร +฿${Math.round(data.amount).toLocaleString("en-US")}</b> → ${esc(data.destination)}\n🏦 สะสมในเซฟ <b>฿${v.sweptTotal.toLocaleString("en-US")}</b> · รอตัดโอน <b>฿${v.unsweptAvailable.toLocaleString("en-US")}</b>`;
      await notifyStaffCard(() => cards.vaultCard(v, badge), cap, MAIN_KB, () => cards.vaultGif(v, badge));
      await refreshLiveBoards();
    } catch (e) {
      console.error("vault telegram notify", e);
    }
    return { id: row.id };
  });

export const staffUpdateProfitSweep = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      id: number;
      amount: number;
      channel?: SweepChannel;
      destination?: string;
      note?: string | null;
    }) => {
      const id = Math.floor(Number(i?.id));
      const amount = Math.round(Number(i?.amount) * 100) / 100;
      if (!Number.isFinite(id) || id <= 0) throw new Error("รหัสรายการไม่ถูกต้อง");
      if (!(amount > 0 && amount <= 50_000_000)) throw new Error("จำนวนเงินไม่ถูกต้อง");
      const ch: SweepChannel =
        i?.channel === "cash_safe" || i?.channel === "promptpay" ? i.channel : "bank";
      const destination = String(i?.destination ?? "").trim().slice(0, 50) || "บัญชีเก็บกำไรหลัก";
      return {
        token: String(i?.token ?? ""),
        id,
        amount,
        channel: ch,
        destination,
        note: i?.note == null ? null : String(i.note).trim().slice(0, 140) || null,
      };
    },
  )
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const sql = await getSql();
    await ensureSweepTable(sql);
    await sql`
      update profit_sweeps set
        amount = ${data.amount},
        channel = ${data.channel},
        destination = ${data.destination},
        note = ${data.note}
      where id = ${data.id}`;
    return { ok: true };
  });

export const staffDeleteProfitSweep = createServerFn({ method: "POST" })
  .validator((i: { token: string; id: number }) => ({
    token: String(i?.token ?? ""),
    id: Math.floor(Number(i?.id)),
  }))
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const sql = await getSql();
    await ensureSweepTable(sql);
    await sql`delete from profit_sweeps where id = ${data.id}`;
    return { ok: true };
  });
