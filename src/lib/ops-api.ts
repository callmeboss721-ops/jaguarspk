import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "./auth/middleware.ts";
import { getSql, withTransaction, type Sql } from "./db.ts";
import { MENU, type MenuCat, type MenuItem } from "./catalog.ts";
import type { PosMemberSnapshot } from "./loyalty-api.ts";
import { resolveProductUnitMeta } from "./sales-analysis.ts";
import { isCategoryGroup, resolveCashMovementKind } from "./category-normalization.ts";
import { classifyPaymentChannel, expectedShiftCloseCash } from "./sales-totals.ts";
import {
  clampInactiveDays,
  normalizeHeatmapRange,
  type HeatmapCell,
  type HeatmapDaypart,
  type HeatmapDaypartId,
  type HeatmapMetric,
  type HeatmapRange,
  type PeakHeatmapData,
  type PeakWindowInsight,
  type VipRadarMember,
  type VipRadarSegment,
  type VipRetentionRadarData,
} from "./analytics-helpers.ts";
import {
  buildPosOrderNote,
  MAX_ORDER_MONEY,
  parseOptionalPosAmount,
  parseRequiredOrderTotal,
  parseStrictFiniteInt,
  validateOrderInput,
} from "./ops-validators.ts";
import { resolvePublicOrderItems, type PublicMenuOverride } from "./public-order.ts";
import {
  DEFAULT_STOREFRONT_VISIBILITY,
  normalizeStorefrontVisibility,
  parseStorefrontVisibilityJson,
  type StorefrontVisibilityConfig,
} from "./storefront-visibility.ts";

export type {
  HeatmapCell,
  HeatmapDaypart,
  HeatmapDaypartId,
  HeatmapMetric,
  HeatmapRange,
  PeakHeatmapData,
  PeakWindowInsight,
  PosMemberSnapshot,
  VipRadarMember,
  VipRadarSegment,
  VipRetentionRadarData,
};

export type OrderStatus = "received" | "delivering" | "delivered" | "cancelled";

export type OrderLine = {
  id: string;
  name: string;
  qty: number;
  price: number;
};

export type OrderView = {
  id: number;
  orderCode: string;
  items: OrderLine[];
  total: number;
  status: OrderStatus;
  area: string | null;
  note: string | null;
  staffLabel: string | null;
  createdAt: string;
  updatedAt: string;
  vipTag: string | null;
};

export type MenuOverride = MenuItem & {
  inStock: boolean;
  isDeleted?: boolean;
  updatedAt?: string;
};

export type StaffDashboardData = {
  todayStamps: number;
  todayRedeems: number;
  totalMembers: number;
  activeOrders: number;
  todayDelivered: number;
  todayRevenue: number;
  topMembers: {
    memberCode: string;
    totalStamps: number;
    kratomPoints: number;
    cannabisPoints: number;
    lastAt: string | null;
  }[];
  recentEvents: {
    id: number;
    memberCode: string;
    kind: string;
    action: string;
    delta: number;
    pointsAfter: number;
    staffLabel: string | null;
    createdAt: string;
  }[];
  weeklyBars: {
    day: string;
    full: string;
    orders: number;
    stamps: number;
    revenue: number;
  }[];
};

const ORDER_ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newOrderCode() {
  let code = "SPK-";
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  for (const b of bytes) code += ORDER_ALPHA[b % ORDER_ALPHA.length];
  return code;
}

export function parseOrderCode(input: string): string | null {
  const raw = input.trim().toUpperCase();
  const m = raw.match(/SPK-?([A-Z0-9]{4})/);
  if (m) return `SPK-${m[1]}`;
  const bare = raw.replace(/[^A-Z0-9]/g, "");
  if (/^[A-Z0-9]{4}$/.test(bare)) return `SPK-${bare}`;
  return null;
}

type OrderRow = {
  id: number;
  order_code: string;
  items_json: string;
  total: number;
  status: OrderStatus;
  area: string | null;
  note: string | null;
  staff_label: string | null;
  created_at: string;
  updated_at: string;
  vip_tag?: string | null;
};

type OrderUpdateRow = OrderRow & {
  prev_status: string;
  prev_items_json: string;
};

function toOrderView(r: OrderRow): OrderView {
  let items: OrderLine[] = [];
  try {
    const parsed = JSON.parse(r.items_json);
    if (Array.isArray(parsed)) items = parsed;
  } catch {
    items = [];
  }
  return {
    id: r.id,
    orderCode: r.order_code,
    items,
    total: r.total,
    status: r.status,
    area: r.area,
    note: r.note,
    staffLabel: r.staff_label,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    vipTag: r.vip_tag ?? null,
  };
}

// Order input validation is implemented in pure `./ops-validators.ts` (`validateOrderInput`).

/** Stock deduction + background Telegram/Messenger alerts after an order lands. Never fails the order. */
async function afterOrderCreated(
  sql: Sql,
  items: OrderLine[],
  code: string,
  total: number,
  area: string | null,
  notify: boolean,
) {
  try {
    const { deductForOrder } = await import("./stock.server.ts");
    const { invalidatePublicCaches, runInBackground } = await import("./bg-task.server.ts");
    const low = await deductForOrder(sql, items, code);
    invalidatePublicCaches();

    runInBackground("after-order-created-notify", async () => {
      const { notifyNewOrder, notifyLowStock, refreshLiveBoards, telegramActive } = await import(
        "./telegram.server.ts"
      );
      const hasBot = (await telegramActive(sql)) || Boolean(process.env.FB_PAGE_ACCESS_TOKEN?.trim());
      if (!hasBot) return;
      await Promise.all([
        notify ? notifyNewOrder({ code, total, items, area }) : Promise.resolve(),
        low.length > 0 ? notifyLowStock(low) : Promise.resolve(),
      ]);
      await refreshLiveBoards();
    });
  } catch (e) {
    console.error("afterOrderCreated", e);
  }
}

/**
 * Symmetrically restores stock on non-cancelled -> cancelled transitions and re-deducts stock
 * on cancelled -> active transitions so reopening and re-cancelling never creates phantom stock.
 */
async function syncOrderStockOnStatusChange(
  sql: Sql,
  prevStatus: string | undefined,
  nextStatus: OrderStatus,
  rawItemsJson: unknown,
  orderCode: string,
  staffLabel: string | null,
): Promise<void> {
  if (!prevStatus || prevStatus === nextStatus) return;
  const shouldRestore = prevStatus !== "cancelled" && nextStatus === "cancelled";
  const shouldRededuct = prevStatus === "cancelled" && nextStatus !== "cancelled";
  if (!shouldRestore && !shouldRededuct) return;

  try {
    const parsed: unknown = typeof rawItemsJson === "string" ? JSON.parse(rawItemsJson) : rawItemsJson;
    if (!Array.isArray(parsed)) return;
    const { deductForOrder } = await import("./stock.server.ts");
    const { invalidatePublicCaches, runInBackground } = await import("./bg-task.server.ts");
    const low = await deductForOrder(sql, parsed as OrderLine[], orderCode, staffLabel, shouldRestore);
    invalidatePublicCaches();
    if (shouldRededuct && low.length > 0) {
      runInBackground("status-rededuct-low-stock", async () => {
        const { notifyLowStock, telegramActive } = await import("./telegram.server.ts");
        if (await telegramActive(sql)) await notifyLowStock(low);
      });
    }
  } catch (e) {
    console.error(shouldRestore ? "restore stock" : "rededuct stock", e);
    // Rethrow so the surrounding transaction rolls back the order status change too.
    throw e;
  }
}

async function insertOrder(
  sql: Sql,
  userId: string | null,
  data: {
    items: OrderLine[];
    total: number;
    area: string | null;
    note: string | null;
    promoCode?: string | null;
    referralCode?: string | null;
    deliveryPin?: {
      lat: number;
      lng: number;
      distanceKm: number | null;
      etaMinutes: number | null;
      label: string | null;
    } | null;
  },
): Promise<OrderView> {
  const subtotal = data.total;
  let finalTotal = subtotal;
  let appliedPromoCode: string | null = null;
  const noteSegments: string[] = [];
  if (data.note) noteSegments.push(data.note);

  if (data.promoCode) {
    const { evaluatePromoCodeInDb } = await import("./marketing-api.ts");
    const promo = await evaluatePromoCodeInDb(sql, data.promoCode, subtotal);
    if (promo.valid && promo.discountThb > 0) {
      finalTotal = Math.max(0, subtotal - promo.discountThb);
      appliedPromoCode = promo.code;
      noteSegments.push(`โค้ด ${promo.code} -฿${promo.discountThb}`);
    }
  }

  if (data.deliveryPin) {
    const pin = data.deliveryPin;
    const pinSummary = [
      pin.label ? pin.label : null,
      pin.distanceKm ? `${pin.distanceKm}กม.` : null,
      pin.etaMinutes ? `~${pin.etaMinutes}น.` : null,
      `https://maps.google.com/?q=${pin.lat},${pin.lng}`,
    ]
      .filter(Boolean)
      .join(" ");
    noteSegments.push(`หมุดส่ง: ${pinSummary}`);
  }

  if (data.referralCode) {
    noteSegments.push(`เพื่อนชวน: ${data.referralCode}`);
  }

  const finalNote = noteSegments.join(" · ").slice(0, 260) || null;
  const itemsJson = JSON.stringify(data.items);

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newOrderCode();
    const rows = await sql<OrderRow>`
      insert into orders (order_code, user_id, items_json, total, status, area, note)
      values (${code}, ${userId}, ${itemsJson}, ${finalTotal}, 'received', ${data.area}, ${finalNote})
      on conflict (order_code) do nothing
      returning id, order_code, items_json, total, status, area, note, staff_label,
                created_at::text as created_at, updated_at::text as updated_at`;
    if (rows[0]) {
      if (appliedPromoCode) {
        await sql`
          update promo_codes
          set used_count = used_count + 1, updated_at = now()
          where code = ${appliedPromoCode}`.catch(() => {});
      }
      if (data.referralCode) {
        const { ensureMarketingTables } = await import("./marketing-api.ts");
        await ensureMarketingTables(sql)
          .then(() =>
            sql`
              insert into referral_events (referrer_code, order_code, subtotal)
              values (${data.referralCode!}, ${rows[0].order_code}, ${subtotal})
              on conflict (order_code) do nothing`,
          )
          .catch(() => {});
      }
      await afterOrderCreated(sql, data.items, rows[0].order_code, finalTotal, data.area, true);
      return toOrderView(rows[0]);
    }
  }
  throw new Error("สร้างรหัสออเดอร์ไม่สำเร็จ ลองใหม่อีกครั้ง");
}

