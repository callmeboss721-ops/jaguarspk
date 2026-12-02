import { a as getServerFnById, i as TSS_SERVER_FUNCTION, r as createServerFn } from "./ssr.mjs";
import { t as authMiddleware } from "./middleware-BUxlKg93.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/loyalty-api-_dAoGrgH.js
var createSsrRpc = (functionId) => {
	const url = "/_serverFn/" + functionId;
	const serverFnMeta = { id: functionId };
	const fn = async (...args) => {
		return (await getServerFnById(functionId, { origin: "server" }))(...args);
	};
	return Object.assign(fn, {
		url,
		serverFnMeta,
		[TSS_SERVER_FUNCTION]: true
	});
};
var KINDS = ["kratom", "cannabis"];
/** QR payload a customer shows; staff scanner parses it back. */
function qrPayload(memberCode) {
	return `JAGUARSPK|M|${memberCode}`;
}
/** Accepts a scanned QR payload or a typed member code (any case, with/without dash). */
function parseMemberCode(input) {
	const raw = input.trim().toUpperCase();
	const fromQr = raw.match(/JG-?([A-Z0-9]{6})/);
	if (fromQr) return `JG-${fromQr[1]}`;
	const bare = raw.replace(/[^A-Z0-9]/g, "");
	if (/^[A-Z0-9]{6}$/.test(bare)) return `JG-${bare}`;
	return null;
}
/** The signed-in customer's own card. Read-only: customers can never stamp. */
var getMyCard = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("f66151845cb96db63360f9ff3b8abe1f6d95278800b18e44f58f8a63e1bfe56c"));
var getStaffMode = createServerFn({ method: "GET" }).handler(createSsrRpc("f6dca4cbed8540b77420693bc77d3dddbceefd6bf570769d0232f4ac9b102c12"));
var staffLogin = createServerFn({ method: "POST" }).validator((input) => ({ pin: String(input?.pin ?? "").replace(/\D/g, "").slice(0, 12) })).handler(createSsrRpc("da573783facf56cbaa13c682137c852fbd40cc366bcbbd935206dfc7ba26c54c"));
var staffLookup = createServerFn({ method: "POST" }).validator((input) => ({
	token: String(input?.token ?? ""),
	code: parseMemberCode(String(input?.code ?? ""))
})).handler(createSsrRpc("757177dcdfc8df77066476d6dac970aa1ca5501a67e2e910e0326bc24f72be94"));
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
}).handler(createSsrRpc("9cf73bc9f12cde20d7a14a0ec637c44e0a8f398995a25e5a2a1b14589388b6be"));
//#endregion
export { qrPayload as a, staffLookup as c, parseMemberCode as i, getMyCard as n, staffApply as o, getStaffMode as r, staffLogin as s, KINDS as t };
