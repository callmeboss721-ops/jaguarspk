import { r as createServerFn } from "./ssr.mjs";
import { a as getSql, t as authMiddleware } from "./middleware-Bm5nVcBP.mjs";
import { t as createServerRpc } from "./createServerRpc-CcvdN_gc.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/ops-api-GuBMorMe.js
var ORDER_ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newOrderCode() {
	let code = "SPK-";
	const bytes = crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(4));
	for (const b of bytes) code += ORDER_ALPHA[b % 32];
	return code;
}
function parseOrderCode(input) {
	const raw = input.trim().toUpperCase();
	const m = raw.match(/SPK-?([A-Z0-9]{4})/);
	if (m) return `SPK-${m[1]}`;
	const bare = raw.replace(/[^A-Z0-9]/g, "");
	if (/^[A-Z0-9]{4}$/.test(bare)) return `SPK-${bare}`;
	return null;
}
function toOrderView(r) {
	let items = [];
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
		updatedAt: r.updated_at
	};
}
function validateOrderInput(input) {
	const raw = Array.isArray(input?.items) ? input.items : [];
	if (raw.length === 0 || raw.length > 30) throw new Error("ไม่มีสินค้าในออเดอร์");
	const items = raw.map((l) => {
		const qty = Math.floor(Number(l?.qty ?? 0));
		const price = Math.floor(Number(l?.price ?? 0));
		const name = String(l?.name ?? "").trim().slice(0, 80);
		const id = String(l?.id ?? "").trim().slice(0, 40);
		if (!id || !name || qty < 1 || qty > 50 || price < 0 || price > 1e4) throw new Error("รายการสินค้าไม่ถูกต้อง");
		return {
			id,
			name,
			qty,
			price
		};
	});
	return {
		items,
		total: items.reduce((s, l) => s + l.price * l.qty, 0),
		area: String(input?.area ?? "").trim().slice(0, 60) || null,
		note: String(input?.note ?? "").trim().slice(0, 140) || null
	};
}
async function insertOrder(sql, userId, data) {
	const itemsJson = JSON.stringify(data.items);
	for (let attempt = 0; attempt < 5; attempt++) {
		const rows = await sql`
      insert into orders (order_code, user_id, items_json, total, status, area, note)
      values (${newOrderCode()}, ${userId}, ${itemsJson}, ${data.total}, 'received', ${data.area}, ${data.note})
      on conflict (order_code) do nothing
      returning id, order_code, items_json, total, status, area, note, staff_label,
                created_at::text as created_at, updated_at::text as updated_at`;
		if (rows[0]) return toOrderView(rows[0]);
	}
	throw new Error("สร้างรหัสออเดอร์ไม่สำเร็จ ลองใหม่อีกครั้ง");
}
var createGuestOrder_createServerFn_handler = createServerRpc({
	id: "db556a67db18a427945bb534010f90d14d37385a8e4dfeb1be5dc98e31ea778e",
	name: "createGuestOrder",
	filename: "src/lib/ops-api.ts"
}, (opts) => createGuestOrder.__executeServer(opts));
var createGuestOrder = createServerFn({ method: "POST" }).validator(validateOrderInput).handler(createGuestOrder_createServerFn_handler, async ({ data }) => {
	return insertOrder(await getSql(), null, data);
});
var createMemberOrder_createServerFn_handler = createServerRpc({
	id: "4d4f0d9729ca6f7e44b842094228e7fa6756bc36b636905e76e9439ccc8ca6b0",
	name: "createMemberOrder",
	filename: "src/lib/ops-api.ts"
}, (opts) => createMemberOrder.__executeServer(opts));
var createMemberOrder = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(validateOrderInput).handler(createMemberOrder_createServerFn_handler, async ({ context, data }) => {
	return insertOrder(await getSql(), context.userId, data);
});
var trackOrder_createServerFn_handler = createServerRpc({
	id: "b76dfdbf88c8297dd932888d6c1c1cd9b02157d993ae296b226b5476a285b09c",
	name: "trackOrder",
	filename: "src/lib/ops-api.ts"
}, (opts) => trackOrder.__executeServer(opts));
var trackOrder = createServerFn({ method: "POST" }).validator((input) => ({ code: parseOrderCode(String(input?.code ?? "")) })).handler(trackOrder_createServerFn_handler, async ({ data }) => {
	if (!data.code) throw new Error("รหัสออเดอร์ไม่ถูกต้อง (รูปแบบ SPK-XXXX)");
	const rows = await (await getSql())`
      select id, order_code, items_json, total, status, area, note, staff_label,
             created_at::text as created_at, updated_at::text as updated_at
      from orders where order_code = ${data.code}`;
	if (!rows[0]) throw new Error(`ไม่พบออเดอร์ ${data.code}`);
	return toOrderView(rows[0]);
});
var getMyOrders_createServerFn_handler = createServerRpc({
	id: "150efa3a3040083e7a65bad2dfc65b7cc743b2f18242b4d040ce8f80cacd974f",
	name: "getMyOrders",
	filename: "src/lib/ops-api.ts"
}, (opts) => getMyOrders.__executeServer(opts));
var getMyOrders = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(getMyOrders_createServerFn_handler, async ({ context }) => {
	return (await (await getSql())`
      select id, order_code, items_json, total, status, area, note, staff_label,
             created_at::text as created_at, updated_at::text as updated_at
      from orders where user_id = ${context.userId}
      order by created_at desc, id desc limit 10`).map(toOrderView);
});
var staffListOrders_createServerFn_handler = createServerRpc({
	id: "42e6884b2f3b560f198e698422a07fa1baf79fd3a2a9bab72add325983b5c1fc",
	name: "staffListOrders",
	filename: "src/lib/ops-api.ts"
}, (opts) => staffListOrders.__executeServer(opts));
var staffListOrders = createServerFn({ method: "POST" }).validator((input) => ({ token: String(input?.token ?? "") })).handler(staffListOrders_createServerFn_handler, async ({ data }) => {
	const { assertStaff } = await import("./staff.server-3Ilm0ohQ.mjs");
	assertStaff(data.token);
	return (await (await getSql())`
      select id, order_code, items_json, total, status, area, note, staff_label,
             created_at::text as created_at, updated_at::text as updated_at
      from orders
      order by
        case status when 'received' then 0 when 'delivering' then 1 when 'delivered' then 2 else 3 end,
        created_at desc, id desc
      limit 40`).map(toOrderView);
});
var staffUpdateOrderStatus_createServerFn_handler = createServerRpc({
	id: "55d308a7fdbd9c60e21345c8f866a1af9ca6d50a566615472ea79a6ac62ce096",
	name: "staffUpdateOrderStatus",
	filename: "src/lib/ops-api.ts"
}, (opts) => staffUpdateOrderStatus.__executeServer(opts));
var staffUpdateOrderStatus = createServerFn({ method: "POST" }).validator((input) => {
	const status = input?.status;
	if (status !== "received" && status !== "delivering" && status !== "delivered" && status !== "cancelled") throw new Error("สถานะไม่ถูกต้อง");
	return {
		token: String(input?.token ?? ""),
		orderCode: parseOrderCode(String(input?.orderCode ?? "")),
		status,
		staffLabel: String(input?.staffLabel ?? "").trim().slice(0, 40) || null
	};
}).handler(staffUpdateOrderStatus_createServerFn_handler, async ({ data }) => {
	const { assertStaff } = await import("./staff.server-3Ilm0ohQ.mjs");
	assertStaff(data.token);
	if (!data.orderCode) throw new Error("รหัสออเดอร์ไม่ถูกต้อง");
	const rows = await (await getSql())`
      update orders
      set status = ${data.status},
          staff_label = coalesce(${data.staffLabel}, staff_label),
          updated_at = now()
      where order_code = ${data.orderCode}
      returning id, order_code, items_json, total, status, area, note, staff_label,
                created_at::text as created_at, updated_at::text as updated_at`;
	if (!rows[0]) throw new Error(`ไม่พบออเดอร์ ${data.orderCode}`);
	return toOrderView(rows[0]);
});
var staffCreatePosSale_createServerFn_handler = createServerRpc({
	id: "7858a5aab6415debe7ca80e9dc7d33e5e8102479fd36aab535a930dbe6012ce1",
	name: "staffCreatePosSale",
	filename: "src/lib/ops-api.ts"
}, (opts) => staffCreatePosSale.__executeServer(opts));
var staffCreatePosSale = createServerFn({ method: "POST" }).validator((input) => {
	const paymentMethod = input?.paymentMethod;
	if (paymentMethod !== "cash" && paymentMethod !== "qr") throw new Error("วิธีชำระเงินไม่ถูกต้อง");
	const validated = validateOrderInput({
		items: input?.items ?? [],
		area: paymentMethod === "cash" ? "เคาน์เตอร์ · เงินสด" : "เคาน์เตอร์ · โอน/QR",
		note: input?.note
	});
	const cashReceived = paymentMethod === "cash" && input?.cashReceived != null ? Math.max(0, Math.floor(Number(input.cashReceived))) : validated.total;
	const memberCode = String(input?.memberCode ?? "").trim().toUpperCase().slice(0, 16) || null;
	const staffLabel = String(input?.staffLabel ?? "").trim().slice(0, 40) || null;
	const noteParts = [validated.note, memberCode ? `สมาชิก ${memberCode}` : null].filter(Boolean);
	return {
		token: String(input?.token ?? ""),
		...validated,
		paymentMethod,
		cashReceived,
		changeDue: paymentMethod === "cash" ? Math.max(0, cashReceived - validated.total) : 0,
		staffLabel,
		note: noteParts.join(" · ") || null
	};
}).handler(staffCreatePosSale_createServerFn_handler, async ({ data }) => {
	const { assertStaff } = await import("./staff.server-3Ilm0ohQ.mjs");
	assertStaff(data.token);
	const sql = await getSql();
	const itemsJson = JSON.stringify(data.items);
	for (let attempt = 0; attempt < 5; attempt++) {
		const rows = await sql`
        insert into orders (order_code, user_id, items_json, total, status, area, note, staff_label)
        values (${newOrderCode()}, null, ${itemsJson}, ${data.total}, 'delivered', ${data.area}, ${data.note}, ${data.staffLabel})
        on conflict (order_code) do nothing
        returning id, order_code, items_json, total, status, area, note, staff_label,
                  created_at::text as created_at, updated_at::text as updated_at`;
		if (rows[0]) return {
			...toOrderView(rows[0]),
			paymentMethod: data.paymentMethod,
			cashReceived: data.cashReceived,
			changeDue: data.changeDue
		};
	}
	throw new Error("บันทึกการขายไม่สำเร็จ ลองใหม่อีกครั้ง");
});
var staffDashboard_createServerFn_handler = createServerRpc({
	id: "53cd89f9524c123ec658080fbe38e0ab0f2045c81660f1f6ab68b214a29f7172",
	name: "staffDashboard",
	filename: "src/lib/ops-api.ts"
}, (opts) => staffDashboard.__executeServer(opts));
var staffDashboard = createServerFn({ method: "POST" }).validator((input) => ({ token: String(input?.token ?? "") })).handler(staffDashboard_createServerFn_handler, async ({ data }) => {
	const { assertStaff } = await import("./staff.server-3Ilm0ohQ.mjs");
	assertStaff(data.token);
	const sql = await getSql();
	const [stampSummary] = await sql`
      select
        coalesce(sum(case when action = 'stamp' then delta else 0 end), 0)::text as stamps,
        coalesce(sum(case when action = 'redeem' then 1 else 0 end), 0)::text as redeems
      from stamp_events
      where created_at >= date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok'`;
	const [memberCount] = await sql`select count(*)::text as cnt from members`;
	const [orderSummary] = await sql`
      select
        coalesce(sum(case when status in ('received', 'delivering') then 1 else 0 end), 0)::text as active,
        coalesce(sum(case when status = 'delivered' and created_at >= date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok' then 1 else 0 end), 0)::text as delivered,
        coalesce(sum(case when status != 'cancelled' and created_at >= date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok' then total else 0 end), 0)::text as revenue
      from orders`;
	const topRows = await sql`
      select
        m.member_code,
        coalesce((select sum(e.delta) from stamp_events e where e.user_id = m.user_id and e.action = 'stamp'), 0)::text as total_stamps,
        coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'kratom'), 0)::text as kratom_pts,
        coalesce((select b.points from stamp_balances b where b.user_id = m.user_id and b.kind = 'cannabis'), 0)::text as cannabis_pts,
        (select max(e.created_at)::text from stamp_events e where e.user_id = m.user_id) as last_at
      from members m
      order by coalesce((select sum(e.delta) from stamp_events e where e.user_id = m.user_id and e.action = 'stamp'), 0) desc, m.created_at desc
      limit 10`;
	const recentRows = await sql`
      select e.id, m.member_code, e.kind, e.action, e.delta, e.points_after, e.staff_label, e.created_at::text as created_at
      from stamp_events e
      join members m on m.user_id = e.user_id
      order by e.created_at desc, e.id desc
      limit 12`;
	const weekOrderRows = await sql`
      select
        to_char(created_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD') as d,
        count(*)::text as cnt,
        coalesce(sum(total), 0)::text as rev
      from orders
      where status != 'cancelled'
        and created_at >= (date_trunc('day', now() at time zone 'Asia/Bangkok') - interval '6 days') at time zone 'Asia/Bangkok'
      group by 1`;
	const weekStampRows = await sql`
      select
        to_char(created_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD') as d,
        coalesce(sum(delta), 0)::text as cnt
      from stamp_events
      where action = 'stamp'
        and created_at >= (date_trunc('day', now() at time zone 'Asia/Bangkok') - interval '6 days') at time zone 'Asia/Bangkok'
      group by 1`;
	const orderByDay = new Map(weekOrderRows.map((r) => [r.d, {
		cnt: Number(r.cnt),
		rev: Number(r.rev)
	}]));
	const stampByDay = new Map(weekStampRows.map((r) => [r.d, Number(r.cnt)]));
	const shortFmt = new Intl.DateTimeFormat("th-TH", {
		weekday: "narrow",
		timeZone: "Asia/Bangkok"
	});
	const fullFmt = new Intl.DateTimeFormat("th-TH", {
		weekday: "short",
		day: "numeric",
		month: "short",
		timeZone: "Asia/Bangkok"
	});
	const isoFmt = new Intl.DateTimeFormat("en-CA", {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		timeZone: "Asia/Bangkok"
	});
	const weeklyBars = Array.from({ length: 7 }, (_, i) => {
		const dt = /* @__PURE__ */ new Date(Date.now() - (6 - i) * 864e5);
		const key = isoFmt.format(dt);
		const o = orderByDay.get(key) ?? {
			cnt: 0,
			rev: 0
		};
		const s = stampByDay.get(key) ?? 0;
		return {
			day: shortFmt.format(dt),
			full: fullFmt.format(dt),
			orders: o.cnt,
			stamps: s,
			revenue: o.rev
		};
	});
	return {
		todayStamps: Number(stampSummary?.stamps ?? 0),
		todayRedeems: Number(stampSummary?.redeems ?? 0),
		totalMembers: Number(memberCount?.cnt ?? 0),
		activeOrders: Number(orderSummary?.active ?? 0),
		todayDelivered: Number(orderSummary?.delivered ?? 0),
		todayRevenue: Number(orderSummary?.revenue ?? 0),
		topMembers: topRows.map((r) => ({
			memberCode: r.member_code,
			totalStamps: Number(r.total_stamps),
			kratomPoints: Number(r.kratom_pts),
			cannabisPoints: Number(r.cannabis_pts),
			lastAt: r.last_at
		})),
		recentEvents: recentRows.map((r) => ({
			id: r.id,
			memberCode: r.member_code,
			kind: r.kind,
			action: r.action,
			delta: r.delta,
			pointsAfter: r.points_after,
			staffLabel: r.staff_label,
			createdAt: r.created_at
		})),
		weeklyBars
	};
});
var getMenuOverrides_createServerFn_handler = createServerRpc({
	id: "2ef87da6449ceaf87d9661a0f2f52c8387ded780c9b4d492a64b6607369cced0",
	name: "getMenuOverrides",
	filename: "src/lib/ops-api.ts"
}, (opts) => getMenuOverrides.__executeServer(opts));
var getMenuOverrides = createServerFn({ method: "GET" }).handler(getMenuOverrides_createServerFn_handler, async () => {
	return (await (await getSql())`
    select id, name, tag, price, cat, image, note, in_stock, updated_at::text as updated_at
    from menu_items_custom
    order by updated_at asc`).map((r) => ({
		id: r.id,
		name: r.name,
		tag: r.tag,
		price: r.price,
		cat: r.cat,
		image: r.image,
		note: r.note,
		inStock: r.in_stock,
		updatedAt: r.updated_at
	}));
});
var staffSaveMenuItem_createServerFn_handler = createServerRpc({
	id: "d02c6bf6a940e8709392c6850facf8ffb8d7e76ebbda25ab3bc9b026cc9b4442",
	name: "staffSaveMenuItem",
	filename: "src/lib/ops-api.ts"
}, (opts) => staffSaveMenuItem.__executeServer(opts));
var staffSaveMenuItem = createServerFn({ method: "POST" }).validator((input) => {
	const id = String(input?.id ?? "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32);
	const name = String(input?.name ?? "").trim().slice(0, 60);
	const tag = String(input?.tag ?? "").trim().slice(0, 30) || "เมนูใหม่";
	const price = Math.floor(Number(input?.price ?? 0));
	const cat = input?.cat;
	const image = String(input?.image ?? "").trim().slice(0, 140);
	const note = String(input?.note ?? "").trim().slice(0, 120);
	if (!id || !name) throw new Error("กรุณากรอกรหัสและชื่อสินค้า");
	if (cat !== "bottle" && cat !== "flower") throw new Error("หมวดหมู่ไม่ถูกต้อง");
	if (!(price >= 1 && price <= 9999)) throw new Error("ราคาต้องอยู่ระหว่าง 1–9,999 บาท");
	if (!image.startsWith("/brand/")) throw new Error("รูปสินค้าไม่ถูกต้อง");
	return {
		token: String(input?.token ?? ""),
		id,
		name,
		tag,
		price,
		cat,
		image,
		note,
		inStock: Boolean(input?.inStock ?? true)
	};
}).handler(staffSaveMenuItem_createServerFn_handler, async ({ data }) => {
	const { assertStaff } = await import("./staff.server-3Ilm0ohQ.mjs");
	assertStaff(data.token);
	const r = (await (await getSql())`
      insert into menu_items_custom (id, name, tag, price, cat, image, note, in_stock, updated_at)
      values (${data.id}, ${data.name}, ${data.tag}, ${data.price}, ${data.cat}, ${data.image}, ${data.note}, ${data.inStock}, now())
      on conflict (id) do update set
        name = excluded.name,
        tag = excluded.tag,
        price = excluded.price,
        cat = excluded.cat,
        image = excluded.image,
        note = excluded.note,
        in_stock = excluded.in_stock,
        updated_at = now()
      returning id, name, tag, price, cat, image, note, in_stock, updated_at::text as updated_at`)[0];
	return {
		id: r.id,
		name: r.name,
		tag: r.tag,
		price: r.price,
		cat: r.cat,
		image: r.image,
		note: r.note,
		inStock: r.in_stock,
		updatedAt: r.updated_at
	};
});
var staffResetMenuItem_createServerFn_handler = createServerRpc({
	id: "df01dacf28d40b0ce2e12242456edf48dec1fd904a54129e0dc3c885e195951b",
	name: "staffResetMenuItem",
	filename: "src/lib/ops-api.ts"
}, (opts) => staffResetMenuItem.__executeServer(opts));
var staffResetMenuItem = createServerFn({ method: "POST" }).validator((input) => ({
	token: String(input?.token ?? ""),
	id: String(input?.id ?? "").trim().slice(0, 32)
})).handler(staffResetMenuItem_createServerFn_handler, async ({ data }) => {
	const { assertStaff } = await import("./staff.server-3Ilm0ohQ.mjs");
	assertStaff(data.token);
	await (await getSql())`delete from menu_items_custom where id = ${data.id}`;
	return { ok: true };
});
//#endregion
export { createGuestOrder_createServerFn_handler, createMemberOrder_createServerFn_handler, getMenuOverrides_createServerFn_handler, getMyOrders_createServerFn_handler, staffCreatePosSale_createServerFn_handler, staffDashboard_createServerFn_handler, staffListOrders_createServerFn_handler, staffResetMenuItem_createServerFn_handler, staffSaveMenuItem_createServerFn_handler, staffUpdateOrderStatus_createServerFn_handler, trackOrder_createServerFn_handler };