// ── Customer / Public Order Tracking ─────────────────────────────────────

async function resolveOrderAgainstLiveMenu(sql: Sql, items: OrderLine[]) {
  await ensureMenuCustomSchema(sql);
  const overrides = await sql<PublicMenuOverride>`
    select id, name, price, cat, image, coalesce(is_deleted, false) as "isDeleted"
    from menu_items_custom
    where id = any(${items.map((item) => item.id)})`;
  return resolvePublicOrderItems(items, overrides);
}

export const createGuestOrder = createServerFn({ method: "POST" })
  .validator(validateOrderInput)
  .handler(async ({ data }): Promise<OrderView> => {
    const sql = await getSql();
    const trusted = await resolveOrderAgainstLiveMenu(sql, data.items);
    return insertOrder(sql, null, { ...data, ...trusted });
  });

export const createMemberOrder = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(validateOrderInput)
  .handler(async ({ context, data }): Promise<OrderView> => {
    const sql = await getSql();
    const trusted = await resolveOrderAgainstLiveMenu(sql, data.items);
    return insertOrder(sql, context.userId, { ...data, ...trusted });
  });

export const trackOrder = createServerFn({ method: "POST" })
  .validator((input: { code: string }) => ({ code: parseOrderCode(String(input?.code ?? "")) }))
  .handler(async ({ data }): Promise<OrderView> => {
    if (!data.code) throw new Error("รหัสออเดอร์ไม่ถูกต้อง (รูปแบบ SPK-XXXX)");
    const sql = await getSql();
    const rows = await sql<OrderRow>`
      select id, order_code, items_json, total, status, area, note, staff_label,
             created_at::text as created_at, updated_at::text as updated_at
      from orders where order_code = ${data.code}`;
    if (!rows[0]) throw new Error(`ไม่พบออเดอร์ ${data.code}`);
    return toOrderView(rows[0]);
  });

export const getMyOrders = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<OrderView[]> => {
    const sql = await getSql();
    const rows = await sql<OrderRow>`
      select id, order_code, items_json, total, status, area, note, staff_label,
             created_at::text as created_at, updated_at::text as updated_at
      from orders where user_id = ${context.userId}
      order by created_at desc, id desc limit 10`;
    return rows.map(toOrderView);
  });

// ── Staff Orders ─────────────────────────────────────────────────────────

export const staffListOrders = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => ({ token: String(input?.token ?? "") }))
  .handler(async ({ data }): Promise<OrderView[]> => {
    const { assertStaff } = await import("./staff.server.ts");
    assertStaff(data.token);
    const sql = await getSql();
    const rows = await sql<OrderRow>`
      select o.id, o.order_code, o.items_json, o.total, o.status, o.area, o.note, o.staff_label,
             o.created_at::text as created_at, o.updated_at::text as updated_at, m.vip_tag
      from orders o
      left join members m on m.user_id = o.user_id
      order by
        case o.status when 'received' then 0 when 'delivering' then 1 when 'delivered' then 2 else 3 end,
        o.created_at desc, o.id desc
      limit 40`;
    return rows.map(toOrderView);
  });

/** Latest orders by creation time, independent of the order board's status sort. */
export const staffRecentOrders = createServerFn({ method: "POST" })
  .validator((input: { token: string; limit?: number }) => ({
    token: String(input?.token ?? ""),
    limit: Math.min(12, Math.max(1, Math.floor(Number(input?.limit ?? 6)) || 6)),
  }))
  .handler(async ({ data }): Promise<OrderView[]> => {
    const { assertStaff } = await import("./staff.server.ts");
    assertStaff(data.token);
    const sql = await getSql();
    const rows = await sql<OrderRow>`
      select o.id, o.order_code, o.items_json, o.total, o.status, o.area, o.note, o.staff_label,
             o.created_at::text as created_at, o.updated_at::text as updated_at, m.vip_tag
      from orders o
      left join members m on m.user_id = o.user_id
      order by o.created_at desc, o.id desc
      limit ${data.limit}`;
    return rows.map(toOrderView);
  });

export const staffUpdateOrderStatus = createServerFn({ method: "POST" })
  .validator((input: { token: string; orderCode: string; status: OrderStatus; staffLabel?: string }) => {
    const status = input?.status;
    if (status !== "received" && status !== "delivering" && status !== "delivered" && status !== "cancelled") {
      throw new Error("สถานะไม่ถูกต้อง");
    }
    return {
      token: String(input?.token ?? ""),
      orderCode: parseOrderCode(String(input?.orderCode ?? "")),
      status,
      staffLabel: String(input?.staffLabel ?? "").trim().slice(0, 40) || null,
    };
  })
  .handler(async ({ data }): Promise<OrderView> => {
    const { assertStaff } = await import("./staff.server.ts");
    assertStaff(data.token);
    if (!data.orderCode) throw new Error("รหัสออเดอร์ไม่ถูกต้อง");
    const orderCode = data.orderCode;
    const sql = await getSql();
    // Order status + stock restore/re-deduct commit atomically: any failure rolls back both.
    const rows = await withTransaction(sql, async (tx) => {
      const updated = await tx<OrderUpdateRow>`
        with prev as (
          select id, status as prev_status, items_json as prev_items_json
          from orders
          where order_code = ${orderCode}
          for update
        )
        update orders o
        set status = ${data.status},
            staff_label = coalesce(${data.staffLabel}, o.staff_label),
            updated_at = now()
        from prev
        where o.id = prev.id
        returning o.id, o.order_code, o.items_json, o.total, o.status, o.area, o.note, o.staff_label,
                  o.created_at::text as created_at, o.updated_at::text as updated_at,
                  prev.prev_status, prev.prev_items_json`;
      if (!updated[0]) throw new Error(`ไม่พบออเดอร์ ${orderCode}`);
      await syncOrderStockOnStatusChange(
        tx,
        updated[0].prev_status,
        updated[0].status,
        updated[0].prev_items_json,
        orderCode,
        data.staffLabel,
      );
      return updated;
    });
    const { invalidatePublicCaches, runInBackground } = await import("./bg-task.server.ts");
    invalidatePublicCaches();
    if (process.env.TELEGRAM_BOT_TOKEN?.trim()) {
      runInBackground("order-status-live-board", async () => {
        const { refreshLiveBoards } = await import("./telegram.server.ts");
        await refreshLiveBoards();
      });
    }
    return toOrderView(rows[0]);
  });

export type PosPaymentMethod = "cash" | "qr";

export type PosSaleResult = OrderView & {
  paymentMethod: PosPaymentMethod;
  cashReceived: number;
  changeDue: number;
  listTotal: number;
  discount: number;
  memberSnapshot: PosMemberSnapshot | null;
  kratomEarned?: number;
  cannabisEarned?: number;
};

