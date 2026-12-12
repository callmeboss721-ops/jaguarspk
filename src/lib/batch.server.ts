/** Server-only helpers for boil batches (หม้อต้ม/มิกเซอร์) & staff withdrawals (เมนูพนักงานเบิก / ชื่อ x). */
import type { Sql } from "./db.ts";
import { moveStock } from "./stock.server.ts";
import {
  FLAVOR_META,
  MIXER_PRESETS,
  computePocketSplit,
  pocketMeta,
  type BatchOverviewData,
  type BoilBatchItem,
  type EmployeeWithdrawalSummary,
  type ExpensePocket,
  type FlavorKey,
  type MixerPresetKey,
  type PocketBalances,
  type StaffWithdrawalItem,
} from "./batch-constants.ts";

export type ExpensePocketInput = {
  pocket?: ExpensePocket;
  pocketAmount?: number | null;
  pocket2?: ExpensePocket | null;
  pocket2Amount?: number | null;
  autoSplit?: boolean;
};

const ensuredBatchSql = new WeakSet<object>();

export async function ensureBatchAndWithdrawalTables(sql: Sql) {
  const key = sql as unknown as object;
  if (ensuredBatchSql.has(key)) return;
  await sql`
    create table if not exists boil_batches (
      id               bigserial primary key,
      batch_code       text not null,
      flavor           text not null check (flavor in ('red','silver','kai')),
      palm_sugar_qty   numeric(8,2) not null default 0,
      dingfong_qty     numeric(8,2) not null default 0,
      syrup_flavor     text not null default 'red' check (syrup_flavor in ('red','silver','kai')),
      syrup_qty        numeric(8,2) not null default 0,
      syrup_unit_cost  numeric(10,2) not null default 60,
      ice_sack_qty     numeric(8,2) not null default 0,
      leaf_other_cost  numeric(10,2) not null default 0,
      total_cost       numeric(12,2) not null,
      bottles_yield    integer not null check (bottles_yield > 0),
      cost_per_bottle  numeric(10,2) not null,
      boil_minutes     integer not null check (boil_minutes > 0),
      added_to_stock   boolean not null default true,
      logged_expense   boolean not null default false,
      note             text,
      staff_label      text,
      created_at       timestamptz not null default now()
    )`;
  await sql`create index if not exists boil_batches_time_idx on boil_batches (created_at desc)`;
  await sql`
    create table if not exists staff_withdrawals (
      id            bigserial primary key,
      employee_name text not null,
      amount        numeric(12,2) not null check (amount > 0),
      note          text,
      ledger_id     bigint,
      staff_label   text,
      created_at    timestamptz not null default now()
    )`;
  await sql`create index if not exists staff_withdrawals_time_idx on staff_withdrawals (created_at desc)`;
  await sql`alter table ledger_entries add column if not exists pocket text not null default 'counter_cash'`;
  await sql`alter table ledger_entries add column if not exists pocket_amount numeric(12,2)`;
  await sql`alter table ledger_entries add column if not exists pocket2 text`;
  await sql`alter table ledger_entries add column if not exists pocket2_amount numeric(12,2) not null default 0`;
  await sql`alter table ledger_entries add column if not exists advance_cleared boolean not null default false`;
  await sql`
    create table if not exists pocket_adjustments (
      id          bigserial primary key,
      pocket      text not null check (pocket in ('counter_cash','working_capital','advance')),
      delta       numeric(12,2) not null,
      note        text,
      staff_label text,
      created_at  timestamptz not null default now()
    )`;
  await sql`create index if not exists pocket_adjustments_time_idx on pocket_adjustments (created_at desc)`;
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
  ensuredBatchSql.add(key);
}

