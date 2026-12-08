import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import type { BatchOverviewData, ExpensePocket, FlavorKey, MixerPresetKey } from "@/lib/batch-constants";

function cleanPocket(p?: string | null): ExpensePocket | undefined {
  if (p === "counter_cash" || p === "working_capital" || p === "advance") return p;
  return undefined;
}

export const staffBatchOverview = createServerFn({ method: "POST" })
  .validator((i: { token: string }) => ({ token: String(i?.token ?? "") }))
  .handler(async ({ data }): Promise<BatchOverviewData> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const { listBatchAndWithdrawalOverview } = await import("@/lib/batch.server");
    const sql = await getSql();
    return listBatchAndWithdrawalOverview(sql);
  });

export const staffAdjustPocket = createServerFn({ method: "POST" })
  .validator((i: { token: string; pocket: ExpensePocket; delta: number; note?: string; staffLabel?: string }) => ({
    token: String(i?.token ?? ""),
    pocket: cleanPocket(i?.pocket) ?? "working_capital",
    delta: Math.round(Number(i?.delta) * 100) / 100,
    note: i?.note ? String(i.note).trim().slice(0, 120) : undefined,
    staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) : undefined,
  }))
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const { adjustPocketBalance } = await import("@/lib/batch.server");
    const sql = await getSql();
    return adjustPocketBalance(sql, {
      pocket: data.pocket,
      delta: data.delta,
      note: data.note,
      staff: data.staffLabel,
    });
  });

export const staffClearAdvance = createServerFn({ method: "POST" })
  .validator((i: { token: string; payFromPocket: "counter_cash" | "working_capital"; staffLabel?: string }) => ({
    token: String(i?.token ?? ""),
    payFromPocket: (i?.payFromPocket === "working_capital" ? "working_capital" : "counter_cash") as "counter_cash" | "working_capital",
    staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) : undefined,
  }))
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const { clearAdvanceReimbursements } = await import("@/lib/batch.server");
    const sql = await getSql();
    return clearAdvanceReimbursements(sql, {
      payFromPocket: data.payFromPocket,
      staff: data.staffLabel,
    });
  });

export const staffRecordBoilBatch = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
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
      note?: string;
      staffLabel?: string;
      pocket?: ExpensePocket;
      pocketAmount?: number | null;
      pocket2?: ExpensePocket | null;
      pocket2Amount?: number | null;
    }) => ({
      token: String(i?.token ?? ""),
      flavor: (i?.flavor === "silver" || i?.flavor === "kai" ? i.flavor : "red") as FlavorKey,
      palmSugarQty: Math.max(0, Number(i?.palmSugarQty) || 0),
      dingfongQty: Math.max(0, Number(i?.dingfongQty) || 0),
      syrupFlavor: (i?.syrupFlavor === "red" || i?.syrupFlavor === "silver" || i?.syrupFlavor === "kai"
        ? i.syrupFlavor
        : i?.flavor === "silver" || i?.flavor === "kai"
          ? i.flavor
          : "red") as FlavorKey,
      syrupQty: Math.max(0, Number(i?.syrupQty) || 0),
      syrupUnitCost: Math.max(0, Number(i?.syrupUnitCost ?? 60) || 0),
      iceSackQty: Math.max(0, Number(i?.iceSackQty) || 0),
      leafOtherCost: Math.max(0, Number(i?.leafOtherCost) || 0),
      bottlesYield: Math.max(1, Math.min(5000, Math.round(Number(i?.bottlesYield) || 1))),
      boilMinutes: Math.max(1, Math.min(1440, Math.round(Number(i?.boilMinutes) || 1))),
      addToStock: i?.addToStock !== false,
      logExpense: i?.logExpense === true,
      note: i?.note ? String(i.note).trim().slice(0, 140) : undefined,
      staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) : undefined,
      pocket: cleanPocket(i?.pocket),
      pocketAmount: i?.pocketAmount != null ? Number(i.pocketAmount) : undefined,
      pocket2: cleanPocket(i?.pocket2) ?? null,
      pocket2Amount: i?.pocket2Amount != null ? Number(i.pocket2Amount) : undefined,
    }),
  )
  .handler(async ({ data }) => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const { recordBoilBatch } = await import("@/lib/batch.server");
    const sql = await getSql();
    const batch = await recordBoilBatch(sql, {
      flavor: data.flavor,
      palmSugarQty: data.palmSugarQty,
      dingfongQty: data.dingfongQty,
      syrupFlavor: data.syrupFlavor,
      syrupQty: data.syrupQty,
      syrupUnitCost: data.syrupUnitCost,
      iceSackQty: data.iceSackQty,
      leafOtherCost: data.leafOtherCost,
      bottlesYield: data.bottlesYield,
      boilMinutes: data.boilMinutes,
      addToStock: data.addToStock,
      logExpense: data.logExpense,
      note: data.note,
      staff: data.staffLabel,
      pocket: data.pocket,
      pocketAmount: data.pocketAmount,
      pocket2: data.pocket2,
      pocket2Amount: data.pocket2Amount,
    });
    if (data.addToStock) {
      const { invalidatePublicCaches } = await import("@/lib/bg-task.server");
      invalidatePublicCaches();
    }
    if (process.env.TELEGRAM_BOT_TOKEN?.trim()) {
      const { runInBackground } = await import("@/lib/bg-task.server");
      runInBackground("boil-batch-live-board", async () => {
        const { refreshLiveBoards } = await import("@/lib/telegram.server");
        await refreshLiveBoards();
      });
    }
    return batch;
  });