export const staffCreatePosSale = createServerFn({ method: "POST" })
  .validator(
    (input: {
      token: string;
      items: OrderLine[];
      paymentMethod: PosPaymentMethod;
      actualTotal?: number;
      cashReceived?: number;
      memberCode?: string;
      staffLabel?: string;
      note?: string;
    }) => {
      const paymentMethod = input?.paymentMethod;
      if (paymentMethod !== "cash" && paymentMethod !== "qr") throw new Error("วิธีชำระเงินไม่ถูกต้อง");
      const validated = validateOrderInput({
        items: input?.items ?? [],
        area: paymentMethod === "cash" ? "เคาน์เตอร์ · เงินสด" : "เคาน์เตอร์ · โอน/QR",
        note: input?.note,
      });
      const listTotal = validated.total;
      const finalTotal = parseOptionalPosAmount(input?.actualTotal, listTotal, "ยอดเงินไม่ถูกต้อง");
      const discount = Math.max(0, listTotal - finalTotal);
      const parsedCash = parseOptionalPosAmount(input?.cashReceived, finalTotal, "ยอดรับเงินสดไม่ถูกต้อง");
      const cashReceived = paymentMethod === "cash" ? parsedCash : finalTotal;
      const memberCode = String(input?.memberCode ?? "").trim().slice(0, 64) || null;
      const staffLabel = String(input?.staffLabel ?? "").trim().slice(0, 40) || null;
      const diffNote = finalTotal !== listTotal ? `ราคาป้าย ฿${listTotal} → รับจริง ฿${finalTotal}` : null;
      return {
        token: String(input?.token ?? ""),
        items: validated.items,
        area: validated.area,
        baseNote: validated.note,
        diffNote,
        total: finalTotal,
        listTotal,
        discount,
        memberCode,
        paymentMethod,
        cashReceived,
        changeDue: paymentMethod === "cash" ? Math.max(0, cashReceived - finalTotal) : 0,
        staffLabel,
      };
    },
  )
  .handler(async ({ data }): Promise<PosSaleResult> => {
    const { assertStaff } = await import("./staff.server.ts");
    const role = assertStaff(data.token);
    const effectiveStaffLabel = data.staffLabel || (role === "owner" ? "เจ้าของร้าน" : "พนักงานกะ");
    const sql = await getSql();

    let memberSnapshot: PosMemberSnapshot | null = null;
    if (data.memberCode) {
      try {
        const { resolveOrCreatePosMemberSnapshot } = await import("./member-ops.server.ts");
        memberSnapshot = await resolveOrCreatePosMemberSnapshot(sql, data.memberCode, effectiveStaffLabel);
      } catch {
        memberSnapshot = null;
      }
    }

    const finalNote = buildPosOrderNote({
      baseNote: data.baseNote,
      diffNote: data.diffNote,
      rawMemberCode: data.memberCode,
      memberSnapshot,
    });

    const itemsJson = JSON.stringify(data.items);
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = newOrderCode();
      const rows = await sql<OrderRow>`
        insert into orders (order_code, user_id, items_json, total, status, area, note, staff_label)
        values (${code}, ${memberSnapshot?.userId ?? null}, ${itemsJson}, ${data.total}, 'delivered', ${data.area}, ${finalNote}, ${effectiveStaffLabel})
        on conflict (order_code) do nothing
        returning id, order_code, items_json, total, status, area, note, staff_label,
                  created_at::text as created_at, updated_at::text as updated_at`;
      if (rows[0]) {
        let kratomEarned = 0;
        let cannabisEarned = 0;
        if (memberSnapshot) {
          try {
            const { applyPosAutoStampsInDb } = await import("./member-ops.server.ts");
            const stamped = await applyPosAutoStampsInDb(sql, {
              userId: memberSnapshot.userId,
              items: data.items,
              actualTotal: data.total,
              orderCode: rows[0].order_code,
              staffLabel: effectiveStaffLabel,
            });
            kratomEarned = stamped.kratomEarned;
            cannabisEarned = stamped.cannabisEarned;
            memberSnapshot = {
              ...memberSnapshot,
              kratomPoints: stamped.kratomPoints,
              cannabisPoints: stamped.cannabisPoints,
            };
          } catch (e) {
            console.error("applyPosAutoStampsInDb", e);
          }
        }
        await afterOrderCreated(sql, data.items, rows[0].order_code, data.total, data.area, false);
        const { runInBackground } = await import("./bg-task.server.ts");
        const snapForTg = memberSnapshot;
        const orderCodeForTg = rows[0].order_code;
        runInBackground("pos-sale-telegram-sync", async () => {
          const { notifyPosSaleToTelegram } = await import("./telegram.server.ts");
          await notifyPosSaleToTelegram({
            orderCode: orderCodeForTg,
            total: data.total,
            paymentMethod: data.paymentMethod,
            items: data.items,
            staffLabel: effectiveStaffLabel,
            memberName: snapForTg?.displayName ?? null,
            kratomEarned,
            cannabisEarned,
            note: finalNote,
          });
        });
        return {
          ...toOrderView(rows[0]),
          paymentMethod: data.paymentMethod,
          cashReceived: data.cashReceived,
          changeDue: data.changeDue,
          listTotal: data.listTotal,
          discount: data.discount,
          memberSnapshot,
          kratomEarned,
          cannabisEarned,
        };
      }
    }
    throw new Error("บันทึกการขายไม่สำเร็จ ลองใหม่อีกครั้ง");
  });

export const staffUpdateOrder = createServerFn({ method: "POST" })
  .validator(
    (input: {
      token: string;
      orderCode: string;
      total: number;
      area?: string | null;
      note?: string | null;
      status?: OrderStatus;
      staffLabel?: string;
    }) => {
      const code = parseOrderCode(String(input?.orderCode ?? ""));
      if (!code) throw new Error("รหัสออเดอร์ไม่ถูกต้อง");
      const total = parseRequiredOrderTotal(input?.total);
      const st = input?.status;
      const validStatus =
        st === "received" || st === "delivering" || st === "delivered" || st === "cancelled" ? st : undefined;
      return {
        token: String(input?.token ?? ""),
        orderCode: code,
        total,
        area: input?.area == null ? null : String(input.area).trim().slice(0, 80) || null,
        note: input?.note == null ? null : String(input.note).trim().slice(0, 160) || null,
        status: validStatus,
        staffLabel: String(input?.staffLabel ?? "").trim().slice(0, 40) || null,
      };
    },
  )
  .handler(async ({ data }): Promise<OrderView> => {
    const { assertOwner } = await import("./staff.server.ts");
    assertOwner(data.token);
    const sql = await getSql();
    // Order edit + stock sync commit atomically: any failure rolls back both.
    const rows = await withTransaction(sql, async (tx) => {
      const updated = await tx<OrderUpdateRow>`
        with prev as (
          select id, status as prev_status, items_json as prev_items_json
          from orders
          where order_code = ${data.orderCode}
          for update
        )
        update orders o
        set total = ${data.total},
            area = ${data.area},
            note = ${data.note},
            status = coalesce(${data.status ?? null}::text, o.status),
            staff_label = coalesce(${data.staffLabel}, o.staff_label),
            updated_at = now()
        from prev
        where o.id = prev.id
        returning o.id, o.order_code, o.items_json, o.total, o.status, o.area, o.note, o.staff_label,
                  o.created_at::text as created_at, o.updated_at::text as updated_at,
                  prev.prev_status, prev.prev_items_json`;
      if (!updated[0]) throw new Error(`ไม่พบออเดอร์ ${data.orderCode}`);
      await syncOrderStockOnStatusChange(
        tx,
        updated[0].prev_status,
        updated[0].status,
        updated[0].prev_items_json,
        data.orderCode,
        data.staffLabel,
      );
      return updated;
    });
    const { invalidatePublicCaches, runInBackground } = await import("./bg-task.server.ts");
    invalidatePublicCaches();
    if (process.env.TELEGRAM_BOT_TOKEN?.trim()) {
      runInBackground("order-edit-live-board", async () => {
        const { refreshLiveBoards } = await import("./telegram.server.ts");
        await refreshLiveBoards();
      });
    }
    return toOrderView(rows[0]);
  });

// ── Staff & Owner Dashboard (Read-allowed for both; mutations remain Owner-only) ──

export const staffDashboard = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => ({ token: String(input?.token ?? "") }))
  .handler(async ({ data }): Promise<StaffDashboardData> => {
    const { assertStaff } = await import("./staff.server.ts");
    assertStaff(data.token);
    const [sql, { countUnifiedMembersInDb, ensureMemberCrmCols }] = await Promise.all([
      getSql(),
      import("./member-ops.server.ts"),
    ]);
    await ensureMemberCrmCols(sql);

    // Run all 7 independent dashboard queries in parallel (1 network roundtrip instead of 7!)
    const [
      [stampSummary],
      totalMembersCount,
      [orderSummary],
      topRows,
      recentRows,
      weekOrderRows,
      weekStampRows,
    ] = await Promise.all([
      sql<{ stamps: string; redeems: string }>`
        select
          coalesce(sum(case when action = 'stamp' then delta else 0 end), 0)::text as stamps,
          coalesce(sum(case when action = 'redeem' then 1 else 0 end), 0)::text as redeems
        from stamp_events
        where created_at >= date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok'`,
      countUnifiedMembersInDb(sql),
      sql<{ active: string; delivered: string; revenue: string }>`
        select
          coalesce(sum(case when status in ('received', 'delivering') then 1 else 0 end), 0)::text as active,
          coalesce(sum(case when status = 'delivered' and created_at >= date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok' then 1 else 0 end), 0)::text as delivered,
          coalesce(sum(case when status != 'cancelled' and created_at >= date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok' then total else 0 end), 0)::text as revenue
        from orders`,
      sql<{
        member_label: string;
        lookup_key: string;
        total_stamps: string;
        kratom_pts: string;
        cannabis_pts: string;
        last_at: string | null;
      }>`
        select
          coalesce(
            nullif(trim(u.name), ''),
            case when u.email like '%@member.jaguarspk.app' then split_part(u.email, '@', 1) else null end,
            m.member_code
          ) as member_label,
          coalesce(
            case when u.email like '%@member.jaguarspk.app' then split_part(u.email, '@', 1) else null end,
            nullif(trim(u.name), ''),
            m.member_code
          ) as lookup_key,
          coalesce((select sum(e.delta) from stamp_events e where e.user_id = m.user_id and e.action = 'stamp'), 0)::text as total_stamps,
          coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'kratom'), 0)::text as kratom_pts,
          coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'cannabis'), 0)::text as cannabis_pts,
          (select max(e.created_at)::text from stamp_events e where e.user_id = m.user_id) as last_at
        from members m
        left join "user" u on u.id = m.user_id
        order by coalesce((select sum(e.delta) from stamp_events e where e.user_id = m.user_id and e.action = 'stamp'), 0) desc, m.created_at desc
        limit 10`,
      sql<{
        id: number;
        member_label: string;
        kind: string;
        action: string;
        delta: number;
        points_after: number;
        staff_label: string | null;
        created_at: string;
      }>`
        select
          e.id,
          coalesce(
            nullif(trim(u.name), ''),
            case when u.email like '%@member.jaguarspk.app' then split_part(u.email, '@', 1) else null end,
            m.member_code
          ) as member_label,
          e.kind,
          e.action,
          e.delta,
          e.points_after,
          e.staff_label,
          e.created_at::text as created_at
        from stamp_events e
        join members m on m.user_id = e.user_id
        left join "user" u on u.id = e.user_id
        order by e.created_at desc, e.id desc
        limit 12`,
      sql<{ d: string; cnt: string; rev: string }>`
        select
          to_char(created_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD') as d,
          count(*)::text as cnt,
          coalesce(sum(total), 0)::text as rev
        from orders
        where status != 'cancelled'
          and created_at >= (date_trunc('day', now() at time zone 'Asia/Bangkok') - interval '6 days') at time zone 'Asia/Bangkok'
        group by 1`,
      sql<{ d: string; cnt: string }>`
        select
          to_char(created_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD') as d,
          coalesce(sum(delta), 0)::text as cnt
        from stamp_events
        where action = 'stamp'
          and created_at >= (date_trunc('day', now() at time zone 'Asia/Bangkok') - interval '6 days') at time zone 'Asia/Bangkok'
        group by 1`,
    ]);

    const orderByDay = new Map(weekOrderRows.map((r) => [r.d, { cnt: Number(r.cnt), rev: Number(r.rev) }]));
    const stampByDay = new Map(weekStampRows.map((r) => [r.d, Number(r.cnt)]));
    const shortFmt = new Intl.DateTimeFormat("th-TH", { weekday: "narrow", timeZone: "Asia/Bangkok" });
    const fullFmt = new Intl.DateTimeFormat("th-TH", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Bangkok" });
    const isoFmt = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Bangkok" });
    const weeklyBars = Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(Date.now() - (6 - i) * 86_400_000);
      const key = isoFmt.format(dt);
      const o = orderByDay.get(key) ?? { cnt: 0, rev: 0 };
      const s = stampByDay.get(key) ?? 0;
      return {
        day: shortFmt.format(dt),
        full: fullFmt.format(dt),
        orders: o.cnt,
        stamps: s,
        revenue: o.rev,
      };
    });

    return {
      todayStamps: Number(stampSummary?.stamps ?? 0),
      todayRedeems: Number(stampSummary?.redeems ?? 0),
      totalMembers: totalMembersCount,
      activeOrders: Number(orderSummary?.active ?? 0),
      todayDelivered: Number(orderSummary?.delivered ?? 0),
      todayRevenue: Number(orderSummary?.revenue ?? 0),
      topMembers: topRows.map((r) => ({
        memberCode: r.member_label,
        totalStamps: Number(r.total_stamps),
        kratomPoints: Number(r.kratom_pts),
        cannabisPoints: Number(r.cannabis_pts),
        lastAt: r.last_at,
      })),
      recentEvents: recentRows.map((r) => ({
        id: r.id,
        memberCode: r.member_label,
        kind: r.kind,
        action: r.action,
        delta: r.delta,
        pointsAfter: r.points_after,
        staffLabel: r.staff_label,
        createdAt: r.created_at,
      })),
      weeklyBars,
    };
  });