/** Live balances across the 3 expense pockets: สดหน้าเคาน์เตอร์, เงินพักทุน, สำรองจ่าย — single SQL roundtrip. */
export async function getPocketBalances(sql: Sql): Promise<PocketBalances> {
  await ensureBatchAndWithdrawalTables(sql);

  const [row] = await sql<{
    cash_ord: number;
    cash_led: number;
    adj_counter: number;
    spent_counter: number;
    adj_work: number;
    sweep_work: number;
    transfer_ord: number;
    transfer_led: number;
    spent_work: number;
    adv_pending: number;
    adv_today: number;
    adv_cleared: number;
  }>`
    with bkk as (
      select (now() at time zone 'Asia/Bangkok')::date as today
    ),
    exp as (
      select
        coalesce(sum(
          case when (l.created_at at time zone 'Asia/Bangkok')::date = (select today from bkk) then
            (case when coalesce(l.pocket, 'counter_cash') = 'counter_cash' then coalesce(l.pocket_amount, l.amount) else 0 end) +
            (case when l.pocket2 = 'counter_cash' then coalesce(l.pocket2_amount, 0) else 0 end)
          else 0 end
        ), 0)::float8 as spent_counter,
        coalesce(sum(
          (case when l.pocket = 'working_capital' then coalesce(l.pocket_amount, l.amount) else 0 end) +
          (case when l.pocket2 = 'working_capital' then coalesce(l.pocket2_amount, 0) else 0 end)
        ), 0)::float8 as spent_work,
        coalesce(sum(
          case when not coalesce(l.advance_cleared, false) then
            (case when l.pocket = 'advance' then coalesce(l.pocket_amount, l.amount) else 0 end) +
            (case when l.pocket2 = 'advance' then coalesce(l.pocket2_amount, 0) else 0 end)
          else 0 end
        ), 0)::float8 as adv_pending,
        coalesce(sum(
          case when (l.created_at at time zone 'Asia/Bangkok')::date = (select today from bkk) then
            (case when l.pocket = 'advance' then coalesce(l.pocket_amount, l.amount) else 0 end) +
            (case when l.pocket2 = 'advance' then coalesce(l.pocket2_amount, 0) else 0 end)
          else 0 end
        ), 0)::float8 as adv_today,
        coalesce(sum(
          case when coalesce(l.advance_cleared, false) then
            (case when l.pocket = 'advance' then coalesce(l.pocket_amount, l.amount) else 0 end) +
            (case when l.pocket2 = 'advance' then coalesce(l.pocket2_amount, 0) else 0 end)
          else 0 end
        ), 0)::float8 as adv_cleared
      from ledger_entries l
      where l.kind = 'expense'
    )
    select
      coalesce((
        select sum(total) from orders
        where status <> 'cancelled'
          and area ilike '%เงินสด%'
          and (created_at at time zone 'Asia/Bangkok')::date = (select today from bkk)
      ), 0)::float8 as cash_ord,
      coalesce((
        select sum(amount) from ledger_entries
        where kind = 'income' and counts and method = 'cash'
          and (created_at at time zone 'Asia/Bangkok')::date = (select today from bkk)
      ), 0)::float8 as cash_led,
      coalesce((
        select sum(delta) from pocket_adjustments
        where pocket = 'counter_cash'
          and (created_at at time zone 'Asia/Bangkok')::date = (select today from bkk)
      ), 0)::float8 as adj_counter,
      coalesce((
        select sum(delta) from pocket_adjustments
        where pocket = 'working_capital'
      ), 0)::float8 as adj_work,
      coalesce((
        select sum(amount) from profit_sweeps
        where destination = 'บัญชีสำรองทุนหมุนเวียน'
      ), 0)::float8 as sweep_work,
      coalesce((
        select sum(total) from orders
        where status <> 'cancelled'
          and (area ilike '%QR%' or area ilike '%โอน%' or not (coalesce(area, '') ilike '%เงินสด%'))
      ), 0)::float8 as transfer_ord,
      coalesce((
        select sum(amount) from ledger_entries
        where kind = 'income' and counts and method <> 'cash'
      ), 0)::float8 as transfer_led,
      exp.spent_counter,
      exp.spent_work,
      exp.adv_pending,
      exp.adv_today,
      exp.adv_cleared
    from exp`;

  const todayCashIn = Math.round((row?.cash_ord ?? 0) + (row?.cash_led ?? 0));
  const openingFloat = Math.round(row?.adj_counter ?? 0);
  const todayCounterSpent = Math.round(row?.spent_counter ?? 0);
  const counterAvail = Math.max(0, todayCashIn + openingFloat - todayCounterSpent);

  const totalTransferIn = Math.round((row?.transfer_ord ?? 0) + (row?.transfer_led ?? 0));
  const totalFunded = Math.round((row?.adj_work ?? 0) + (row?.sweep_work ?? 0) + totalTransferIn);
  const totalWorkSpent = Math.round(row?.spent_work ?? 0);
  const workAvail = Math.max(0, totalFunded - totalWorkSpent);

  return {
    counterCash: {
      available: counterAvail,
      todayCashIn,
      openingFloat,
      todaySpent: todayCounterSpent,
    },
    workingCapital: {
      available: workAvail,
      totalFunded,
      totalSpent: totalWorkSpent,
    },
    advance: {
      pendingReimburse: Math.round(row?.adv_pending ?? 0),
      todayAdvance: Math.round(row?.adv_today ?? 0),
      clearedTotal: Math.round(row?.adv_cleared ?? 0),
    },
  };
}

