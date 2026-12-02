import { s as getRequestIP$1 } from "./ssr.mjs";
import { a as getSql, n as dbSource } from "./middleware-Bm5nVcBP.mjs";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
//#region node_modules/.nitro/vite/services/ssr/assets/staff.server-3Ilm0ohQ.js
/**
* Staff authorization for stamping (server-only).
*
* Staff do not need an account: a shop device unlocks with the shop PIN and
* receives a short-lived HMAC-signed token (kept in that tab's sessionStorage).
* Every staff server function re-verifies the token. Changing STAFF_PIN
* invalidates every token issued with the old PIN.
*
* Config:  STAFF_PIN — 4–12 digits, set in the hosting environment.
* Preview: when STAFF_PIN is unset AND the app runs on the local preview DB
*          (PGLite, never on Vercel) a fixed preview PIN is used so the flow
*          can be tried. It is never active on a real deployment.
*/
var PREVIEW_PIN = "2468";
var TOKEN_TTL_MS = 432e5;
var MAX_FAILURES = 5;
var LOCK_MINUTES = 15;
var StaffError = class extends Error {
	code;
	constructor(message, code) {
		super(message);
		this.code = code;
	}
};
function isPreview() {
	return dbSource === "pglite" && !process.env.VERCEL;
}
function staffPin() {
	const pin = process.env.STAFF_PIN?.trim();
	if (pin && /^\d{4,12}$/.test(pin)) return pin;
	return isPreview() ? PREVIEW_PIN : null;
}
function staffMode() {
	const configured = staffPin() !== null;
	return {
		configured,
		previewPin: configured && !process.env.STAFF_PIN && isPreview() ? PREVIEW_PIN : null
	};
}
function key(pin) {
	const salt = process.env.BETTER_AUTH_SECRET ?? "jaguar-spk-preview";
	return createHash("sha256").update(`${pin}|${salt}|staff`).digest();
}
function sign(pin, payload) {
	return createHmac("sha256", key(pin)).update(payload).digest("base64url");
}
function safeEqual(a, b) {
	const x = Buffer.from(a);
	const y = Buffer.from(b);
	return x.length === y.length && timingSafeEqual(x, y);
}
function clientIp() {
	try {
		return getRequestIP$1({ xForwardedFor: true }) ?? "unknown";
	} catch {
		return "unknown";
	}
}
async function loginStaff(pinInput) {
	const pin = staffPin();
	if (!pin) throw new StaffError("ยังไม่ได้ตั้งรหัส PIN พนักงาน (STAFF_PIN)", "not_configured");
	const sql = await getSql();
	const ip = clientIp();
	const [{ n }] = await sql`
    select count(*)::int as n from staff_pin_failures
    where ip = ${ip} and created_at > now() - make_interval(mins => ${LOCK_MINUTES})`;
	if (n >= MAX_FAILURES) throw new StaffError(`ใส่ PIN ผิดหลายครั้ง ล็อก ${LOCK_MINUTES} นาที`, "locked");
	if (!safeEqual(createHash("sha256").update(pinInput).digest("hex"), createHash("sha256").update(pin).digest("hex"))) {
		await sql`insert into staff_pin_failures (ip) values (${ip})`;
		const left = MAX_FAILURES - n - 1;
		throw new StaffError(left > 0 ? `PIN ไม่ถูกต้อง (เหลือ ${left} ครั้ง)` : `PIN ผิดครบ ${MAX_FAILURES} ครั้ง ล็อก ${LOCK_MINUTES} นาที`, "bad_pin");
	}
	await sql`delete from staff_pin_failures where ip = ${ip}`;
	const exp = Date.now() + TOKEN_TTL_MS;
	const payload = `staff.${exp}`;
	return {
		token: `${payload}.${sign(pin, payload)}`,
		expiresAt: exp
	};
}
function assertStaff(token) {
	const pin = staffPin();
	if (!pin) throw new StaffError("ยังไม่ได้ตั้งรหัส PIN พนักงาน (STAFF_PIN)", "not_configured");
	const parts = (token ?? "").split(".");
	if (parts.length !== 3 || parts[0] !== "staff") throw new StaffError("กรุณาใส่ PIN ใหม่", "expired");
	const exp = Number(parts[1]);
	const payload = `staff.${parts[1]}`;
	if (!Number.isFinite(exp) || exp < Date.now() || !safeEqual(parts[2], sign(pin, payload))) throw new StaffError("หมดเวลาใช้งาน กรุณาใส่ PIN ใหม่", "expired");
}
//#endregion
export { assertStaff, loginStaff, staffMode };