// ── Incoming Order Trend ─────────────────────────────────────────────────

export type OrderTrendPoint = {
  day: string;
  full: string;
  orders: number;
  revenue: number;
};

/** Daily incoming-order counts (cancelled excluded) for the dashboard trend chart. */
export const staffOrderTrend = createServerFn({ method: "POST" })
  .validator((input: { token: string; days?: number }) => ({
    token: String(input?.token ?? ""),
    days: Math.min(30, Math.max(7, Math.floor(Number(input?.days ?? 14)) || 14)),
  }))
  .handler(async ({ data }): Promise<OrderTrendPoint[]> => {
    const { assertStaff } = await import("./staff.server.ts");
    assertStaff(data.token);
    const sql = await getSql();
    const rows = await sql<{ d: string; cnt: string; rev: string }>`
      select
        to_char(created_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD') as d,
        count(*)::text as cnt,
        coalesce(sum(total), 0)::text as rev
      from orders
      where status != 'cancelled'
        and created_at >= (date_trunc('day', now() at time zone 'Asia/Bangkok') - make_interval(days => ${data.days - 1})) at time zone 'Asia/Bangkok'
      group by 1`;

    const byDay = new Map(rows.map((r) => [r.d, { cnt: Number(r.cnt), rev: Number(r.rev) }]));
    const shortFmt = new Intl.DateTimeFormat("th-TH", { day: "numeric", timeZone: "Asia/Bangkok" });
    const fullFmt = new Intl.DateTimeFormat("th-TH", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "Asia/Bangkok",
    });
    const isoFmt = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Bangkok" });
    return Array.from({ length: data.days }, (_, i) => {
      const dt = new Date(Date.now() - (data.days - 1 - i) * 86_400_000);
      const o = byDay.get(isoFmt.format(dt)) ?? { cnt: 0, rev: 0 };
      return { day: shortFmt.format(dt), full: fullFmt.format(dt), orders: o.cnt, revenue: o.rev };
    });
  });

// ── Sales Growth Analytics: VIP Retention Radar & 7x24 Peak Hour Heatmap ─

/** Real-data VIP Retention Radar: ready (10/10), almost (7-9/10), and at-risk lapsed VIPs. */
export const staffVipRetentionRadar = createServerFn({ method: "POST" })
  .validator((input: { token: string; inactiveDays?: number }) => ({
    token: String(input?.token ?? ""),
    inactiveDays: clampInactiveDays(input?.inactiveDays),
  }))
  .handler(async ({ data }): Promise<VipRetentionRadarData> => {
    const { assertStaff } = await import("./staff.server.ts");
    assertStaff(data.token);
    const sql = await getSql();
    const { queryVipRetentionRadarInDb } = await import("./member-ops.server.ts");
    return queryVipRetentionRadarInDb(sql, data.inactiveDays);
  });

/** Real-data 7x24 Asia/Bangkok Peak Hour Heatmap for orders, revenue, and loyalty stamps. */
export const staffPeakHourHeatmap = createServerFn({ method: "POST" })
  .validator((input: { token: string; range?: HeatmapRange }) => ({
    token: String(input?.token ?? ""),
    range: normalizeHeatmapRange(input?.range),
  }))
  .handler(async ({ data }): Promise<PeakHeatmapData> => {
    const { assertStaff } = await import("./staff.server.ts");
    assertStaff(data.token);
    const sql = await getSql();
    const { queryPeakHourHeatmapInDb } = await import("./member-ops.server.ts");
    return queryPeakHourHeatmapInDb(sql, data.range);
  });

// ── Live Menu / Price Overrides ──────────────────────────────────────────

export type { StorefrontVisibilityConfig };
export { DEFAULT_STOREFRONT_VISIBILITY };

export type StorefrontBootstrap = {
  overrides: MenuOverride[];
  stock: Record<string, { qty: number; low: number }>;
  hot: HotSeller[];
  visibility: StorefrontVisibilityConfig;
};

const DEFAULT_HOT_IDS = ["red", "superboof", "kai"];
export type HotSeller = { id: string; sold: number; rank: number };

const STOREFRONT_VISIBILITY_KEY = "storefront_visibility";
let cachedBootstrap: { epoch: number; expiresAt: number; data: StorefrontBootstrap } | null = null;
const BOOTSTRAP_CACHE_TTL_MS = 5_000;
const ensuredMenuCatSql = new WeakSet<object>();

function rankHotSellersFromOrderRows(rows: { items_json: string }[]): HotSeller[] {
  const counts = new Map<string, number>();
  for (const r of rows) {
    try {
      const list = JSON.parse(r.items_json);
      if (!Array.isArray(list)) continue;
      for (const line of list) {
        const id = typeof line?.id === "string" ? line.id : "";
        const qty = typeof line?.qty === "number" && line.qty > 0 ? line.qty : 1;
        if (!id || id === "combo-night") continue;
        counts.set(id, (counts.get(id) ?? 0) + qty);
      }
    } catch {
      /* ignore malformed row */
    }
  }
  const ranked = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([id, sold], i) => ({ id, sold, rank: i + 1 }));
  for (const fallbackId of DEFAULT_HOT_IDS) {
    if (ranked.length >= 3) break;
    if (!ranked.some((r) => r.id === fallbackId)) {
      ranked.push({ id: fallbackId, sold: 0, rank: ranked.length + 1 });
    }
  }
  return ranked;
}

async function ensureMenuCustomSchema(sql: Awaited<ReturnType<typeof getSql>>) {
  const key = sql as unknown as object;
  if (ensuredMenuCatSql.has(key)) return;
  await Promise.all([
    sql`alter table menu_items_custom add column if not exists is_deleted boolean not null default false`.catch(
      () => {},
    ),
    sql`create table if not exists bot_config (
      key text primary key,
      value text not null,
      updated_at timestamptz not null default now()
    )`.catch(() => {}),
  ]);
  await sql`alter table menu_items_custom drop constraint if exists menu_items_custom_cat_check`.catch(() => {});
  await sql`alter table menu_items_custom add constraint menu_items_custom_cat_check check (cat in ('bottle', 'flower', 'smoke', 'addon', 'promo_gy'))`.catch(
    () => {},
  );
  ensuredMenuCatSql.add(key);
}