/** Resolve & validate 1 or 2 pockets against live `ยอดที่มี` so totals are strictly consistent. */
export async function resolveExpensePockets(
  sql: Sql,
  amount: number,
  input?: ExpensePocketInput,
): Promise<{
  pocket: ExpensePocket;
  pocketAmount: number;
  pocket2: ExpensePocket | null;
  pocket2Amount: number;
  label: string;
}> {
  const balances = await getPocketBalances(sql);
  const p1: ExpensePocket = input?.pocket ?? "counter_cash";
  let p2: ExpensePocket | null = input?.pocket2 && input.pocket2 !== p1 ? input.pocket2 : null;
  let customP1 = input?.pocketAmount;

  let split = computePocketSplit(amount, p1, p2, balances, customP1);

  // If no explicit pocket2 was chosen but autoSplit is allowed (e.g. Telegram quick expense) and p1 lacks balance,
  // fill up to p1's available first, then pull remaining from working_capital or advance!
  if (!split.isValid && input?.autoSplit) {
    if (!p2) {
      p2 = p1 === "counter_cash"
        ? balances.workingCapital.available >= split.shortfall
          ? "working_capital"
          : "advance"
        : balances.counterCash.available >= split.shortfall
          ? "counter_cash"
          : "advance";
      customP1 = undefined;
      split = computePocketSplit(amount, p1, p2, balances, undefined);
    }
    if (!split.isValid && p2 !== "advance") {
      p2 = "advance";
      split = computePocketSplit(amount, p1, p2, balances, undefined);
    }
  }

  if (!split.isValid) {
    const pm1 = pocketMeta(p1);
    const pm2 = p2 ? pocketMeta(p2) : null;
    if (pm2) {
      throw new Error(
        `ยอดใน "${pm2.label}" ไม่พอจ่ายส่วนที่ 2 (ขาดอีก ฿${split.shortfall.toLocaleString("th-TH")}) กรุณาเลือกผสมกับ "สำรองจ่าย" หรือเติมยอดก่อน`,
      );
    }
    throw new Error(
      `ยอด "${pm1.label}" มีไม่พอ (ขาดอีก ฿${split.shortfall.toLocaleString("th-TH")}) — กรุณาเลือกจ่ายผสม 2 ส่วน หรือใช้ "สำรองจ่าย"`,
    );
  }

  const label = split.pocket2
    ? `${pocketMeta(split.pocket1).icon}${pocketMeta(split.pocket1).short} ฿${Math.round(split.pocket1Amount)} + ${pocketMeta(split.pocket2).icon}${pocketMeta(split.pocket2).short} ฿${Math.round(split.pocket2Amount)}`
    : `${pocketMeta(split.pocket1).icon}${pocketMeta(split.pocket1).short}`;

  return {
    pocket: split.pocket1,
    pocketAmount: split.pocket1Amount,
    pocket2: split.pocket2,
    pocket2Amount: split.pocket2Amount,
    label,
  };
}

