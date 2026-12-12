import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { parseRangeInput, resolveRange, bucketize, bangkokDate, normalizeGranularity, type Granularity } from "@/lib/date-range";
import { parsePositiveIntId } from "./ops-validators.ts";

export type PerkKind = "giveaway" | "freebie" | "quota" | "staff_buy";

export type PerkItem = {
  id: number;
  kind: PerkKind;
  itemId: string;
  itemName: string;
  cat: string;
  qty: number;
  unitCost: number;
  totalCost: number;
  employeeName: string;
  recipient: string | null;
  note: string | null;
  payMethod: "cash" | "qr" | "deduct" | null;
  paidAmount: number;
  branch: string;
  ledgerId: number | null;
  at: string;
};

export type PerksListResult = {
  rows: PerkItem[];
  employees: string[];
  totalsByKind: Record<PerkKind, { count: number; qty: number; cost: number }>;
  totalsByEmployee: { employee: string; qty: number; cost: number; count: number }[];
  totalsByCategory: { cat: string; qty: number; cost: number }[];
  series: { key: string; label: string; cost: number; qty: number }[];
};

const PERK_KINDS = new Set<PerkKind>(["giveaway", "freebie", "quota", "staff_buy"]);

export const staffPerksList = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      preset?: string | null;
      from?: string | null;
      to?: string | null;
      granularity?: string | null;
      kind?: string | null;
      employee?: string | null;
      category?: string | null;
    }) => ({
      token: String(i?.token ?? ""),
      range: parseRangeInput(i),
      granularity: normalizeGranularity(i?.granularity) as Granularity,
      kind: i?.kind && PERK_KINDS.has(i.kind as PerkKind) ? (i.kind as PerkKind) : null,
      employee: i?.employee && i.employee !== "all" ? String(i.employee).trim().slice(0, 40) : null,
      category: i?.category && i.category !== "all" ? String(i.category).trim().slice(0, 20) : null,
    }),
  )
  .handler(async ({ data }): Promise<PerksListResult> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const sql = await getSql();
    const resolved = resolveRange(data.range);

    const [rows, empRows] = await Promise.all([
      sql<{
        id: number;
        kind: PerkKind;
        item_id: string;
        item_name: string;
        cat: string;
        qty: number;
        unit_cost: number;
        total_cost: number;
        employee_name: string;
        recipient: string | null;
        note: string | null;
        pay_method: "cash" | "qr" | "deduct" | null;
        paid_amount: number;
        branch: string;
        ledger_id: number | null;
        at: string;
      }>`
        select id::int as id, kind, item_id, item_name, cat, qty::int as qty,
          unit_cost::float8 as unit_cost, total_cost::float8 as total_cost,
          employee_name, recipient, note, pay_method, paid_amount::float8 as paid_amount,
          branch, ledger_id::int as ledger_id, created_at::text as at
        from staff_perks
        where created_at >= ${resolved.fromIso}::timestamptz
          and created_at < ${resolved.toIso}::timestamptz
          and (${data.kind ?? null}::text is null or kind = ${data.kind ?? null})
          and (${data.employee ?? null}::text is null or employee_name = ${data.employee ?? null})
          and (${data.category ?? null}::text is null or cat = ${data.category ?? null})
        order by id desc
        limit 250`,
      sql<{ name: string }>`
        select distinct employee_name as name from staff_perks
        union
        select distinct employee_name as name from staff_withdrawals
        order by name`,
    ]);

    const items: PerkItem[] = rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      itemId: r.item_id,
      itemName: r.item_name,
      cat: r.cat,
      qty: r.qty,
      unitCost: r.unit_cost,
      totalCost: r.total_cost,
      employeeName: r.employee_name,
      recipient: r.recipient,
      note: r.note,
      payMethod: r.pay_method,
      paidAmount: r.paid_amount,
      branch: r.branch,
      ledgerId: r.ledger_id,
      at: r.at,
    }));

    const totalsByKind: PerksListResult["totalsByKind"] = {
      giveaway: { count: 0, qty: 0, cost: 0 },
      freebie: { count: 0, qty: 0, cost: 0 },
      quota: { count: 0, qty: 0, cost: 0 },
      staff_buy: { count: 0, qty: 0, cost: 0 },
    };
    const empMap = new Map<string, { employee: string; qty: number; cost: number; count: number }>();
    const catMap = new Map<string, { cat: string; qty: number; cost: number }>();

    for (const r of items) {
      const tk = totalsByKind[r.kind];
      tk.count += 1;
      tk.qty += r.qty;
      tk.cost += r.totalCost;

      const em = empMap.get(r.employeeName) ?? { employee: r.employeeName, qty: 0, cost: 0, count: 0 };
      em.qty += r.qty;
      em.cost += r.totalCost;
      em.count += 1;
      empMap.set(r.employeeName, em);

      const cm = catMap.get(r.cat) ?? { cat: r.cat, qty: 0, cost: 0 };
      cm.qty += r.qty;
      cm.cost += r.totalCost;
      catMap.set(r.cat, cm);
    }

    const series = bucketize(
      resolved,
      data.granularity,
      items.map((r) => ({ date: bangkokDate(r.at), cost: r.totalCost, qty: r.qty })),
      ["cost", "qty"],
    );

    const employees = [...new Set(["นอต", "หนอน", ...empRows.map((e) => e.name).filter(Boolean)])];

    return {
      rows: items,
      employees,
      totalsByKind,
      totalsByEmployee: [...empMap.values()].sort((a, b) => b.cost - a.cost),
      totalsByCategory: [...catMap.values()].sort((a, b) => b.cost - a.cost),
      series,
    };
  });