/** Combined single-request storefront & POS catalog bootstrap (overrides + stock + hot sellers + visibility) with 5s memory cache. */
export const getStorefrontBootstrap = createServerFn({ method: "GET" }).handler(
  async (): Promise<StorefrontBootstrap> => {
    const { getPublicCacheEpoch } = await import("./bg-task.server.ts");
    const epoch = getPublicCacheEpoch();
    if (cachedBootstrap && cachedBootstrap.epoch === epoch && cachedBootstrap.expiresAt > Date.now()) {
      return cachedBootstrap.data;
    }

    const sql = await getSql();
    const { ensureFullCatalogStockLinked, toPublicPackStock } = await import("./stock.server.ts");
    await Promise.all([ensureFullCatalogStockLinked(sql), ensureMenuCustomSchema(sql)]);
    const [overrideRows, stockRows, hotRows, visRows] = await Promise.all([
      sql<{
        id: string;
        name: string;
        tag: string;
        price: number;
        cat: MenuCat;
        image: string;
        note: string;
        in_stock: boolean;
        is_deleted: boolean;
        updated_at: string;
      }>`
        select id, name, tag, price, cat, image, note, in_stock, coalesce(is_deleted, false) as is_deleted, updated_at::text as updated_at
        from menu_items_custom
        order by updated_at asc`,
      sql<{ item_id: string; qty: number; low_threshold: number }>`
        select item_id, qty, low_threshold from stock_levels`,
      sql<{ items_json: string }>`
        select items_json from orders
        where status <> 'cancelled'
        order by created_at desc
        limit 250`.catch(() => [] as { items_json: string }[]),
      sql<{ value: string }>`
        select value from bot_config
        where key = ${STOREFRONT_VISIBILITY_KEY}
        limit 1`.catch(() => [] as { value: string }[]),
    ]);

    const deletedIds = new Set(overrideRows.filter((r) => r.is_deleted).map((r) => r.id));

    const data: StorefrontBootstrap = {
      overrides: overrideRows.map((r) => ({
        id: r.id,
        name: r.name,
        tag: r.tag,
        price: r.price,
        cat: r.cat,
        image: r.image,
        note: r.note,
        inStock: r.in_stock,
        isDeleted: Boolean(r.is_deleted),
        updatedAt: r.updated_at,
      })),
      stock: toPublicPackStock(stockRows, deletedIds),
      hot: rankHotSellersFromOrderRows(hotRows).filter((h) => !deletedIds.has(h.id)),
      visibility: parseStorefrontVisibilityJson(visRows[0]?.value),
    };

    cachedBootstrap = {
      epoch,
      expiresAt: Date.now() + BOOTSTRAP_CACHE_TTL_MS,
      data,
    };
    return data;
  },
);

export const staffSaveStorefrontVisibility = createServerFn({ method: "POST" })
  .validator((input: { token: string; visibility: Partial<StorefrontVisibilityConfig> }) => ({
    token: String(input?.token ?? ""),
    visibility: normalizeStorefrontVisibility(input?.visibility),
  }))
  .handler(async ({ data }): Promise<StorefrontVisibilityConfig> => {
    const { assertStaff } = await import("./staff.server.ts");
    assertStaff(data.token);
    const sql = await getSql();
    await ensureMenuCustomSchema(sql);
    const jsonVal = JSON.stringify(data.visibility);
    await sql`
      insert into bot_config (key, value, updated_at)
      values (${STOREFRONT_VISIBILITY_KEY}, ${jsonVal}, now())
      on conflict (key) do update set
        value = excluded.value,
        updated_at = now()`;
    cachedBootstrap = null;
    const { invalidatePublicCaches } = await import("./bg-task.server.ts");
    invalidatePublicCaches();
    return data.visibility;
  });

export const getMenuOverrides = createServerFn({ method: "GET" }).handler(async (): Promise<MenuOverride[]> => {
  const sql = await getSql();
  await ensureMenuCustomSchema(sql);
  const rows = await sql<{
    id: string;
    name: string;
    tag: string;
    price: number;
    cat: MenuCat;
    image: string;
    note: string;
    in_stock: boolean;
    is_deleted: boolean;
    updated_at: string;
  }>`
    select id, name, tag, price, cat, image, note, in_stock, coalesce(is_deleted, false) as is_deleted, updated_at::text as updated_at
    from menu_items_custom
    order by updated_at asc`;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    tag: r.tag,
    price: r.price,
    cat: r.cat,
    image: r.image,
    note: r.note,
    inStock: r.in_stock,
    isDeleted: Boolean(r.is_deleted),
    updatedAt: r.updated_at,
  }));
});

/** Real top-selling items ranked by total quantity ordered (non-cancelled), with fallback defaults. */
export const getHotSellers = createServerFn({ method: "GET" }).handler(async (): Promise<HotSeller[]> => {
  try {
    const sql = await getSql();
    const rows = await sql<{ items_json: string }>`
      select items_json from orders
      where status <> 'cancelled'
      order by created_at desc
      limit 250`;
    return rankHotSellersFromOrderRows(rows);
  } catch {
    return rankHotSellersFromOrderRows([]);
  }
});