export async function adjustPocketBalance(
  sql: Sql,
  input: { pocket: ExpensePocket; delta: number; note?: string | null; staff?: string | null },
) {
  await ensureBatchAndWithdrawalTables(sql);
  const delta = Math.round(Number(input.delta) * 100) / 100;
  if (!Number.isFinite(delta) || delta === 0) throw new Error("จำนวนเงินไม่ถูกต้อง");
  await sql`
    insert into pocket_adjustments (pocket, delta, note, staff_label)
    values (${input.pocket}, ${delta}, ${input.note ? input.note.trim().slice(0, 120) : null}, ${input.staff ? input.staff.slice(0, 40) : null})`;
  return getPocketBalances(sql);
}

export async function clearAdvanceReimbursements(
  sql: Sql,
  input: { payFromPocket: "counter_cash" | "working_capital"; staff?: string | null },
) {
  const balances = await getPocketBalances(sql);
  const pending = balances.advance.pendingReimburse;
  if (pending <= 0) throw new Error("ไม่มียอดสำรองจ่ายค้างคืน");
  const avail = input.payFromPocket === "counter_cash" ? balances.counterCash.available : balances.workingCapital.available;
  if (avail < pending) {
    const pm = pocketMeta(input.payFromPocket);
    throw new Error(`"${pm.label}" มียอดไม่พอเคลียร์คืนทั้งหมด (มี ฿${avail.toLocaleString("th-TH")} / ต้องคืน ฿${pending.toLocaleString("th-TH")})`);
  }
  await sql`
    update ledger_entries set advance_cleared = true
    where kind = 'expense' and not coalesce(advance_cleared, false)
      and (pocket = 'advance' or pocket2 = 'advance')`;
  await sql`
    insert into pocket_adjustments (pocket, delta, note, staff_label)
    values (${input.payFromPocket}, ${-pending}, ${`เคลียร์คืนยอดสำรองจ่าย ฿${pending}`}, ${input.staff ? input.staff.slice(0, 40) : null})`;
  return { cleared: pending, balances: await getPocketBalances(sql) };
}

function makeBatchCode(flavor: FlavorKey) {
  const n = Math.floor(1000 + Math.random() * 9000);
  return `POT-${flavor.toUpperCase().slice(0, 1)}${n}`;
}

export type RecordBoilBatchInput = {
  flavor: FlavorKey;
  palmSugarQty: number;
  dingfongQty: number;
  syrupFlavor?: FlavorKey;
  syrupQty: number;
  syrupUnitCost?: number;
  iceSackQty: number;
  leafOtherCost: number;
  bottlesYield: number;
  boilMinutes: number;
  addToStock?: boolean;
  logExpense?: boolean;
  note?: string | null;
  staff?: string | null;
  pocket?: ExpensePocket;
  pocketAmount?: number | null;
  pocket2?: ExpensePocket | null;
  pocket2Amount?: number | null;
};