export const staffRecordPerk = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      kind: PerkKind;
      itemId: string;
      qty: number;
      employeeName: string;
      recipient?: string | null;
      note?: string | null;
      payMethod?: "cash" | "qr" | "deduct" | null;
      staffLabel?: string | null;
    }) => {
      if (!PERK_KINDS.has(i?.kind)) throw new Error("ประเภทรายการไม่ถูกต้อง");
      const qty = Math.floor(Number(i?.qty));
      if (!Number.isFinite(qty) || qty <= 0 || qty > 500) throw new Error("จำนวนไม่ถูกต้อง");
      const employeeName = String(i?.employeeName ?? "").trim().slice(0, 40);
      if (!employeeName) throw new Error("กรุณาระบุชื่อพนักงาน");
      return {
        token: String(i?.token ?? ""),
        kind: i.kind,
        itemId: String(i?.itemId ?? "").trim(),
        qty,
        employeeName,
        recipient: i?.recipient ? String(i.recipient).trim().slice(0, 60) || null : null,
        note: i?.note ? String(i.note).trim().slice(0, 120) || null : null,
        payMethod:
          i.kind === "staff_buy"
            ? i?.payMethod === "qr" || i?.payMethod === "deduct"
              ? i.payMethod
              : "cash"
            : null,
        staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) || null : null,
      };
    },
  )
  .handler(async ({ data }): Promise<{ id: number; totalCost: number }> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const { listStock, moveStock } = await import("@/lib/stock.server");
    const sql = await getSql();

    const stock = await listStock(sql);
    const item = stock.find((s) => s.id === data.itemId);
    if (!item) throw new Error("ไม่พบสินค้าในคลัง");

    const unitCost = Math.max(0, Math.round(item.packCost * 100) / 100);
    const totalCost = Math.round(unitCost * data.qty * 100) / 100;
    const deductUnits = data.qty * Math.max(1, item.packGrams);

    await moveStock(sql, {
      itemId: item.id,
      kind: data.kind,
      amount: -deductUnits,
      staff: data.staffLabel ?? data.employeeName,
      note: `${data.kind} · ${data.employeeName}${data.recipient ? ` → ${data.recipient}` : ""}${data.note ? ` (${data.note})` : ""}`,
    });

    let ledgerId: number | null = null;
    if (data.kind === "staff_buy" && totalCost > 0 && (data.payMethod === "cash" || data.payMethod === "qr")) {
      const [lr] = await sql<{ id: number }>`
        insert into ledger_entries (kind, amount, category, method, note, source, counts, staff_label)
        values ('income', ${totalCost}, 'พนงซื้อราคาทุน', ${data.payMethod === "qr" ? "qr" : "cash"},
                ${`${data.employeeName} ซื้อ ${item.name} ×${data.qty} ราคาทุน`}, 'manual', true, ${data.staffLabel ?? data.employeeName})
        returning id::int as id`;
      ledgerId = lr?.id ?? null;
    }

    const [pr] = await sql<{ id: number }>`
      insert into staff_perks (kind, item_id, item_name, cat, qty, unit_cost, total_cost, employee_name, recipient, note, pay_method, paid_amount, ledger_id, staff_label)
      values (${data.kind}, ${item.id}, ${item.name}, ${item.cat}, ${data.qty}, ${unitCost}, ${totalCost},
              ${data.employeeName}, ${data.recipient}, ${data.note}, ${data.payMethod}, ${data.kind === "staff_buy" ? totalCost : 0},
              ${ledgerId}, ${data.staffLabel ?? data.employeeName})
      returning id::int as id`;

    return { id: pr.id, totalCost };
  });

export const staffDeletePerk = createServerFn({ method: "POST" })
  .validator((i: { token: string; id: number }) => ({
    token: String(i?.token ?? ""),
    id: parsePositiveIntId(i?.id),
  }))
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const { moveStock, resolvePoolSpec } = await import("@/lib/stock.server");
    const sql = await getSql();

    const [row] = await sql<{ item_id: string; qty: number; ledger_id: number | null }>`
      select item_id, qty::int as qty, ledger_id::int as ledger_id from staff_perks where id = ${data.id}`;
    if (!row) return { ok: true };

    const pool = resolvePoolSpec(row.item_id);
    await moveStock(sql, {
      itemId: row.item_id,
      kind: "restore",
      amount: row.qty * pool.factor,
      note: `ลบรายการสิทธิพิเศษ #${data.id}`,
    });
    if (row.ledger_id) {
      await sql`delete from ledger_entries where id = ${row.ledger_id}`;
    }
    await sql`delete from staff_perks where id = ${data.id}`;
    return { ok: true };
  });