export const staffSaveMenuItem = createServerFn({ method: "POST" })
  .validator(
    (input: {
      token: string;
      id: string;
      name: string;
      tag: string;
      price: number;
      cat: MenuCat;
      image: string;
      note: string;
      inStock: boolean;
      cost?: number | null;
      qty?: number | null;
    }) => {
      const id = String(input?.id ?? "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "")
        .slice(0, 32);
      const name = String(input?.name ?? "").trim().slice(0, 60);
      const tag = String(input?.tag ?? "").trim().slice(0, 30) || "เมนูใหม่";
      const price = Math.floor(Number(input?.price ?? 0));
      const cat = input?.cat;
      const image = String(input?.image ?? "").trim().slice(0, 180);
      const note = String(input?.note ?? "").trim().slice(0, 120);
      if (!id || !name) throw new Error("กรุณากรอกรหัสและชื่อสินค้า");
      if (cat !== "bottle" && cat !== "promo_gy" && cat !== "flower" && cat !== "smoke" && cat !== "addon") {
        throw new Error("หมวดหมู่ไม่ถูกต้อง");
      }
      if (!(price >= 1 && price <= 9999)) throw new Error("ราคาต้องอยู่ระหว่าง 1–9,999 บาท");
      if (
        !image.startsWith("/assets/") &&
        !image.startsWith("/brand/") &&
        !image.startsWith("/icons/")
      ) {
        throw new Error("รูปสินค้าไม่ถูกต้อง");
      }
      const rawCost = input?.cost;
      const cost =
        rawCost !== undefined && rawCost !== null && Number.isFinite(Number(rawCost))
          ? Math.max(0, Math.min(9999, Math.floor(Number(rawCost))))
          : null;
      const rawQty = input?.qty;
      const qty =
        rawQty !== undefined && rawQty !== null && Number.isFinite(Number(rawQty))
          ? Math.max(0, Math.min(99999, Math.floor(Number(rawQty))))
          : null;
      return {
        token: String(input?.token ?? ""),
        id,
        name,
        tag,
        price,
        cat,
        image,
        note,
        inStock: Boolean(input?.inStock ?? true),
        cost,
        qty,
      };
    },
  )
  .handler(async ({ data }): Promise<MenuOverride> => {
    const { assertStaff } = await import("./staff.server.ts");
    assertStaff(data.token);
    const sql = await getSql();
    await ensureMenuCustomSchema(sql);
    const rows = await sql<{
      id: string;
      name: string;
      tag: string;
      price: number;
      cat: MenuCat;
      image: string;
      note: string;
      in_stock: boolean;
      is_deleted: boolean;
      updated_at: string;
    }>`
      insert into menu_items_custom (id, name, tag, price, cat, image, note, in_stock, is_deleted, updated_at)
      values (${data.id}, ${data.name}, ${data.tag}, ${data.price}, ${data.cat}, ${data.image}, ${data.note}, ${data.inStock}, false, now())
      on conflict (id) do update set
        name = excluded.name,
        tag = excluded.tag,
        price = excluded.price,
        cat = excluded.cat,
        image = excluded.image,
        note = excluded.note,
        in_stock = excluded.in_stock,
        is_deleted = false,
        updated_at = now()
      returning id, name, tag, price, cat, image, note, in_stock, coalesce(is_deleted, false) as is_deleted, updated_at::text as updated_at`;

    // Ensure every custom/edited item is linked in stock_levels (and optionally update cost/qty in 1 roundtrip)
    const fallbackCost = data.cost ?? Math.max(1, Math.round(data.price * 0.45));
    const fallbackQty = data.qty ?? (data.inStock ? 20 : 0);
    await sql`
      insert into stock_levels (item_id, qty, low_threshold, cost, updated_at)
      values (${data.id}, ${fallbackQty}, 5, ${fallbackCost}, now())
      on conflict (item_id) do update set
        qty = coalesce(${data.qty}::int, stock_levels.qty),
        cost = coalesce(${data.cost}::int, stock_levels.cost),
        updated_at = now()`;

    const { invalidatePublicCaches } = await import("./bg-task.server.ts");
    invalidatePublicCaches();
    const r = rows[0];
    return {
      id: r.id,
      name: r.name,
      tag: r.tag,
      price: r.price,
      cat: r.cat,
      image: r.image,
      note: r.note,
      inStock: r.in_stock,
      isDeleted: Boolean(r.is_deleted),
      updatedAt: r.updated_at,
    };
  });

/**
 * Delete / discontinue ANY menu item (works for both default 18 MENU SKUs and custom items).
 * - Soft-deletes (`is_deleted = true, in_stock = false`) by default so historical orders/ledger stay intact
 *   and accidental deletes can be restored in 1 tap.
 * - When `permanent: true` on a custom (non-default) item, removes the custom row completely.
 */
export const staffDeleteMenuItem = createServerFn({ method: "POST" })
  .validator((input: { token: string; id: string; permanent?: boolean }) => ({
    token: String(input?.token ?? ""),
    id: String(input?.id ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 32),
    permanent: Boolean(input?.permanent ?? false),
  }))
  .handler(async ({ data }): Promise<{ ok: true; id: string; permanent: boolean; override: MenuOverride | null }> => {
    const { assertStaff } = await import("./staff.server.ts");
    assertStaff(data.token);
    if (!data.id) throw new Error("ไม่พบรหัสสินค้าที่ต้องการลบ");
    const sql = await getSql();
    await ensureMenuCustomSchema(sql);

    const baseItem = MENU.find((m) => m.id === data.id) ?? null;

    if (data.permanent && !baseItem) {
      await Promise.all([
        sql`delete from menu_items_custom where id = ${data.id}`,
        sql`delete from menu_item_subcats where item_id = ${data.id}`.catch(() => {}),
        sql`delete from stock_levels where item_id = ${data.id}`.catch(() => {}),
      ]);
      const { invalidatePublicCaches } = await import("./bg-task.server.ts");
      invalidatePublicCaches();
      return { ok: true, id: data.id, permanent: true, override: null };
    }

    const existing = await sql<{
      id: string;
      name: string;
      tag: string;
      price: number;
      cat: MenuCat;
      image: string;
      note: string;
    }>`select id, name, tag, price, cat, image, note from menu_items_custom where id = ${data.id} limit 1`;

    const seed = existing[0] ?? baseItem;
    if (!seed) {
      return { ok: true, id: data.id, permanent: true, override: null };
    }

    const rows = await sql<{
      id: string;
      name: string;
      tag: string;
      price: number;
      cat: MenuCat;
      image: string;
      note: string;
      in_stock: boolean;
      is_deleted: boolean;
      updated_at: string;
    }>`
      insert into menu_items_custom (id, name, tag, price, cat, image, note, in_stock, is_deleted, updated_at)
      values (${seed.id}, ${seed.name}, ${seed.tag}, ${seed.price}, ${seed.cat}, ${seed.image}, ${seed.note}, false, true, now())
      on conflict (id) do update set
        in_stock = false,
        is_deleted = true,
        updated_at = now()
      returning id, name, tag, price, cat, image, note, in_stock, coalesce(is_deleted, false) as is_deleted, updated_at::text as updated_at`;

    const { invalidatePublicCaches } = await import("./bg-task.server.ts");
    invalidatePublicCaches();
    const r = rows[0];
    return {
      ok: true,
      id: data.id,
      permanent: false,
      override: {
        id: r.id,
        name: r.name,
        tag: r.tag,
        price: r.price,
        cat: r.cat,
        image: r.image,
        note: r.note,
        inStock: r.in_stock,
        isDeleted: Boolean(r.is_deleted),
        updatedAt: r.updated_at,
      },
    };
  });

/** Restore a previously deleted / discontinued menu item back onto Storefront, POS, and Stock. */
export const staffRestoreMenuItem = createServerFn({ method: "POST" })
  .validator((input: { token: string; id: string }) => ({
    token: String(input?.token ?? ""),
    id: String(input?.id ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 32),
  }))
  .handler(async ({ data }): Promise<{ ok: true; override: MenuOverride | null }> => {
    const { assertStaff } = await import("./staff.server.ts");
    assertStaff(data.token);
    if (!data.id) throw new Error("ไม่พบรหัสสินค้า");
    const sql = await getSql();
    await ensureMenuCustomSchema(sql);

    const rows = await sql<{
      id: string;
      name: string;
      tag: string;
      price: number;
      cat: MenuCat;
      image: string;
      note: string;
      in_stock: boolean;
      is_deleted: boolean;
      updated_at: string;
    }>`
      update menu_items_custom
      set is_deleted = false, in_stock = true, updated_at = now()
      where id = ${data.id}
      returning id, name, tag, price, cat, image, note, in_stock, coalesce(is_deleted, false) as is_deleted, updated_at::text as updated_at`;

    const { invalidatePublicCaches } = await import("./bg-task.server.ts");
    invalidatePublicCaches();
    const r = rows[0];
    return {
      ok: true,
      override: r
        ? {
            id: r.id,
            name: r.name,
            tag: r.tag,
            price: r.price,
            cat: r.cat,
            image: r.image,
            note: r.note,
            inStock: r.in_stock,
            isDeleted: Boolean(r.is_deleted),
            updatedAt: r.updated_at,
          }
        : null,
    };
  });

export const staffResetMenuItem = createServerFn({ method: "POST" })
  .validator((input: { token: string; id: string }) => ({
    token: String(input?.token ?? ""),
    id: String(input?.id ?? "").trim().slice(0, 32),
  }))
  .handler(async ({ data }) => {
    const { assertStaff } = await import("./staff.server.ts");
    assertStaff(data.token);
    const sql = await getSql();
    await sql`delete from menu_items_custom where id = ${data.id}`;
    const { invalidatePublicCaches } = await import("./bg-task.server.ts");
    invalidatePublicCaches();
    return { ok: true };
  });

// ── Shift Closing (1-Click Cash Drawer Reconciliation + Telegram Sync) ───

export type ShiftCashMovement = {
  kind: "sale" | "income" | "expense" | "withdrawal" | "adjust";
  label: string;
  amount: number; // positive = cash in, negative = cash out
  at: string;
};

export type ShiftCloseRecord = {
  id: number;
  staffLabel: string | null;
  openingFloat: number;
  cashSalesIn: number;
  cashExpensesOut: number;
  counterWithdrawalsOut: number;
  cashExpected: number;
  cashCounted: number;
  cashDiff: number;
  safeTransferAmount: number;
  nextOpeningFloat: number;
  floatConfigured: boolean;
  profitSweepId: number | null;
  qrTotal: number;
  deliveryTotal: number;
  grandTotal: number;
  orderCount: number;
  stampCount: number;
  redeemCount: number;
  note: string | null;
  createdAt: string;
  telegramSent?: boolean;
};

export type ShiftSummary = {
  sinceAt: string;
  openingFloat: number;
  cashSalesIn: number;
  cashExpensesOut: number;
  counterWithdrawalsOut: number;
  cashExpected: number;
  qrTotal: number;
  deliveryTotal: number;
  grandTotal: number;
  orderCount: number;
  cancelledCount: number;
  stampCount: number;
  redeemCount: number;
  unitSummary?: {
    bottles: number;
    grams: number;
    packs: number;
    pieces: number;
  };
  topItems: {
    id?: string;
    cat?: string;
    name: string;
    qty: number;
    displayQty?: number;
    unitLabel?: string;
    revenue: number;
  }[];
  cashMovements: ShiftCashMovement[];
  defaultOpeningFloat?: number;
  recentCloses: ShiftCloseRecord[];
};

type ShiftCloseRow = {
  id: number;
  staff_label: string | null;
  opening_float?: number;
  cash_sales_in?: number;
  cash_expenses_out?: number;
  counter_withdrawals_out?: number;
  cash_expected: number;
  cash_counted: number;
  cash_diff: number;
  safe_transfer_amount?: number;
  next_opening_float?: number;
  float_configured?: boolean;
  profit_sweep_id?: number | null;
  qr_total: number;
  delivery_total: number;
  grand_total: number;
  order_count: number;
  stamp_count: number;
  redeem_count: number;
  note: string | null;
  created_at: string;
};

function toShiftCloseRecord(r: ShiftCloseRow): ShiftCloseRecord {
  const floatConfigured = Boolean(r.float_configured);
  const safeTransferAmount = Math.max(0, Math.round(Number(r.safe_transfer_amount ?? 0)));
  const nextOpeningFloat = floatConfigured
    ? Math.max(0, Math.round(Number(r.next_opening_float ?? 0)))
    : Math.max(0, Math.round(Number(r.cash_counted ?? 0) - safeTransferAmount));
  return {
    id: r.id,
    staffLabel: r.staff_label,
    openingFloat: Number(r.opening_float ?? 0),
    cashSalesIn: Number(r.cash_sales_in ?? r.cash_expected ?? 0),
    cashExpensesOut: Number(r.cash_expenses_out ?? 0),
    counterWithdrawalsOut: Number(r.counter_withdrawals_out ?? 0),
    cashExpected: r.cash_expected,
    cashCounted: r.cash_counted,
    cashDiff: r.cash_diff,
    safeTransferAmount,
    nextOpeningFloat,
    floatConfigured,
    profitSweepId: r.profit_sweep_id != null ? Number(r.profit_sweep_id) : null,
    qrTotal: r.qr_total,
    deliveryTotal: r.delivery_total,
    grandTotal: r.grand_total,
    orderCount: r.order_count,
    stampCount: r.stamp_count,
    redeemCount: r.redeem_count,
    note: r.note,
    createdAt: r.created_at,
  };
}

const ensuredShiftColsSql = new WeakSet<object>();

async function ensureShiftCloseCols(sql: Sql): Promise<void> {
  const key = sql as unknown as object;
  if (ensuredShiftColsSql.has(key)) return;
  await sql`alter table shift_closes add column if not exists opening_float integer not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists cash_sales_in integer not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists cash_expenses_out integer not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists counter_withdrawals_out integer not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists safe_transfer_amount numeric(12,2) not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists next_opening_float numeric(12,2) not null default 0`.catch(() => {});
  await sql`alter table shift_closes add column if not exists float_configured boolean not null default false`.catch(() => {});
  await sql`alter table shift_closes add column if not exists profit_sweep_id bigint`.catch(() => {});
  ensuredShiftColsSql.add(key);
}

const bkkShiftDateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function bangkokMidnightIso(): string {
  const bkkToday = bkkShiftDateFmt.format(new Date());
  return new Date(Date.parse(`${bkkToday}T00:00:00+07:00`)).toISOString();
}

type ShiftPrevCloseSeed = {
  created_at: string;
  cash_counted: number;
  safe_transfer_amount: number;
  next_opening_float: number;
  float_configured: boolean;
};

export async function computeShiftWindow(sql: Sql, preloadedLastClose?: ShiftPrevCloseSeed | null): Promise<Omit<ShiftSummary, "recentCloses">> {
  const { ensureBatchAndWithdrawalTables, getFinanceConfig } = await import("./batch.server.ts");
  await Promise.all([ensureShiftCloseCols(sql), ensureBatchAndWithdrawalTables(sql)]);

  const lastClosePromise = preloadedLastClose !== undefined
    ? Promise.resolve(preloadedLastClose ? [preloadedLastClose] : [])
    : sql<ShiftPrevCloseSeed>`
        select created_at::text as created_at,
               coalesce(cash_counted, 0)::float8 as cash_counted,
               coalesce(safe_transfer_amount, 0)::float8 as safe_transfer_amount,
               coalesce(next_opening_float, 0)::float8 as next_opening_float,
               coalesce(float_configured, false) as float_configured
        from shift_closes
        order by created_at desc, id desc
        limit 1`;

  const [financeCfg, lastClose] = await Promise.all([getFinanceConfig(sql), lastClosePromise]);

  const hasPrevClose = Boolean(lastClose[0]);
  const sinceAt = lastClose[0]?.created_at ?? bangkokMidnightIso();
  const prevCloseFloat = lastClose[0]
    ? lastClose[0].float_configured
      ? Math.max(0, Math.round(Number(lastClose[0].next_opening_float)))
      : Math.max(0, Math.round(Number(lastClose[0].cash_counted) - Number(lastClose[0].safe_transfer_amount ?? 0)))
    : 0;

  const [orderRows, [stampRow], [drawerRow], expenseRows, cashMoveRows] = await Promise.all([
    sql<{ order_code: string; items_json: string; total: number; status: OrderStatus; area: string | null; at: string }>`
      select order_code, items_json, total, status, area, created_at::text as at
      from orders
      where (${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
         or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz)
      order by created_at desc`,
    sql<{ stamps: string; redeems: string }>`
      select
        coalesce(sum(case when action = 'stamp' then delta else 0 end), 0)::text as stamps,
        coalesce(sum(case when action = 'redeem' then 1 else 0 end), 0)::text as redeems
      from stamp_events
      where (${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
         or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz)`,
    sql<{
      adj_counter: number;
      cash_led_in: number;
    }>`
      select
        coalesce((
          select sum(delta) from pocket_adjustments
          where pocket = 'counter_cash'
            and ((${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
                 or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz))
        ), 0)::float8 as adj_counter,
        coalesce((
          select sum(amount) from ledger_entries
          where kind = 'income' and counts and method = 'cash'
            and ((${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
                 or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz))
        ), 0)::float8 as cash_led_in`,
    sql<{
      amount: number;
      category: string;
      pocket: string | null;
      pocket_amount: number | null;
      pocket2: string | null;
      pocket2_amount: number | null;
    }>`
      select amount::float8 as amount, category, pocket, pocket_amount::float8 as pocket_amount,
             pocket2, pocket2_amount::float8 as pocket2_amount
      from ledger_entries
      where kind = 'expense'
        and ((${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
             or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz))`,
    sql<{ kind: "income" | "expense" | "adjust"; category: string | null; label: string; amount: number; at: string }>`
      select 'income' as kind, null as category, coalesce(note, category) as label, amount::float8 as amount, created_at::text as at
      from ledger_entries
      where kind = 'income' and counts and method = 'cash'
        and ((${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
             or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz))
      union all
      select
        'expense' as kind,
        category,
        concat(category, case when note is not null then concat(' · ', note) else '' end) as label,
        -((case when coalesce(pocket, 'counter_cash') = 'counter_cash' then coalesce(pocket_amount, amount) else 0 end) +
          (case when pocket2 = 'counter_cash' then coalesce(pocket2_amount, 0) else 0 end))::float8 as amount,
        created_at::text as at
      from ledger_entries
      where kind = 'expense'
        and (coalesce(pocket, 'counter_cash') = 'counter_cash' or pocket2 = 'counter_cash')
        and ((${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
             or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz))
      union all
      select 'adjust' as kind, null as category, coalesce(note, 'ปรับเงินทอนหน้าเก๊ะ') as label, delta::float8 as amount, created_at::text as at
      from pocket_adjustments
      where pocket = 'counter_cash'
        and ((${hasPrevClose}::boolean and created_at > ${sinceAt}::timestamptz)
             or (not ${hasPrevClose}::boolean and created_at >= ${sinceAt}::timestamptz))
      order by at desc
      limit 30`,
  ]);

  let posCashSales = 0;
  let qrTotal = 0;
  let deliveryTotal = 0;
  let orderCount = 0;
  let cancelledCount = 0;
  const unitSummary = { bottles: 0, grams: 0, packs: 0, pieces: 0 };
  const itemAgg = new Map<
    string,
    { id: string; cat: string; name: string; qty: number; displayQty: number; unitLabel: string; revenue: number }
  >();
  const cashOrderMoves: ShiftCashMovement[] = [];

  for (const o of orderRows) {
    if (o.status === "cancelled") {
      cancelledCount++;
      continue;
    }
    orderCount++;
    // Single shared channel classifier — same result as Dashboard and Ledger.
    const channel = classifyPaymentChannel(o.area);
    if (channel === "cash") {
      posCashSales += o.total;
      cashOrderMoves.push({
        kind: "sale",
        label: `ขายสด บิล ${o.order_code}`,
        amount: Math.round(o.total),
        at: o.at,
      });
    } else if (channel === "transfer") {
      qrTotal += o.total;
    } else {
      deliveryTotal += o.total;
    }

    try {
      const items = JSON.parse(o.items_json) as OrderLine[];
      if (Array.isArray(items)) {
        for (const it of items) {
          const lineQty = Math.max(0, Number(it.qty) || 0);
          if (lineQty <= 0) continue;
          const meta = resolveProductUnitMeta(it.id ?? "", it.name ?? "");
          const displayQty = meta.unitKind === "gram" ? lineQty * meta.packGrams : lineQty;
          if (meta.unitKind === "bottle") unitSummary.bottles += lineQty;
          else if (meta.unitKind === "gram") unitSummary.grams += displayQty;
          else if (meta.unitKind === "pack") unitSummary.packs += lineQty;
          else {
            unitSummary.pieces += lineQty;
            if (meta.comboBottles > 0) unitSummary.bottles += lineQty * meta.comboBottles;
          }

          const aggKey = (it.id || it.name).trim().toLowerCase();
          const cur = itemAgg.get(aggKey) ?? {
            id: (it.id || "").trim().toLowerCase(),
            cat: meta.cat,
            name: it.name,
            qty: 0,
            displayQty: 0,
            unitLabel: meta.unitLabel,
            revenue: 0,
          };
          cur.qty += lineQty;
          cur.displayQty += displayQty;
          cur.revenue += (Number(it.price) || 0) * lineQty;
          itemAgg.set(aggKey, cur);
        }
      }
    } catch {
      // ignore malformed JSON
    }
  }

  // Staff withdrawals (พนักงานเบิก / draw) are split from other cash expenses via
  // shared category normalization, so both stored spellings reconcile identically.
  let cashExpOut = 0;
  let withdrawOut = 0;
  for (const r of expenseRows) {
    const counterAmount =
      ((r.pocket ?? "counter_cash") === "counter_cash" ? (r.pocket_amount ?? r.amount) : 0) +
      (r.pocket2 === "counter_cash" ? (r.pocket2_amount ?? 0) : 0);
    if (isCategoryGroup(r.category, "draw")) withdrawOut += counterAmount;
    else cashExpOut += counterAmount;
  }

  const netFloat = Math.round(prevCloseFloat + (drawerRow?.adj_counter ?? 0));
  // Raw opening float and expected cash: negative values stay visible, never clamped away.
  const openingFloat = netFloat;
  const cashSalesIn = Math.round(posCashSales + (drawerRow?.cash_led_in ?? 0));
  const cashExpensesOut = Math.round(cashExpOut);
  const counterWithdrawalsOut = Math.round(withdrawOut);
  // Exact Cash Drawer Formula: opening + cashSales + manualCashIn - cashExpenses - withdrawals
  const cashExpected = expectedShiftCloseCash({
    openingFloat: netFloat,
    cashSales: posCashSales,
    manualCashIn: drawerRow?.cash_led_in ?? 0,
    cashExpenses: cashExpOut,
    withdrawals: withdrawOut,
  });

  const topItems = Array.from(itemAgg.values())
    .sort((a, b) => b.displayQty - a.displayQty || b.revenue - a.revenue)
    .slice(0, 8);

  const cashMovements: ShiftCashMovement[] = [
    ...cashOrderMoves,
    ...cashMoveRows
      .filter((m) => Math.round(m.amount) !== 0)
      .map<ShiftCashMovement>((m) => ({
        kind: resolveCashMovementKind(m.kind, m.category),
        label: m.label,
        amount: Math.round(m.amount),
        at: m.at,
      })),
  ]
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, 30);

  return {
    sinceAt,
    openingFloat,
    cashSalesIn,
    cashExpensesOut,
    counterWithdrawalsOut,
    cashExpected,
    qrTotal,
    deliveryTotal,
    grandTotal: posCashSales + qrTotal + deliveryTotal,
    orderCount,
    cancelledCount,
    stampCount: Number(stampRow?.stamps ?? 0),
    redeemCount: Number(stampRow?.redeems ?? 0),
    unitSummary,
    topItems,
    cashMovements,
    defaultOpeningFloat: financeCfg.defaultOpeningFloat,
  };
}