export async function recordBoilBatch(sql: Sql, input: RecordBoilBatchInput): Promise<BoilBatchItem> {
  await ensureBatchAndWithdrawalTables(sql);
  const flavor: FlavorKey = input.flavor === "silver" || input.flavor === "kai" ? input.flavor : "red";
  const syrupFlavor: FlavorKey =
    input.syrupFlavor === "red" || input.syrupFlavor === "silver" || input.syrupFlavor === "kai"
      ? input.syrupFlavor
      : flavor;
  const palmSugarQty = Math.max(0, Number(input.palmSugarQty) || 0);
  const dingfongQty = Math.max(0, Number(input.dingfongQty) || 0);
  const syrupQty = Math.max(0, Number(input.syrupQty) || 0);
  const syrupUnitCost = Math.max(0, Number(input.syrupUnitCost ?? 60) || 0);
  const iceSackQty = Math.max(0, Number(input.iceSackQty) || 0);
  const leafOtherCost = Math.max(0, Number(input.leafOtherCost) || 0);
  const bottlesYield = Math.max(1, Math.min(5000, Math.round(Number(input.bottlesYield) || 1)));
  const boilMinutes = Math.max(1, Math.min(1440, Math.round(Number(input.boilMinutes) || 1)));
  const addToStock = input.addToStock !== false;
  const logExpense = input.logExpense !== false;

  const totalCost =
    Math.round(
      (palmSugarQty * 25 +
        dingfongQty * 85 +
        syrupQty * syrupUnitCost +
        iceSackQty * 50 +
        leafOtherCost) *
        100,
    ) / 100;
  const costPerBottle = Math.round((totalCost / bottlesYield) * 100) / 100;
  const batchCode = makeBatchCode(flavor);
  const staffLabel = input.staff ? input.staff.slice(0, 40) : null;
  const noteClean = input.note ? input.note.trim().slice(0, 140) || null : null;

  // Validate pocket balance BEFORE inserting boil batch if logExpense is enabled;
  // when 1-click auto-log is used and counter_cash/working_capital is short, fall back cleanly to 'advance' (สำรองจ่าย)
  let pocketRes: Awaited<ReturnType<typeof resolveExpensePockets>> | null = null;
  if (logExpense && totalCost > 0) {
    try {
      pocketRes = await resolveExpensePockets(sql, totalCost, {
        pocket: input.pocket ?? "counter_cash",
        pocketAmount: input.pocketAmount,
        pocket2: input.pocket2,
        pocket2Amount: input.pocket2Amount,
        autoSplit: input.pocket == null || input.pocket2 == null,
      });
    } catch (err) {
      if (input.pocket && input.pocket2) throw err;
      pocketRes = await resolveExpensePockets(sql, totalCost, {
        pocket: "advance",
      });
    }
  }

  const [row] = await sql<{
    id: number;
    batch_code: string;
    flavor: FlavorKey;
    palm_sugar_qty: number;
    dingfong_qty: number;
    syrup_flavor: FlavorKey;
    syrup_qty: number;
    syrup_unit_cost: number;
    ice_sack_qty: number;
    leaf_other_cost: number;
    total_cost: number;
    bottles_yield: number;
    cost_per_bottle: number;
    boil_minutes: number;
    added_to_stock: boolean;
    logged_expense: boolean;
    note: string | null;
    staff_label: string | null;
    created_at: string;
  }>`
    insert into boil_batches (
      batch_code, flavor, palm_sugar_qty, dingfong_qty, syrup_flavor, syrup_qty, syrup_unit_cost,
      ice_sack_qty, leaf_other_cost, total_cost, bottles_yield, cost_per_bottle, boil_minutes,
      added_to_stock, logged_expense, note, staff_label
    )
    values (
      ${batchCode}, ${flavor}, ${palmSugarQty}, ${dingfongQty}, ${syrupFlavor}, ${syrupQty}, ${syrupUnitCost},
      ${iceSackQty}, ${leafOtherCost}, ${totalCost}, ${bottlesYield}, ${costPerBottle}, ${boilMinutes},
      ${addToStock}, ${Boolean(pocketRes)}, ${noteClean}, ${staffLabel}
    )
    returning id::int as id, batch_code, flavor, palm_sugar_qty::float8 as palm_sugar_qty,
      dingfong_qty::float8 as dingfong_qty, syrup_flavor, syrup_qty::float8 as syrup_qty,
      syrup_unit_cost::float8 as syrup_unit_cost, ice_sack_qty::float8 as ice_sack_qty,
      leaf_other_cost::float8 as leaf_other_cost, total_cost::float8 as total_cost,
      bottles_yield::int as bottles_yield, cost_per_bottle::float8 as cost_per_bottle,
      boil_minutes::int as boil_minutes, added_to_stock, logged_expense, note, staff_label, created_at::text as created_at`;

  const meta = FLAVOR_META[flavor];
  const roundedUnitCost = costPerBottle > 0 ? Math.max(1, Math.round(costPerBottle)) : undefined;
  if (addToStock) {
    await moveStock(sql, {
      itemId: flavor,
      kind: "receive",
      amount: bottlesYield,
      cost: roundedUnitCost,
      ref: batchCode,
      staff: staffLabel,
      note: `ต้มหม้อ ${batchCode} (${meta.label} · ${boilMinutes} นาที · ทุน ฿${costPerBottle}/ขวด)`,
    });
  } else if (roundedUnitCost !== undefined) {
    await sql`
      insert into stock_levels (item_id, qty, cost, updated_at)
      values (${flavor}, 0, ${roundedUnitCost}, now())
      on conflict (item_id) do update set cost = excluded.cost, updated_at = now()`;
  }

  if (pocketRes && totalCost > 0) {
    const parts = [
      palmSugarQty > 0 ? `น้ำตาลสดx${palmSugarQty}` : null,
      dingfongQty > 0 ? `ติ่งฟงx${dingfongQty}` : null,
      syrupQty > 0 ? `${FLAVOR_META[syrupFlavor].syrupLabel}x${syrupQty}` : null,
      iceSackQty > 0 ? `น้ำแข็งx${iceSackQty}กระสอบ` : null,
      leafOtherCost > 0 ? `ใบ/อื่นๆ ฿${leafOtherCost}` : null,
    ].filter(Boolean);
    await sql`
      insert into ledger_entries (kind, amount, category, method, note, source, staff_label, pocket, pocket_amount, pocket2, pocket2_amount)
      values (
        'expense',
        ${totalCost},
        'มิกเซอร์/ไซรัป',
        'cash',
        ${`ต้นทุนหม้อ ${batchCode} (${meta.label} · ${bottlesYield}ขวด): ${parts.join(", ")}`.slice(0, 120)},
        ${staffLabel?.startsWith("tg:") ? "telegram" : "manual"},
        ${staffLabel},
        ${pocketRes.pocket},
        ${pocketRes.pocketAmount},
        ${pocketRes.pocket2},
        ${pocketRes.pocket2Amount}
      )`;
  }

  return {
    id: row.id,
    batchCode: row.batch_code,
    flavor: row.flavor,
    palmSugarQty: row.palm_sugar_qty,
    dingfongQty: row.dingfong_qty,
    syrupFlavor: row.syrup_flavor,
    syrupQty: row.syrup_qty,
    syrupUnitCost: row.syrup_unit_cost,
    iceSackQty: row.ice_sack_qty,
    leafOtherCost: row.leaf_other_cost,
    totalCost: row.total_cost,
    bottlesYield: row.bottles_yield,
    costPerBottle: row.cost_per_bottle,
    boilMinutes: row.boil_minutes,
    addedToStock: row.added_to_stock,
    loggedExpense: row.logged_expense,
    note: row.note,
    staffLabel: row.staff_label,
    at: row.created_at,
  };
}

