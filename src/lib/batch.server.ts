/** Server-only helpers for boil batches (หม้อต้ม/มิกเซอร์) & staff withdrawals (เมนูพนักงานเบิก / ชื่อ x). */
import type { Sql } from "@/lib/db";
import { moveStock } from "@/lib/stock.server";
import {
  FLAVOR_META,
  MIXER_PRESETS,
  type BatchOverviewData,
  type BoilBatchItem,
  type EmployeeWithdrawalSummary,
  type FlavorKey,
  type MixerPresetKey,
  type StaffWithdrawalItem,
} from "@/lib/batch-constants";

export async function ensureBatchAndWithdrawalTables(sql: Sql) {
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
  const logExpense = input.logExpense === true;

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
      ${addToStock}, ${logExpense}, ${noteClean}, ${staffLabel}
    )
    returning id::int as id, batch_code, flavor, palm_sugar_qty::float8 as palm_sugar_qty,
      dingfong_qty::float8 as dingfong_qty, syrup_flavor, syrup_qty::float8 as syrup_qty,
      syrup_unit_cost::float8 as syrup_unit_cost, ice_sack_qty::float8 as ice_sack_qty,
      leaf_other_cost::float8 as leaf_other_cost, total_cost::float8 as total_cost,
      bottles_yield::int as bottles_yield, cost_per_bottle::float8 as cost_per_bottle,
      boil_minutes::int as boil_minutes, added_to_stock, logged_expense, note, staff_label, created_at::text as created_at`;

  const meta = FLAVOR_META[flavor];
  if (addToStock) {
    await moveStock(sql, {
      itemId: flavor,
      kind: "receive",
      amount: bottlesYield,
      cost: costPerBottle > 0 ? Math.max(1, Math.round(costPerBottle)) : undefined,
      ref: batchCode,
      staff: staffLabel,
      note: `ต้มหม้อ ${batchCode} (${meta.emoji} ${boilMinutes} นาที · ทุน ฿${costPerBottle}/ขวด)`,
    });
  }

  if (logExpense && totalCost > 0) {
    const parts = [
      palmSugarQty > 0 ? `น้ำตาลสด×${palmSugarQty}` : null,
      dingfongQty > 0 ? `ติ่งฟง×${dingfongQty}` : null,
      syrupQty > 0 ? `${FLAVOR_META[syrupFlavor].syrupLabel}×${syrupQty}` : null,
      iceSackQty > 0 ? `น้ำแข็ง×${iceSackQty}กระสอบ` : null,
      leafOtherCost > 0 ? `ใบ/อื่นๆ ฿${leafOtherCost}` : null,
    ].filter(Boolean);
    await sql`
      insert into ledger_entries (kind, amount, category, method, note, source, staff_label)
      values (
        'expense',
        ${totalCost},
        'มิกเซอร์/ไซรัป',
        'cash',
        ${`ต้นทุนหม้อ ${batchCode} (${meta.label} · ${bottlesYield}ขวด · ${boilMinutes}นาที): ${parts.join(", ")}`.slice(0, 120)},
        ${staffLabel?.startsWith("tg:") ? "telegram" : "manual"},
        ${staffLabel}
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
  input: { employeeName: string; amount: number; note?: string | null; staff?: string | null },
): Promise<{ withdrawal: StaffWithdrawalItem; todayTotal: number; monthTotal: number }> {
  await ensureBatchAndWithdrawalTables(sql);
  const employeeName = input.employeeName.trim().slice(0, 40) || "พนักงาน";
  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!(amount > 0 && amount <= 10_000_000)) throw new Error("จำนวนเงินเบิกไม่ถูกต้อง");
  const noteClean = input.note ? input.note.trim().slice(0, 100) || null : null;
  const staffLabel = input.staff ? input.staff.slice(0, 40) : null;
  const ledgerNote = `เบิก: ${employeeName}${noteClean ? ` · ${noteClean}` : ""}`.slice(0, 120);

  const [le] = await sql<{ id: number }>`
    insert into ledger_entries (kind, amount, category, method, note, source, staff_label)
    values ('expense', ${amount}, 'พนักงานเบิก', 'cash', ${ledgerNote}, ${staffLabel?.startsWith("tg:") ? "telegram" : "manual"}, ${staffLabel})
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
  };
}

export async function recordMixerPresetExpense(
  sql: Sql,
  input: { presetKey: MixerPresetKey; qty: number; customUnitPrice?: number; note?: string | null; staff?: string | null },
) {
  const preset = MIXER_PRESETS.find((m) => m.key === input.presetKey);
  if (!preset) throw new Error("ไม่พบรายการมิกเซอร์นี้");
  const qty = Math.max(1, Math.min(500, Math.round(Number(input.qty) || 1)));
  const unitPrice = input.customUnitPrice != null && input.customUnitPrice > 0 ? input.customUnitPrice : preset.unitPrice;
  const amount = Math.round(qty * unitPrice * 100) / 100;
  const staffLabel = input.staff ? input.staff.slice(0, 40) : null;
  const desc = `${preset.label} ${unitPrice}฿×${qty}${preset.unit}${input.note ? ` · ${input.note.trim()}` : ""}`.slice(0, 120);

  const [le] = await sql<{ id: number }>`
    insert into ledger_entries (kind, amount, category, method, note, source, staff_label)
    values ('expense', ${amount}, ${preset.category}, 'cash', ${desc}, ${staffLabel?.startsWith("tg:") ? "telegram" : "manual"}, ${staffLabel})
    returning id::int as id`;

  return { id: le.id, amount, category: preset.category, label: preset.label, qty, unit: preset.unit, unitPrice, desc };
}

export async function listBatchAndWithdrawalOverview(sql: Sql): Promise<BatchOverviewData> {
  await ensureBatchAndWithdrawalTables(sql);
  const batchRows = await sql<{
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
    limit 25`;

  const wRows = await sql<{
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
    limit 40`;

  const empRows = await sql<{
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
    limit 12`;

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