export const staffShiftSummary = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => ({ token: String(input?.token ?? "") }))
  .handler(async ({ data }): Promise<ShiftSummary> => {
    const { assertStaff } = await import("./staff.server.ts");
    assertStaff(data.token);
    const sql = await getSql();
    await ensureShiftCloseCols(sql);
    const closes = await sql<ShiftCloseRow>`
      select id, staff_label, opening_float, cash_sales_in, cash_expenses_out, counter_withdrawals_out,
             cash_expected, cash_counted, cash_diff,
             coalesce(safe_transfer_amount, 0)::float8 as safe_transfer_amount,
             coalesce(next_opening_float, 0)::float8 as next_opening_float,
             coalesce(float_configured, false) as float_configured,
             profit_sweep_id::int as profit_sweep_id,
             qr_total, delivery_total, grand_total, order_count, stamp_count, redeem_count,
             note, created_at::text as created_at
      from shift_closes
      order by created_at desc, id desc
      limit 10`;
    const prevSeed = closes[0]
      ? {
          created_at: closes[0].created_at,
          cash_counted: Number(closes[0].cash_counted ?? 0),
          safe_transfer_amount: Number(closes[0].safe_transfer_amount ?? 0),
          next_opening_float: Number(closes[0].next_opening_float ?? 0),
          float_configured: Boolean(closes[0].float_configured),
        }
      : null;
    const cur = await computeShiftWindow(sql, prevSeed);
    return {
      ...cur,
      recentCloses: closes.map(toShiftCloseRecord),
    };
  });