export async function recordStaffWithdrawal(
  sql: Sql,
  input: {
    employeeName: string;
    amount: number;
    note?: string | null;
    staff?: string | null;
    pocket?: ExpensePocket;
    pocketAmount?: number | null;
    pocket2?: ExpensePocket | null;
    pocket2Amount?: number | null;
    autoSplit?: boolean;
  },
): Promise<{ withdrawal: StaffWithdrawalItem; todayTotal: number; monthTotal: number; pocketLabel: string }> {
  await ensureBatchAndWithdrawalTables(sql);
  const employeeName = input.employeeName.trim().slice(0, 40) || "พนักงาน";
  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!(amount > 0 && amount <= 10_000_000)) throw new Error("จำนวนเงินเบิกไม่ถูกต้อง");

  const pocketRes = await resolveExpensePockets(sql, amount, {
    pocket: input.pocket ?? "counter_cash",
    pocketAmount: input.pocketAmount,
    pocket2: input.pocket2,
    pocket2Amount: input.pocket2Amount,
    autoSplit: input.autoSplit ?? input.pocket == null,
  });

  const noteClean = input.note ? input.note.trim().slice(0, 100) || null : null;
  const staffLabel = input.staff ? input.staff.slice(0, 40) : null;
  const ledgerNote = `เบิก: ${employeeName}${noteClean ? ` · ${noteClean}` : ""}`.slice(0, 120);

  const [le] = await sql<{ id: number }>`
    insert into ledger_entries (kind, amount, category, method, note, source, staff_label, pocket, pocket_amount, pocket2, pocket2_amount)
    values (
      'expense', ${amount}, 'พนักงานเบิก', 'cash', ${ledgerNote},
      ${staffLabel?.startsWith("tg:") ? "telegram" : "manual"}, ${staffLabel},
      ${pocketRes.pocket}, ${pocketRes.pocketAmount}, ${pocketRes.pocket2}, ${pocketRes.pocket2Amount}
    )
    returning id::int as id`;

  const [sw] = await sql<{
    id: number;
    employee_name: string;
    amount: number;
    note: string | null;
    ledger_id: number | null;
    staff_label: string | null;
    created_at: string;
  }>`
    insert into staff_withdrawals (employee_name, amount, note, ledger_id, staff_label)
    values (${employeeName}, ${amount}, ${noteClean}, ${le.id}, ${staffLabel})
    returning id::int as id, employee_name, amount::float8 as amount, note, ledger_id::int as ledger_id, staff_label, created_at::text as created_at`;

  const [totals] = await sql<{ today_total: number; month_total: number }>`
    select
      coalesce(sum(amount) filter (where (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date), 0)::float8 as today_total,
      coalesce(sum(amount) filter (where date_trunc('month', created_at at time zone 'Asia/Bangkok') = date_trunc('month', now() at time zone 'Asia/Bangkok')), 0)::float8 as month_total
    from staff_withdrawals
    where lower(employee_name) = lower(${employeeName})`;

  return {
    withdrawal: {
      id: sw.id,
      employeeName: sw.employee_name,
      amount: sw.amount,
      note: sw.note,
      ledgerId: sw.ledger_id,
      staffLabel: sw.staff_label,
      at: sw.created_at,
    },
    todayTotal: totals?.today_total ?? amount,
    monthTotal: totals?.month_total ?? amount,
    pocketLabel: pocketRes.label,
  };
}