export const staffDeleteBoilBatch = createServerFn({ method: "POST" })
  .validator((i: { token: string; id: number }) => ({ token: String(i?.token ?? ""), id: Math.floor(Number(i?.id)) }))
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const { ensureBatchAndWithdrawalTables } = await import("@/lib/batch.server");
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);
    await sql`delete from boil_batches where id = ${data.id}`;
    return { ok: true };
  });

export const staffRecordWithdrawal = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      employeeName: string;
      amount: number;
      note?: string;
      staffLabel?: string;
      pocket?: ExpensePocket;
      pocketAmount?: number | null;
      pocket2?: ExpensePocket | null;
      pocket2Amount?: number | null;
    }) => ({
      token: String(i?.token ?? ""),
      employeeName: String(i?.employeeName ?? "").trim().slice(0, 40),
      amount: Math.round(Number(i?.amount) * 100) / 100,
      note: i?.note ? String(i.note).trim().slice(0, 100) : undefined,
      staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) : undefined,
      pocket: cleanPocket(i?.pocket),
      pocketAmount: i?.pocketAmount != null ? Number(i.pocketAmount) : undefined,
      pocket2: cleanPocket(i?.pocket2) ?? null,
      pocket2Amount: i?.pocket2Amount != null ? Number(i.pocket2Amount) : undefined,
    }),
  )
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    if (!data.employeeName) throw new Error("กรุณาระบุชื่อพนักงานที่เบิก");
    const { recordStaffWithdrawal } = await import("@/lib/batch.server");
    const sql = await getSql();
    const res = await recordStaffWithdrawal(sql, {
      employeeName: data.employeeName,
      amount: data.amount,
      note: data.note,
      staff: data.staffLabel,
      pocket: data.pocket,
      pocketAmount: data.pocketAmount,
      pocket2: data.pocket2,
      pocket2Amount: data.pocket2Amount,
      autoSplit: false,
    });
    if (process.env.TELEGRAM_BOT_TOKEN?.trim()) {
      const { runInBackground } = await import("@/lib/bg-task.server");
      runInBackground("withdrawal-live-board", async () => {
        const { refreshLiveBoards } = await import("@/lib/telegram.server");
        await refreshLiveBoards();
      });
    }
    return res;
  });

export const staffDeleteWithdrawal = createServerFn({ method: "POST" })
  .validator((i: { token: string; id: number }) => ({ token: String(i?.token ?? ""), id: Math.floor(Number(i?.id)) }))
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const { ensureBatchAndWithdrawalTables } = await import("@/lib/batch.server");
    const sql = await getSql();
    await ensureBatchAndWithdrawalTables(sql);
    const [row] = await sql<{ ledger_id: number | null }>`delete from staff_withdrawals where id = ${data.id} returning ledger_id::int as ledger_id`;
    if (row?.ledger_id) {
      await sql`delete from ledger_entries where id = ${row.ledger_id}`;
    }
    if (process.env.TELEGRAM_BOT_TOKEN?.trim()) {
      const { runInBackground } = await import("@/lib/bg-task.server");
      runInBackground("delete-withdrawal-live-board", async () => {
        const { refreshLiveBoards } = await import("@/lib/telegram.server");
        await refreshLiveBoards();
      });
    }
    return { ok: true };
  });

export const staffQuickMixerExpense = createServerFn({ method: "POST" })
  .validator(
    (i: {
      token: string;
      presetKey: MixerPresetKey;
      qty: number;
      customUnitPrice?: number;
      note?: string;
      staffLabel?: string;
      pocket?: ExpensePocket;
      pocketAmount?: number | null;
      pocket2?: ExpensePocket | null;
      pocket2Amount?: number | null;
    }) => ({
      token: String(i?.token ?? ""),
      presetKey: String(i?.presetKey ?? "") as MixerPresetKey,
      qty: Math.max(1, Math.min(500, Math.round(Number(i?.qty) || 1))),
      customUnitPrice: i?.customUnitPrice != null && Number(i.customUnitPrice) > 0 ? Number(i.customUnitPrice) : undefined,
      note: i?.note ? String(i.note).trim().slice(0, 80) : undefined,
      staffLabel: i?.staffLabel ? String(i.staffLabel).trim().slice(0, 40) : undefined,
      pocket: cleanPocket(i?.pocket),
      pocketAmount: i?.pocketAmount != null ? Number(i.pocketAmount) : undefined,
      pocket2: cleanPocket(i?.pocket2) ?? null,
      pocket2Amount: i?.pocket2Amount != null ? Number(i.pocket2Amount) : undefined,
    }),
  )
  .handler(async ({ data }) => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const { recordMixerPresetExpense } = await import("@/lib/batch.server");
    const sql = await getSql();
    const res = await recordMixerPresetExpense(sql, {
      presetKey: data.presetKey,
      qty: data.qty,
      customUnitPrice: data.customUnitPrice,
      note: data.note,
      staff: data.staffLabel,
      pocket: data.pocket,
      pocketAmount: data.pocketAmount,
      pocket2: data.pocket2,
      pocket2Amount: data.pocket2Amount,
      autoSplit: false,
    });
    if (process.env.TELEGRAM_BOT_TOKEN?.trim()) {
      const { runInBackground } = await import("@/lib/bg-task.server");
      runInBackground("quick-mixer-live-board", async () => {
        const { refreshLiveBoards } = await import("@/lib/telegram.server");
        await refreshLiveBoards();
      });
    }
    return res;
  });