export const staffCloseShift = createServerFn({ method: "POST" })
  .validator(
    (input: {
      token: string;
      cashCounted: number;
      safeTransferAmount?: number;
      openingFloatOverride?: number;
      staffLabel?: string;
      note?: string;
    }) => {
      const cashCounted = parseStrictFiniteInt(input?.cashCounted);
      if (cashCounted === null || cashCounted < 0 || cashCounted > MAX_ORDER_MONEY) {
        throw new Error("ยอดเงินสดที่นับได้ไม่ถูกต้อง");
      }
      const rawSafe =
        input?.safeTransferAmount === undefined || input?.safeTransferAmount === null
          ? 0
          : parseStrictFiniteInt(input.safeTransferAmount);
      if (rawSafe === null || rawSafe < 0 || rawSafe > cashCounted) {
        throw new Error("ยอดตัดเข้าเซฟต้องอยู่ระหว่าง ฿0 ถึงยอดเงินสดที่นับได้จริง");
      }
      let openingFloatOverride: number | null = null;
      if (input?.openingFloatOverride !== undefined && input?.openingFloatOverride !== null) {
        const parsedFloat = parseStrictFiniteInt(input.openingFloatOverride);
        if (parsedFloat !== null && parsedFloat >= 0 && parsedFloat <= MAX_ORDER_MONEY) {
          openingFloatOverride = parsedFloat;
        }
      }
      return {
        token: String(input?.token ?? ""),
        cashCounted,
        safeTransferAmount: rawSafe,
        openingFloatOverride,
        staffLabel: String(input?.staffLabel ?? "").trim().slice(0, 40) || null,
        note: String(input?.note ?? "").trim().slice(0, 200) || null,
      };
    },
  )
  .handler(async ({ data }): Promise<ShiftCloseRecord> => {
    const { assertStaff } = await import("./staff.server.ts");
    const role = assertStaff(data.token);
    const effectiveStaff = data.staffLabel || (role === "owner" ? "เจ้าของร้าน" : "พนักงานกะ");
    const sql = await getSql();
    const cur = await computeShiftWindow(sql);
    const openingFloat = data.openingFloatOverride !== null ? data.openingFloatOverride : cur.openingFloat;
    const cashExpected = expectedShiftCloseCash({
      openingFloat,
      cashSales: cur.cashSalesIn,
      cashExpenses: cur.cashExpensesOut,
      withdrawals: cur.counterWithdrawalsOut,
    });
    const cashDiff = data.cashCounted - cashExpected;
    const safeTransferAmount = Math.min(data.cashCounted, Math.max(0, data.safeTransferAmount));
    const nextOpeningFloat = Math.max(0, data.cashCounted - safeTransferAmount);

    const rows = await sql<ShiftCloseRow>`
      insert into shift_closes (
        staff_label, opening_float, cash_sales_in, cash_expenses_out, counter_withdrawals_out,
        cash_expected, cash_counted, cash_diff,
        safe_transfer_amount, next_opening_float, float_configured,
        qr_total, delivery_total, grand_total, order_count, stamp_count, redeem_count, note
      )
      values (
        ${effectiveStaff}, ${openingFloat}, ${cur.cashSalesIn}, ${cur.cashExpensesOut}, ${cur.counterWithdrawalsOut},
        ${cashExpected}, ${data.cashCounted}, ${cashDiff},
        ${safeTransferAmount}, ${nextOpeningFloat}, true,
        ${cur.qrTotal}, ${cur.deliveryTotal}, ${cur.grandTotal}, ${cur.orderCount},
        ${cur.stampCount}, ${cur.redeemCount}, ${data.note}
      )
      returning id, staff_label, opening_float, cash_sales_in, cash_expenses_out, counter_withdrawals_out,
                cash_expected, cash_counted, cash_diff,
                coalesce(safe_transfer_amount, 0)::float8 as safe_transfer_amount,
                coalesce(next_opening_float, 0)::float8 as next_opening_float,
                coalesce(float_configured, false) as float_configured,
                profit_sweep_id::int as profit_sweep_id,
                qr_total, delivery_total, grand_total, order_count, stamp_count, redeem_count,
                note, created_at::text as created_at`;
    const rec = toShiftCloseRecord(rows[0]);

    // Auto-record owner safe deposit into profit_sweeps when safeTransferAmount > 0
    if (safeTransferAmount > 0) {
      const sweepNote = `ตัดยอดเข้าเซฟจากปิดกะ #${rec.id} (นับจริง ฿${data.cashCounted.toLocaleString("th-TH")} · เหลือทอนกะถัดไป ฿${nextOpeningFloat.toLocaleString("th-TH")})`.slice(0, 140);
      const [sw] = await sql<{ id: number }>`
        insert into profit_sweeps (amount, channel, destination, note, staff_label, deduct_working_capital)
        values (${safeTransferAmount}, 'cash_safe', 'เซฟเงินสดเจ้าของ (ปิดกะ)', ${sweepNote}, ${effectiveStaff}, false)
        returning id::int as id`;
      if (sw?.id) {
        await sql`update shift_closes set profit_sweep_id = ${sw.id} where id = ${rec.id}`;
        rec.profitSweepId = sw.id;
      }
    }

    // Auto-send Shift Closing Report to linked Telegram Bot staff chats
    let telegramSent = false;
    try {
      const { esc, notifyStaff, refreshLiveBoards, resolveTelegramRuntimeConfig } = await import(
        "./telegram.server.ts"
      );
      const tgCfg = await resolveTelegramRuntimeConfig(sql);
      if (tgCfg.botToken && tgCfg.notifyMatrix.notifyShiftClose) {
        const diffLabel =
          rec.cashDiff === 0
            ? "ตรงเป๊ะ (฿0)"
            : rec.cashDiff > 0
              ? `เงินเกิน +฿${rec.cashDiff.toLocaleString("th-TH")}`
              : `เงินขาด -฿${Math.abs(rec.cashDiff).toLocaleString("th-TH")}`;
        const msg = [
          `🔐 <b>สรุปปิดกะ JAGUAR SPK #${rec.id}</b>`,
          `พนักงาน: <b>${esc(effectiveStaff)}</b>`,
          `────────────────`,
          `ยอดเปิดเก๊ะ: <b>฿${rec.openingFloat.toLocaleString("th-TH")}</b>`,
          `+ รับเงินสด POS: <b>฿${rec.cashSalesIn.toLocaleString("th-TH")}</b>`,
          `- รายจ่ายเงินสด: <b>฿${rec.cashExpensesOut.toLocaleString("th-TH")}</b>`,
          `- พนักงานเบิกสดเคาน์เตอร์: <b>฿${rec.counterWithdrawalsOut.toLocaleString("th-TH")}</b>`,
          `────────────────`,
          `เงินสดที่ต้องมีในเก๊ะ: <b>฿${rec.cashExpected.toLocaleString("th-TH")}</b>`,
          `นับเงินสดได้จริง: <b>฿${rec.cashCounted.toLocaleString("th-TH")}</b> (${diffLabel})`,
          `🔐 ตัดเข้าเซฟเจ้าของ: <b>฿${rec.safeTransferAmount.toLocaleString("th-TH")}</b>`,
          `💵 เงินทอนตั้งต้นกะถัดไป: <b>฿${rec.nextOpeningFloat.toLocaleString("th-TH")}</b>`,
          `เงินโอน/QR หน้าร้าน: <b>฿${rec.qrTotal.toLocaleString("th-TH")}</b>${rec.deliveryTotal > 0 ? ` · เดลิเวอรี่เดิม: <b>฿${rec.deliveryTotal.toLocaleString("th-TH")}</b>` : ""}`,
          `ยอดขายรวมกะนี้: <b>฿${rec.grandTotal.toLocaleString("th-TH")}</b> (${rec.orderCount} บิล)`,
          `ปั๊มแต้ม: +${rec.stampCount} · แลกฟรี: ${rec.redeemCount}`,
          ...(rec.note ? [`หมายเหตุ: ${esc(rec.note)}`] : []),
        ].join("\n");
        const sentCount = await notifyStaff(msg);
        await refreshLiveBoards();
        telegramSent = sentCount > 0;
      }
    } catch (e) {
      console.error("shift close telegram notify", e);
    }

    return { ...rec, telegramSent };
  });
