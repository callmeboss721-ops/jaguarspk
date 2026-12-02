import { i as TSS_SERVER_FUNCTION, r as createServerFn } from "./ssr.mjs";
import { t as authMiddleware } from "./middleware-BUxlKg93.mjs";
import { i as getSql } from "./db-CmhONYG3.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/loyalty-api-D1wgaaRE.js
var createServerRpc = (serverFnMeta, splitImportFn) => {
	const url = "/_serverFn/" + serverFnMeta.id;
	return Object.assign(splitImportFn, {
		url,
		serverFnMeta,
		[TSS_SERVER_FUNCTION]: true
	});
};
var STAMP_GOAL = 10;
function parseMemberCode(input) {
	const raw = input.trim().toUpperCase();
	const fromQr = raw.match(/JG-?([A-Z0-9]{6})/);
	if (fromQr) return `JG-${fromQr[1]}`;
	const bare = raw.replace(/[^A-Z0-9]/g, "");
	if (/^[A-Z0-9]{6}$/.test(bare)) return `JG-${bare}`;
	return null;
}
var ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newCode() {
	let code = "JG-";
	const bytes = crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(6));
	for (const b of bytes) code += ALPHABET[b % 32];
	return code;
}
async function ensureMember(sql, userId) {
	const found = await sql`select member_code from members where user_id = ${userId}`;
	if (found[0]) return found[0].member_code;
	for (let attempt = 0; attempt < 5; attempt++) {
		const rows = await sql`
      insert into members (user_id, member_code) values (${userId}, ${newCode()})
      on conflict do nothing
      returning member_code`;
		if (rows[0]) {
			await sql`
        insert into stamp_balances (user_id, kind) values (${userId}, 'kratom'), (${userId}, 'cannabis')
        on conflict do nothing`;
			return rows[0].member_code;
		}
		const again = await sql`select member_code from members where user_id = ${userId}`;
		if (again[0]) return again[0].member_code;
	}
	throw new Error("สร้างรหัสสมาชิกไม่สำเร็จ ลองใหม่อีกครั้ง");
}
async function readCard(sql, userId, memberCode, limit) {
	const bal = await sql`
    select kind, points from stamp_balances where user_id = ${userId}`;
	const ev = await sql`
    select id, kind, action, delta, points_after, staff_label, created_at::text as created_at
    from stamp_events where user_id = ${userId}
    order by created_at desc, id desc limit ${limit}`;
	const balances = {
		kratom: 0,
		cannabis: 0
	};
	for (const b of bal) balances[b.kind] = b.points;
	return {
		memberCode,
		balances,
		history: ev.map((e) => ({
			id: e.id,
			kind: e.kind,
			action: e.action,
			delta: e.delta,
			pointsAfter: e.points_after,
			staffLabel: e.staff_label,
			createdAt: e.created_at
		}))
	};
}
/** The signed-in customer's own card. Read-only: customers can never stamp. */
var getMyCard_createServerFn_handler = createServerRpc({
	id: "f66151845cb96db63360f9ff3b8abe1f6d95278800b18e44f58f8a63e1bfe56c",
	name: "getMyCard",
	filename: "src/lib/loyalty-api.ts"
}, (opts) => getMyCard.__executeServer(opts));
var getMyCard = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(getMyCard_createServerFn_handler, async ({ context }) => {
	const sql = await getSql();
	const code = await ensureMember(sql, context.userId);
	return readCard(sql, context.userId, code, 15);
});
var getStaffMode_createServerFn_handler = createServerRpc({
	id: "f6dca4cbed8540b77420693bc77d3dddbceefd6bf570769d0232f4ac9b102c12",
	name: "getStaffMode",
	filename: "src/lib/loyalty-api.ts"
}, (opts) => getStaffMode.__executeServer(opts));
var getStaffMode = createServerFn({ method: "GET" }).handler(getStaffMode_createServerFn_handler, async () => {
	const { staffMode } = await import("./staff.server-CF_YdO1R.mjs");
	return staffMode();
});
var staffLogin_createServerFn_handler = createServerRpc({
	id: "da573783facf56cbaa13c682137c852fbd40cc366bcbbd935206dfc7ba26c54c",
	name: "staffLogin",
	filename: "src/lib/loyalty-api.ts"
}, (opts) => staffLogin.__executeServer(opts));
var staffLogin = createServerFn({ method: "POST" }).validator((input) => ({ pin: String(input?.pin ?? "").replace(/\D/g, "").slice(0, 12) })).handler(staffLogin_createServerFn_handler, async ({ data }) => {
	const { loginStaff } = await import("./staff.server-CF_YdO1R.mjs");
	return loginStaff(data.pin);
});
async function memberByCode(sql, code) {
	return (await sql`
    select user_id, member_code, created_at::text as created_at from members where member_code = ${code}`)[0] ?? null;
}
var staffLookup_createServerFn_handler = createServerRpc({
	id: "757177dcdfc8df77066476d6dac970aa1ca5501a67e2e910e0326bc24f72be94",
	name: "staffLookup",
	filename: "src/lib/loyalty-api.ts"
}, (opts) => staffLookup.__executeServer(opts));
var staffLookup = createServerFn({ method: "POST" }).validator((input) => ({
	token: String(input?.token ?? ""),
	code: parseMemberCode(String(input?.code ?? ""))
})).handler(staffLookup_createServerFn_handler, async ({ data }) => {
	const { assertStaff } = await import("./staff.server-CF_YdO1R.mjs");
	assertStaff(data.token);
	if (!data.code) throw new Error("รหัสสมาชิกไม่ถูกต้อง (รูปแบบ JG-XXXXXX)");
	const sql = await getSql();
	const m = await memberByCode(sql, data.code);
	if (!m) throw new Error(`ไม่พบสมาชิก ${data.code}`);
	return {
		...await readCard(sql, m.user_id, m.member_code, 8),
		since: m.created_at
	};
});
var staffApply_createServerFn_handler = createServerRpc({
	id: "9cf73bc9f12cde20d7a14a0ec637c44e0a8f398995a25e5a2a1b14589388b6be",
	name: "staffApply",
	filename: "src/lib/loyalty-api.ts"
}, (opts) => staffApply.__executeServer(opts));
var staffApply = createServerFn({ method: "POST" }).validator((input) => {
	const kind = input?.kind;
	const action = input?.action;
	if (kind !== "kratom" && kind !== "cannabis") throw new Error("ประเภทบัตรไม่ถูกต้อง");
	if (action !== "stamp" && action !== "redeem" && action !== "adjust") throw new Error("คำสั่งไม่ถูกต้อง");
	const count = Math.floor(Number(input?.count ?? 1));
	if (action === "stamp" && !(count >= 1 && count <= 5)) throw new Error("ปั๊มได้ครั้งละ 1–5 แต้ม");
	return {
		token: String(input?.token ?? ""),
		code: parseMemberCode(String(input?.code ?? "")),
		kind,
		action,
		count: action === "stamp" ? count : 1,
		staffLabel: String(input?.staffLabel ?? "").trim().slice(0, 40) || null
	};
}).handler(staffApply_createServerFn_handler, async ({ data }) => {
	const { assertStaff } = await import("./staff.server-CF_YdO1R.mjs");
	assertStaff(data.token);
	if (!data.code) throw new Error("รหัสสมาชิกไม่ถูกต้อง");
	const sql = await getSql();
	const m = await memberByCode(sql, data.code);
	if (!m) throw new Error(`ไม่พบสมาชิก ${data.code}`);
	let rows = [];
	let delta = 0;
	if (data.action === "stamp") {
		delta = data.count;
		rows = await sql`
        update stamp_balances set points = points + ${delta}, updated_at = now()
        where user_id = ${m.user_id} and kind = ${data.kind} and points + ${delta} <= ${STAMP_GOAL}
        returning points`;
		if (!rows[0]) throw new Error("แต้มจะเกิน 10 — ให้ลูกค้าแลกของฟรีก่อน หรือปั๊มน้อยลง");
	} else if (data.action === "redeem") {
		rows = await sql`
        update stamp_balances set points = 0, updated_at = now()
        where user_id = ${m.user_id} and kind = ${data.kind} and points >= ${STAMP_GOAL}
        returning points`;
		if (!rows[0]) throw new Error("แต้มยังไม่ครบ 10 แลกไม่ได้");
		delta = -10;
	} else {
		rows = await sql`
        update stamp_balances set points = points - 1, updated_at = now()
        where user_id = ${m.user_id} and kind = ${data.kind} and points >= 1
        returning points`;
		if (!rows[0]) throw new Error("แต้มเป็น 0 แล้ว");
		delta = -1;
	}
	await sql`
      insert into stamp_events (user_id, kind, action, delta, points_after, staff_label)
      values (${m.user_id}, ${data.kind}, ${data.action}, ${delta}, ${rows[0].points}, ${data.staffLabel})`;
	return {
		...await readCard(sql, m.user_id, m.member_code, 8),
		since: m.created_at
	};
});
//#endregion
export { getMyCard_createServerFn_handler, getStaffMode_createServerFn_handler, staffApply_createServerFn_handler, staffLogin_createServerFn_handler, staffLookup_createServerFn_handler };