export async function recordMixerPresetExpense(
  sql: Sql,
  input: {
    presetKey: MixerPresetKey;
    qty: number;
    customUnitPrice?: number;
    note?: string | null;
    staff?: string | null;
    pocket?: ExpensePocket;
    pocketAmount?: number | null;
    pocket2?: ExpensePocket | null;
    pocket2Amount?: number | null;
    autoSplit?: boolean;
  },
) {
  const preset = MIXER_PRESETS.find((m) => m.key === input.presetKey);
  if (!preset) throw new Error("ไม่พบรายการมิกเซอร์นี้");
  const qty = Math.max(1, Math.min(500, Math.round(Number(input.qty) || 1)));
  const unitPrice = input.customUnitPrice != null && input.customUnitPrice > 0 ? input.customUnitPrice : preset.unitPrice;
  const amount = Math.round(qty * unitPrice * 100) / 100;
  const staffLabel = input.staff ? input.staff.slice(0, 40) : null;
  const desc = `${preset.label} ${unitPrice}฿×${qty}${preset.unit}${input.note ? ` · ${input.note.trim()}` : ""}`.slice(0, 120);

  const pocketRes = await resolveExpensePockets(sql, amount, {
    pocket: input.pocket ?? "counter_cash",
    pocketAmount: input.pocketAmount,
    pocket2: input.pocket2,
    pocket2Amount: input.pocket2Amount,
    autoSplit: input.autoSplit ?? input.pocket == null,
  });

  const [le] = await sql<{ id: number }>`
    insert into ledger_entries (kind, amount, category, method, note, source, staff_label, pocket, pocket_amount, pocket2, pocket2_amount)
    values (
      'expense', ${amount}, ${preset.category}, 'cash', ${desc},
      ${staffLabel?.startsWith("tg:") ? "telegram" : "manual"}, ${staffLabel},
      ${pocketRes.pocket}, ${pocketRes.pocketAmount}, ${pocketRes.pocket2}, ${pocketRes.pocket2Amount}
    )
    returning id::int as id`;

  return { id: le.id, amount, category: preset.category, label: preset.label, qty, unit: preset.unit, unitPrice, desc, pocketLabel: pocketRes.label };
}

export async function listBatchAndWithdrawalOverview(sql: Sql): Promise<BatchOverviewData> {
  await ensureBatchAndWithdrawalTables(sql);
  const [batchRows, wRows, empRows] = await Promise.all([
    sql<{
      id: number;
      batch_code: string;
      flavor: FlavorKey;
      palm_sugar_qty: number;
      dingfong_qty: number;
      syrup_flavor: FlavorKey;
      syrup_qty: number;
      syrup_unit_cost: number;
      ice_sack_qty: number;
      leaf_other_cost: number;
      total_cost: number;
      bottles_yield: number;
      cost_per_bottle: number;
      boil_minutes: number;
      added_to_stock: boolean;
      logged_expense: boolean;
      note: string | null;
      staff_label: string | null;
      created_at: string;
    }>`
      select id::int as id, batch_code, flavor, palm_sugar_qty::float8 as palm_sugar_qty,
        dingfong_qty::float8 as dingfong_qty, syrup_flavor, syrup_qty::float8 as syrup_qty,
        syrup_unit_cost::float8 as syrup_unit_cost, ice_sack_qty::float8 as ice_sack_qty,
        leaf_other_cost::float8 as leaf_other_cost, total_cost::float8 as total_cost,
        bottles_yield::int as bottles_yield, cost_per_bottle::float8 as cost_per_bottle,
        boil_minutes::int as boil_minutes, added_to_stock, logged_expense, note, staff_label, created_at::text as created_at
      from boil_batches
      order by created_at desc
      limit 25`,
    sql<{
      id: number;
      employee_name: string;
      amount: number;
      note: string | null;
      ledger_id: number | null;
      staff_label: string | null;
      created_at: string;
    }>`
      select id::int as id, employee_name, amount::float8 as amount, note, ledger_id::int as ledger_id, staff_label, created_at::text as created_at
      from staff_withdrawals
      order by created_at desc
      limit 40`,
    sql<{
      employee_name: string;
      today_total: number;
      month_total: number;
      cnt: number;
    }>`
      select
        employee_name,
        coalesce(sum(amount) filter (where (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date), 0)::float8 as today_total,
        coalesce(sum(amount) filter (where date_trunc('month', created_at at time zone 'Asia/Bangkok') = date_trunc('month', now() at time zone 'Asia/Bangkok')), 0)::float8 as month_total,
        count(*)::int as cnt
      from staff_withdrawals
      where created_at > now() - interval '60 days'
      group by employee_name
      order by month_total desc
      limit 12`,
  ]);

  return {
    batches: batchRows.map((r) => ({
      id: r.id,
      batchCode: r.batch_code,
      flavor: r.flavor,
      palmSugarQty: r.palm_sugar_qty,
      dingfongQty: r.dingfong_qty,
      syrupFlavor: r.syrup_flavor,
      syrupQty: r.syrup_qty,
      syrupUnitCost: r.syrup_unit_cost,
      iceSackQty: r.ice_sack_qty,
      leafOtherCost: r.leaf_other_cost,
      totalCost: r.total_cost,
      bottlesYield: r.bottles_yield,
      costPerBottle: r.cost_per_bottle,
      boilMinutes: r.boil_minutes,
      addedToStock: r.added_to_stock,
      loggedExpense: r.logged_expense,
      note: r.note,
      staffLabel: r.staff_label,
      at: r.created_at,
    })),
    withdrawals: wRows.map((w) => ({
      id: w.id,
      employeeName: w.employee_name,
      amount: w.amount,
      note: w.note,
      ledgerId: w.ledger_id,
      staffLabel: w.staff_label,
      at: w.created_at,
    })),
    employeeTotals: empRows.map(
      (e): EmployeeWithdrawalSummary => ({
        employeeName: e.employee_name,
        todayTotal: e.today_total,
        monthTotal: e.month_total,
        count: e.cnt,
      }),
    ),
  };
}
