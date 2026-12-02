import { o as __toESM } from "../_runtime.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { S as useRouter, _ as lazyRouteComponent, b as Link, d as Scripts, f as HeadContent, g as Outlet, h as createRouter, p as useRouterState, v as createFileRoute, y as createRootRoute } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as require_jsx_runtime } from "../_libs/radix-ui__react-context+react.mjs";
import { a as getServerFnById, c as __exportAll, i as TSS_SERVER_FUNCTION, r as createServerFn } from "./ssr.mjs";
import { t as authMiddleware } from "./middleware-BpnkwWEg.mjs";
import { L as string, N as number, P as object, R as union, j as literal } from "../_libs/@better-auth/core+[...].mjs";
import { i as signOut, t as authClient } from "./client-DWZQ9vLV.mjs";
import { a as hasGateSessionMarker, n as auth } from "./server-BBJGO8tO.mjs";
import { A as Minus, D as Package, L as LoaderCircle, O as PackageCheck, P as LogOut, S as Plus, c as TriangleAlert, l as Trash2, m as ShieldCheck, rt as ArrowRight, s as Truck, t as X, u as Ticket } from "../_libs/lucide-react.mjs";
import { t as Drawer } from "../_libs/vaul.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/createSsrRpc-B2Izd0c7.js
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
//#endregion
//#region node_modules/.nitro/vite/services/ssr/assets/ops-api-DCyWg03C.js
var LINE_ID = "@880beqva";
var LINE_URL = "https://line.me/R/ti/p/@880beqva";
var MAPS_URL = "https://www.google.com/maps/search/?api=1&query=13.6078933,100.6027725&query_place_id=ChIJDxvJJHuh4jARidTbyNYu1S0";
var MENU = [
	{
		id: "red",
		name: "สูตรแดง 1L",
		tag: "ขายดีอันดับ 1",
		price: 50,
		cat: "bottle",
		image: "/brand/menu-v2/kratom-red.webp",
		note: "สูตรดั้งเดิม เข้มกลมกล่อม แช่เย็นจัด"
	},
	{
		id: "silver",
		name: "สูตรเงิน 1L",
		tag: "นุ่มละมุน",
		price: 50,
		cat: "bottle",
		image: "/brand/menu-v2/kratom-silver.webp",
		note: "รสนุ่ม ดื่มง่าย หวานน้อย"
	},
	{
		id: "kai",
		name: "สูตรไก่ 1L",
		tag: "เข้มข้นจัดเต็ม",
		price: 50,
		cat: "bottle",
		image: "/brand/menu-v2/kratom-kai.webp",
		note: "เข้มข้นที่สุด สำหรับสายจัดเต็ม"
	},
	{
		id: "king",
		name: "คิง (King) 1G",
		tag: "ท็อปเชลฟ์",
		price: 40,
		cat: "flower",
		image: "/brand/menu-v2/cannabis-king.webp",
		note: "ดอกแน่นเกรดท็อป หอมสนเข้ม"
	},
	{
		id: "superboof",
		name: "ซุปเปอร์บูฟ 3G",
		tag: "โปร 3G ร้อย",
		price: 100,
		cat: "flower",
		image: "/brand/menu-v2/cannabis-superboof.webp",
		note: "แพ็กคุ้ม 3 กรัม ราคาเดียว"
	},
	{
		id: "mochi",
		name: "โมชิ (Moshi) 1G",
		tag: "แน่นหอมนุ่ม",
		price: 25,
		cat: "flower",
		image: "/brand/menu-v2/cannabis-mochi.webp",
		note: "กลิ่นหวานผลไม้ ควันนุ่ม"
	},
	{
		id: "miami",
		name: "ไมอามี่ 1G",
		tag: "สดชื่นสายเขียว",
		price: 20,
		cat: "flower",
		image: "/brand/menu-v2/cannabis-miami.webp",
		note: "กลิ่นซิตรัสสดชื่น"
	},
	{
		id: "trim",
		name: "ทริม (Trim) 1G",
		tag: "สายประหยัด",
		price: 15,
		cat: "flower",
		image: "/brand/menu-v2/cannabis-trim.webp",
		note: "เศษใบคัดพิเศษ สายประหยัด"
	}
];
var COMBO = {
	id: "combo-150",
	name: "ชุดคอมโบ 150฿",
	price: 150
};
function lineMessage(lines, total) {
	return `สั่ง JAGUAR SPK\n${lines.length === 0 ? "สนใจสั่ง JAGUAR SPK" : lines.map((line) => `- ${line.name} x${line.qty} = ${line.price * line.qty}฿`).join("\n")}\nรวม ${total}฿\n${total >= 150 ? "ส่งฟรีบางเมือง–ปากน้ำ" : total === 0 ? "ยังไม่เลือกสินค้า" : `ขาดอีก ${150 - total}฿ ถึงส่งฟรี`}\nซอยบุญศิริ 6`;
}
function lineOrderUrl(text) {
	return `https://line.me/R/oaMessage/${LINE_ID}/?${encodeURIComponent(text)}`;
}
function parseOrderCode(input) {
	const raw = input.trim().toUpperCase();
	const m = raw.match(/SPK-?([A-Z0-9]{4})/);
	if (m) return `SPK-${m[1]}`;
	const bare = raw.replace(/[^A-Z0-9]/g, "");
	if (/^[A-Z0-9]{4}$/.test(bare)) return `SPK-${bare}`;
	return null;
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
var createGuestOrder = createServerFn({ method: "POST" }).validator(validateOrderInput).handler(createSsrRpc("db556a67db18a427945bb534010f90d14d37385a8e4dfeb1be5dc98e31ea778e"));
var createMemberOrder = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator(validateOrderInput).handler(createSsrRpc("4d4f0d9729ca6f7e44b842094228e7fa6756bc36b636905e76e9439ccc8ca6b0"));
var trackOrder = createServerFn({ method: "POST" }).validator((input) => ({ code: parseOrderCode(String(input?.code ?? "")) })).handler(createSsrRpc("b76dfdbf88c8297dd932888d6c1c1cd9b02157d993ae296b226b5476a285b09c"));
var getMyOrders = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("150efa3a3040083e7a65bad2dfc65b7cc743b2f18242b4d040ce8f80cacd974f"));
var staffListOrders = createServerFn({ method: "POST" }).validator((input) => ({ token: String(input?.token ?? "") })).handler(createSsrRpc("42e6884b2f3b560f198e698422a07fa1baf79fd3a2a9bab72add325983b5c1fc"));
var staffUpdateOrderStatus = createServerFn({ method: "POST" }).validator((input) => {
	const status = input?.status;
	if (status !== "received" && status !== "delivering" && status !== "delivered" && status !== "cancelled") throw new Error("สถานะไม่ถูกต้อง");
	return {
		token: String(input?.token ?? ""),
		orderCode: parseOrderCode(String(input?.orderCode ?? "")),
		status,
		staffLabel: String(input?.staffLabel ?? "").trim().slice(0, 40) || null
	};
}).handler(createSsrRpc("55d308a7fdbd9c60e21345c8f866a1af9ca6d50a566615472ea79a6ac62ce096"));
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
}).handler(createSsrRpc("7858a5aab6415debe7ca80e9dc7d33e5e8102479fd36aab535a930dbe6012ce1"));
var staffDashboard = createServerFn({ method: "POST" }).validator((input) => ({ token: String(input?.token ?? "") })).handler(createSsrRpc("53cd89f9524c123ec658080fbe38e0ab0f2045c81660f1f6ab68b214a29f7172"));
var getMenuOverrides = createServerFn({ method: "GET" }).handler(createSsrRpc("2ef87da6449ceaf87d9661a0f2f52c8387ded780c9b4d492a64b6607369cced0"));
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
}).handler(createSsrRpc("d02c6bf6a940e8709392c6850facf8ffb8d7e76ebbda25ab3bc9b026cc9b4442"));
var staffResetMenuItem = createServerFn({ method: "POST" }).validator((input) => ({
	token: String(input?.token ?? ""),
	id: String(input?.id ?? "").trim().slice(0, 32)
})).handler(createSsrRpc("df01dacf28d40b0ce2e12242456edf48dec1fd904a54129e0dc3c885e195951b"));
var staffShiftSummary = createServerFn({ method: "POST" }).validator((input) => ({ token: String(input?.token ?? "") })).handler(createSsrRpc("916549875be4390aa23f6ebe92a00276e898c41f86672c3c9197ebeefc0c8131"));
var staffCloseShift = createServerFn({ method: "POST" }).validator((input) => {
	const cashCounted = Math.floor(Number(input?.cashCounted ?? 0));
	if (!Number.isFinite(cashCounted) || cashCounted < 0 || cashCounted > 1e6) throw new Error("ยอดเงินสดที่นับได้ไม่ถูกต้อง");
	return {
		token: String(input?.token ?? ""),
		cashCounted,
		staffLabel: String(input?.staffLabel ?? "").trim().slice(0, 40) || null,
		note: String(input?.note ?? "").trim().slice(0, 200) || null
	};
}).handler(createSsrRpc("338c4d66ce7934537387c8ac4719ea40de87e07c6fddc3f925c5bd7d21d14569"));
//#endregion
//#region node_modules/.nitro/vite/services/ssr/assets/router-9FypalFq.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var FALLBACK_MESSAGE = "An unexpected error occurred. Try reloading the page.";
function errorMessage(error) {
	if (error instanceof Error && error.message) return error.message;
	if (typeof error === "string" && error) return error;
	return FALLBACK_MESSAGE;
}
function AppErrorComponent({ error }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-red-500",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, {
					className: "size-10",
					strokeWidth: 2
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "text-lg font-semibold",
				children: "Something went wrong"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "max-w-md text-sm break-words text-zinc-500 dark:text-zinc-400",
				children: errorMessage(error)
			})
		]
	});
}
/**
* Path-based preview hosts serve the dev server under `/{port_id}/` and strip
* that prefix before forwarding, so SSR sees `/` while the browser URL keeps the
* prefix. TanStack Start resets `basepath` on hydration, so a `rewrite` keeps
* client routing and generated links aligned with the public URL.
*/
var PATH_BASED_PREVIEW_HOSTS = /* @__PURE__ */ new Set([
	"preview.grok.genai.mil",
	"preview.grok.mil",
	"preview.grokgsac.com"
]);
var PORT_ID_PREFIX = /^\/hds-[a-z0-9]+-\d+-[a-z0-9]+(?=\/|$)/i;
function previewPathPrefix(hostname, pathname) {
	if (!PATH_BASED_PREVIEW_HOSTS.has(hostname.toLowerCase())) return void 0;
	return PORT_ID_PREFIX.exec(pathname)?.[0];
}
function prefixRewrite(prefix) {
	return {
		input: ({ url }) => {
			if (url.pathname === prefix) url.pathname = "/";
			else if (url.pathname.startsWith(`${prefix}/`)) url.pathname = url.pathname.slice(prefix.length);
			return url;
		},
		output: ({ url }) => {
			url.pathname = `${prefix}${url.pathname}`;
			return url;
		}
	};
}
function previewPathRewrite() {
	if (typeof window === "undefined") return void 0;
	const prefix = previewPathPrefix(window.location.hostname, window.location.pathname);
	return prefix ? prefixRewrite(prefix) : void 0;
}
/**
* App-wide client provider mounted once near the root (in `src/routes/__root.tsx`):
*
*   <AuthProvider><Outlet /></AuthProvider>
*
* Better Auth's React client (`@/lib/auth/client`) needs NO context provider —
* its `useSession()` works standalone — so this is a passthrough today. It's
* kept as the single, stable mount point for any future client-side providers
* (e.g. a toast or theme provider) without churning the root shell.
*/
function AuthProvider({ children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children });
}
var CONNECTOR_TOKEN_READY_EVENT = "grok:connector-token-ready";
function isGrokEmbedderOrigin(origin) {
	try {
		const url = new URL(origin);
		if (url.protocol !== "https:" && url.protocol !== "http:") return false;
		const host = url.hostname.toLowerCase();
		if (host === "grok.com" || host.endsWith(".grok.com")) return true;
		if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return true;
		return false;
	} catch {
		return false;
	}
}
function isSandboxPreviewGuestHost(hostname) {
	const host = hostname.toLowerCase();
	return host === "grok-sandbox.com" || host.endsWith(".grok-sandbox.com");
}
function isRemintPreviewPair(guestHost, parentHost) {
	const guest = guestHost.toLowerCase();
	const parent = parentHost.toLowerCase();
	const i = guest.indexOf(".preview.");
	if (i <= 0) return false;
	const label = guest.slice(0, i);
	const rest = guest.slice(i + 9);
	if (label.includes(".") || !rest.includes(".")) return false;
	return parent === rest || parent === `grok.${rest}`;
}
function resolveParentEmbedderOrigin(parentIsSelf, referrer, ancestorOrigin, guestHostname = "") {
	if (parentIsSelf) return null;
	for (const candidate of [referrer, ancestorOrigin ?? ""].filter(Boolean)) try {
		const url = new URL(candidate.includes("://") ? candidate : `https://${candidate}`);
		if (url.protocol !== "https:" && url.protocol !== "http:") continue;
		if (isGrokEmbedderOrigin(url.origin)) return url.origin;
		if (isSandboxPreviewGuestHost(guestHostname) || isRemintPreviewPair(guestHostname, url.hostname)) return url.origin;
	} catch {}
	return null;
}
/**
* Guest side of the grok-web ↔ sandbox preview postMessage bridge.
*
* Activates only when this page is framed by an allowlisted Grok embedder.
* Top-level runs (download/export, local `npm run dev`, deployed sites) noop.
*/
var PREVIEW_BRIDGE_CHANNEL = "grok-preview-bridge";
var EnvelopeSchema = object({
	channel: literal(PREVIEW_BRIDGE_CHANNEL),
	version: number().int().positive(),
	type: string().min(1)
});
var HelloSchema = EnvelopeSchema.extend({ type: literal("hello") });
var NavigateSchema = EnvelopeSchema.extend({
	type: literal("navigate"),
	path: string().min(1)
});
var HistorySchema = EnvelopeSchema.extend({
	type: literal("history"),
	delta: union([literal(-1), literal(1)])
});
var ConnectorTokenReadySchema = EnvelopeSchema.extend({ type: literal("connector-token-ready") });
function isSafeBridgePath(path) {
	if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return false;
	try {
		return new URL(path, "https://preview.invalid").origin === "https://preview.invalid";
	} catch {
		return false;
	}
}
/**
* Origin of the Grok embedder framing this page, or null when the page runs
* top-level (download/export, local `npm run dev`, deployed sites) or under a
* non-Grok parent. Client-only; null during SSR.
*/
function resolveCurrentEmbedderOrigin() {
	if (typeof window === "undefined") return null;
	const ancestorOrigin = typeof location.ancestorOrigins !== "undefined" && location.ancestorOrigins.length > 0 ? location.ancestorOrigins[0] : null;
	return resolveParentEmbedderOrigin(window.parent === window, document.referrer, ancestorOrigin, window.location.hostname);
}
/**
* Install host↔guest messaging. Returns a dispose function.
* Noops (returns a no-op dispose) when not embedded under a Grok parent.
*/
function installPreviewHostBridge(options = {}) {
	const parentOrigin = resolveCurrentEmbedderOrigin();
	if (parentOrigin === null) return () => {};
	const ROOT_STATE_KEY = "__grokPreviewBridgeRoot";
	const originalPushState = window.history.pushState.bind(window.history);
	const originalReplaceState = window.history.replaceState.bind(window.history);
	const isAtHistoryRoot = () => {
		const state = window.history.state;
		return Boolean(state && typeof state === "object" && state[ROOT_STATE_KEY] === true);
	};
	try {
		const current = window.history.state;
		if (!(current !== null && typeof current === "object" && Object.prototype.hasOwnProperty.call(current, ROOT_STATE_KEY))) {
			const isRoot = window.history.length <= 1;
			originalReplaceState(current && typeof current === "object" ? {
				...current,
				[ROOT_STATE_KEY]: isRoot
			} : { [ROOT_STATE_KEY]: isRoot }, "", window.location.href);
		}
	} catch {}
	const post = (message) => {
		window.parent.postMessage(message, parentOrigin);
	};
	const reportLocation = () => {
		post({
			channel: PREVIEW_BRIDGE_CHANNEL,
			version: 1,
			type: "location",
			path: window.location.pathname || "/",
			search: window.location.search,
			hash: window.location.hash
		});
	};
	const reportRoutes = () => {
		const paths = options.getRoutePaths?.() ?? [];
		post({
			channel: PREVIEW_BRIDGE_CHANNEL,
			version: 1,
			type: "routes",
			paths
		});
	};
	const defaultNavigate = (path) => {
		if (!isSafeBridgePath(path)) return;
		try {
			const url = new URL(path, window.location.origin);
			if (url.origin !== window.location.origin) return;
			const next = `${url.pathname}${url.search}${url.hash}`;
			window.history.pushState(window.history.state, "", next);
			window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
		} catch {}
	};
	const navigate = (path) => {
		if (!isSafeBridgePath(path)) return;
		if (options.navigate) {
			options.navigate(path);
			return;
		}
		defaultNavigate(path);
	};
	const announce = () => {
		reportLocation();
		reportRoutes();
		post({
			channel: PREVIEW_BRIDGE_CHANNEL,
			version: 1,
			type: "ready"
		});
	};
	const onHello = (data) => {
		if (!HelloSchema.safeParse(data).success) return;
		announce();
	};
	const onNavigate = (data) => {
		const parsed = NavigateSchema.safeParse(data);
		if (!parsed.success) return;
		navigate(parsed.data.path);
		queueMicrotask(reportLocation);
	};
	const onHistory = (data) => {
		const parsed = HistorySchema.safeParse(data);
		if (!parsed.success) return;
		if (parsed.data.delta === -1 && isAtHistoryRoot()) return;
		window.history.go(parsed.data.delta);
	};
	const onConnectorTokenReady = (data) => {
		if (!ConnectorTokenReadySchema.safeParse(data).success) return;
		window.dispatchEvent(new Event(CONNECTOR_TOKEN_READY_EVENT));
	};
	const hostMessageHandlers = /* @__PURE__ */ new Map([
		["hello", onHello],
		["navigate", onNavigate],
		["history", onHistory],
		["connector-token-ready", onConnectorTokenReady]
	]);
	const onMessage = (event) => {
		if (event.source !== window.parent) return;
		if (event.origin !== parentOrigin) return;
		const envelope = EnvelopeSchema.safeParse(event.data);
		if (!envelope.success || envelope.data.version !== 1) return;
		hostMessageHandlers.get(envelope.data.type)?.(event.data);
	};
	const onPopState = () => {
		reportLocation();
	};
	const onHashChange = () => {
		reportLocation();
	};
	window.history.pushState = (data, unused, url) => {
		const next = data && typeof data === "object" ? {
			...data,
			[ROOT_STATE_KEY]: false
		} : data;
		originalPushState(next, unused, url);
		reportLocation();
	};
	window.history.replaceState = (data, unused, url) => {
		const next = isAtHistoryRoot() ? {
			...data && typeof data === "object" ? data : {},
			[ROOT_STATE_KEY]: true
		} : data;
		originalReplaceState(next, unused, url);
		reportLocation();
	};
	window.addEventListener("message", onMessage);
	window.addEventListener("popstate", onPopState);
	window.addEventListener("hashchange", onHashChange);
	announce();
	return () => {
		window.removeEventListener("message", onMessage);
		window.removeEventListener("popstate", onPopState);
		window.removeEventListener("hashchange", onHashChange);
		window.history.pushState = originalPushState;
		window.history.replaceState = originalReplaceState;
	};
}
/** Collect static path patterns from a TanStack route tree (best-effort). */
function collectRoutePathsFromTree(routeTree) {
	const paths = /* @__PURE__ */ new Set();
	const walk = (node) => {
		if (!node || typeof node !== "object") return;
		const record = node;
		const full = typeof record.fullPath === "string" ? record.fullPath : typeof record.path === "string" ? record.path : null;
		if (full !== null && full !== "") paths.add(full.startsWith("/") ? full : `/${full}`);
		else if (full === "") paths.add("/");
		const children = record.children;
		if (Array.isArray(children)) for (const child of children) walk(child);
		else if (children && typeof children === "object") for (const child of Object.values(children)) walk(child);
	};
	walk(routeTree);
	return [...paths];
}
/**
* Mount once in `__root.tsx` so the Grok preview chrome can drive navigation
* (and later receive registered routes). Noops when the app is not embedded.
*/
function PreviewHostBridge() {
	const router = useRouter();
	(0, import_react.useEffect)(() => {
		return installPreviewHostBridge({
			navigate: (path) => {
				router.history.push(path);
			},
			getRoutePaths: () => collectRoutePathsFromTree(router.routeTree)
		});
	}, [router]);
	return null;
}
/**
* Cart state (device-local). Stamp cards live on the server — see
* `@/lib/loyalty-api` — so customers can't edit their own points.
*/
var KEY$1 = "jaguar-spk-shop-v1";
var EMPTY = { cart: [] };
function mergeMenu(overrides) {
	const byId = new Map(overrides.map((o) => [o.id, o]));
	const base = MENU.map((item) => {
		const ov = byId.get(item.id);
		if (!ov) return {
			...item,
			inStock: true
		};
		byId.delete(item.id);
		return {
			...ov,
			isCustom: false
		};
	});
	for (const extra of byId.values()) base.push({
		...extra,
		isCustom: true
	});
	return base;
}
function sanitize(raw) {
	const data = raw && typeof raw === "object" ? raw : {};
	return { cart: Array.isArray(data.cart) ? data.cart.flatMap((line) => {
		if (!line || typeof line !== "object") return [];
		const id = "id" in line && typeof line.id === "string" ? line.id.trim() : "";
		const qty = "qty" in line && typeof line.qty === "number" ? Math.floor(line.qty) : 0;
		if (!id || qty < 1) return [];
		return [{
			id,
			qty: Math.min(99, qty)
		}];
	}) : [] };
}
var ShopContext = (0, import_react.createContext)(null);
function ShopProvider({ children }) {
	const [state, setState] = (0, import_react.useState)(EMPTY);
	const [ready, setReady] = (0, import_react.useState)(false);
	const [cartOpen, setCartOpen] = (0, import_react.useState)(false);
	const [pulseTick, setPulseTick] = (0, import_react.useState)(0);
	const [overrides, setOverrides] = (0, import_react.useState)([]);
	const refreshMenu = (0, import_react.useCallback)(() => {
		getMenuOverrides().then(setOverrides).catch(() => {});
	}, []);
	(0, import_react.useEffect)(() => {
		try {
			const raw = localStorage.getItem(KEY$1);
			setState(raw ? sanitize(JSON.parse(raw)) : EMPTY);
		} catch {
			setState(EMPTY);
		}
		setReady(true);
		refreshMenu();
	}, [refreshMenu]);
	(0, import_react.useEffect)(() => {
		if (!ready) return;
		localStorage.setItem(KEY$1, JSON.stringify(state));
	}, [ready, state]);
	const menu = (0, import_react.useMemo)(() => mergeMenu(overrides), [overrides]);
	const findLiveProduct = (0, import_react.useCallback)((id) => {
		if (id === COMBO.id) return {
			...COMBO,
			image: "/brand/menu-v2/kratom-red.webp"
		};
		return menu.find((item) => item.id === id);
	}, [menu]);
	const api = (0, import_react.useMemo)(() => {
		const total = state.cart.reduce((sum, line) => {
			const product = findLiveProduct(line.id);
			return sum + (product ? product.price * line.qty : 0);
		}, 0);
		const count = state.cart.reduce((sum, line) => sum + line.qty, 0);
		return {
			ready,
			menu,
			findLiveProduct,
			refreshMenu,
			cart: state.cart,
			total,
			count,
			qty: (id) => state.cart.find((line) => line.id === id)?.qty ?? 0,
			cartOpen,
			setCartOpen,
			pulseTick,
			add: (id) => {
				if (!findLiveProduct(id)) return;
				setPulseTick((t) => t + 1);
				setState((prev) => {
					const cart = prev.cart.find((line) => line.id === id) ? prev.cart.map((line) => line.id === id ? {
						...line,
						qty: Math.min(99, line.qty + 1)
					} : line) : [...prev.cart, {
						id,
						qty: 1
					}];
					return {
						...prev,
						cart
					};
				});
			},
			remove: (id) => {
				setState((prev) => ({
					...prev,
					cart: prev.cart.flatMap((line) => {
						if (line.id !== id) return [line];
						return line.qty > 1 ? [{
							...line,
							qty: line.qty - 1
						}] : [];
					})
				}));
			},
			clear: () => setState((prev) => ({
				...prev,
				cart: []
			}))
		};
	}, [
		ready,
		menu,
		findLiveProduct,
		refreshMenu,
		state,
		cartOpen,
		pulseTick
	]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShopContext.Provider, {
		value: api,
		children
	});
}
function useShop() {
	const ctx = (0, import_react.useContext)(ShopContext);
	if (!ctx) throw new Error("useShop must be used inside ShopProvider");
	return ctx;
}
function shipCopy(total) {
	if (total >= 150) return "ครบหลอดแล้ว · ส่งฟรีบางเมือง–ปากน้ำ";
	if (total <= 0) return "เลือกสินค้าครบ 150฿ ส่งฟรีบางเมือง–ปากน้ำ";
	return `ขาดอีก ${150 - total}฿ ถึงหลอดส่งฟรี`;
}
/**
* Current user + loading state. Same behavior in live preview and when deployed:
*   - Auth enabled -> the real signed-in user; `user` is `null` while
*                            the session resolves (`isPending: true`) and when
*                            signed out (`isPending: false`). Session comes from
*                            Better Auth `useSession()` → `/api/auth/get-session`
*                            (cookie when deployed; bearer in live preview).
*   - Auth disabled (`VITE_AUTH_ENABLED=false`) -> `DEV_USER`, never pending.
*
* Protect a route by waiting out `isPending` before acting on `user` —
* redirecting on `user: null` alone bounces signed-in visitors to sign-in on
* every hard reload:
*
*   import { RedirectToSignIn } from "@/lib/auth/gates";
*   const { user, isPending } = useCurrentUserState();
*   if (isPending) return null;              // still resolving — don't redirect yet
*   if (!user) return <RedirectToSignIn />;  // definitely signed out
*
* `authEnabled` is a module-level constant fixed at load, so the guarded hook
* call keeps a stable hook order across every render of a given component.
*/
function useCurrentUserState() {
	return useSessionUserState();
}
function useSessionUserState() {
	const { data, isPending } = authClient.useSession();
	const id = data?.user.id;
	const displayName = data?.user.name ?? null;
	const primaryEmail = data?.user.email ?? null;
	const profileImageUrl = data?.user.image ?? null;
	const user = (0, import_react.useMemo)(() => id ? {
		id,
		displayName,
		primaryEmail,
		profileImageUrl,
		isDevFallback: false
	} : null, [
		id,
		displayName,
		primaryEmail,
		profileImageUrl
	]);
	return (0, import_react.useMemo)(() => ({
		user,
		isPending
	}), [user, isPending]);
}
var $$splitComponentImporter$6 = () => import("./track-BH9mr6yC.mjs");
var Route$8 = createFileRoute("/track")({
	head: () => ({ meta: [{ title: "ติดตามออเดอร์ · JAGUAR SPK" }] }),
	component: lazyRouteComponent($$splitComponentImporter$6, "component")
});
var LAST_ORDER_KEY = "jaguar-spk-last-order";
function CartSheet() {
	const shop = useShop();
	const { user } = useCurrentUserState();
	const [creating, setCreating] = (0, import_react.useState)(false);
	const [created, setCreated] = (0, import_react.useState)(null);
	const [err, setErr] = (0, import_react.useState)(null);
	const lines = shop.cart.flatMap((line) => {
		const product = shop.findLiveProduct(line.id);
		return product ? [{
			...product,
			qty: line.qty
		}] : [];
	});
	const fill = Math.min(100, Math.round(shop.total / 150 * 100));
	const baseMsg = lineMessage(lines, shop.total);
	const orderUrl = lineOrderUrl(created ? `${baseMsg}\nรหัสติดตาม: ${created.orderCode}` : baseMsg);
	const freeShip = shop.total >= 150;
	const createTrackedOrder = async () => {
		if (lines.length === 0 || creating) return;
		setCreating(true);
		setErr(null);
		try {
			const payload = {
				items: lines.map((l) => ({
					id: l.id,
					name: l.name,
					qty: l.qty,
					price: l.price
				})),
				area: freeShip ? "บางเมือง–ปากน้ำ (ส่งฟรี)" : void 0
			};
			const o = user ? await createMemberOrder({ data: payload }) : await createGuestOrder({ data: payload });
			setCreated(o);
			localStorage.setItem(LAST_ORDER_KEY, o.orderCode);
		} catch (e) {
			setErr(e instanceof Error ? e.message : "สร้างรหัสออเดอร์ไม่สำเร็จ");
		} finally {
			setCreating(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Drawer.Root, {
		open: shop.cartOpen,
		onOpenChange: (open) => {
			shop.setCartOpen(open);
			if (!open) setErr(null);
		},
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Drawer.Portal, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Drawer.Overlay, { className: "sheet-overlay" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Drawer.Content, {
			className: "sheet",
			"aria-describedby": void 0,
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sheet-handle" }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between px-5 pt-3 pb-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "kicker",
						children: "Your order"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Drawer.Title, {
						className: "font-display text-2xl font-semibold",
						children: "ตะกร้าของคุณ"
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "icon-btn",
						"aria-label": "ปิดตะกร้า",
						onClick: () => shop.setCartOpen(false),
						id: "cart-close",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { size: 18 })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mx-5 mt-1 rounded-2xl bg-bg/60 p-3.5 ring-1 ring-line",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 text-sm",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, {
							size: 16,
							className: freeShip ? "text-em-hi" : "text-gold"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-medium",
							children: shipCopy(shop.total)
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "meter mt-2.5",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: { width: `${fill}%` } })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex-1 overflow-y-auto px-5 py-2",
					children: lines.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "py-10 text-center",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: "/brand/v4/png/512/kratom-bottle.png",
								alt: "",
								className: "mx-auto size-20 object-contain opacity-80"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-3 font-display text-lg",
								children: "ยังไม่มีสินค้า"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "lede mt-1 text-sm",
								children: "เลือกเมนูที่ชอบ แล้วเราจะรีบไปส่งคืนนี้"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "btn btn-gold mt-5",
								onClick: () => shop.add(COMBO.id),
								id: "cart-add-combo",
								children: ["ใส่ชุดคอมโบ ฿", COMBO.price]
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { children: lines.map((line) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
						className: "line-row",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: line.image ?? "/brand/menu-v2/kratom-red.webp",
								alt: ""
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0 flex-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "truncate font-display font-medium",
									children: line.name
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "price text-sm text-gold",
									children: ["฿", line.price * line.qty]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "stepper",
								style: { animation: "none" },
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										"aria-label": `ลด ${line.name}`,
										onClick: () => shop.remove(line.id),
										children: line.qty === 1 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { size: 15 }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { size: 15 })
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: line.qty }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										"aria-label": `เพิ่ม ${line.name}`,
										onClick: () => shop.add(line.id),
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { size: 15 })
									})
								]
							})
						]
					}, line.id)) })
				}),
				lines.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "border-t border-line px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-baseline justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-sm text-muted",
								children: "ค่าส่ง"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-sm font-medium",
								children: freeShip ? "ฟรี" : "คิดตามระยะ"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-1 flex items-baseline justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-display text-lg",
								children: "รวมทั้งหมด"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "price text-3xl text-ink",
								children: ["฿", shop.total]
							})]
						}),
						created && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-3 flex items-center justify-between gap-2 rounded-xl bg-em/15 px-3.5 py-2.5 text-sm ring-1 ring-em/40",
							id: "cart-order-created",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-em-hi",
									children: "สร้างออเดอร์แล้ว"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-mono text-base font-extrabold text-gold",
									children: created.orderCode
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
								to: "/track",
								search: {},
								onClick: () => shop.setCartOpen(false),
								className: "btn btn-primary min-h-10 px-3.5 text-xs",
								id: "cart-goto-track",
								children: ["ติดตาม ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, { size: 14 })]
							})]
						}),
						err && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-2 text-xs text-gold",
							children: err
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
							href: orderUrl,
							target: "_blank",
							rel: "noopener noreferrer",
							className: "btn btn-gold btn-checkout mt-3.5 w-full text-base",
							id: "cart-checkout-line",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: "/brand/ui/ic-line-3d.webp",
									alt: "",
									className: "size-8 object-contain"
								}),
								"ยืนยันสั่งผ่าน LINE ",
								"@880beqva"
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-2.5 flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "btn btn-ghost min-h-11 flex-1 px-3 text-xs",
								onClick: () => void createTrackedOrder(),
								disabled: creating,
								id: "cart-create-order",
								children: [creating ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
									size: 14,
									className: "animate-spin"
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PackageCheck, { size: 15 }), created ? "สร้างรหัสใหม่" : "บันทึก & ติดตามสถานะ"]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "min-h-11 px-3 text-xs text-muted hover:text-ink",
								onClick: () => {
									shop.clear();
									setCreated(null);
								},
								id: "cart-clear",
								children: "ล้างตะกร้า"
							})]
						})
					]
				})
			]
		})] })
	});
}
var KEY = "jaguar-spk-age-ok-v1";
/** Thai law: cannabis & kratom sales are 20+ only. Remember the answer per device. */
function AgeGate() {
	const [open, setOpen] = (0, import_react.useState)(false);
	const [denied, setDenied] = (0, import_react.useState)(false);
	const cardRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		if (!open) return;
		const t = window.setTimeout(() => {
			cardRef.current?.querySelector("button")?.focus();
		}, 50);
		return () => window.clearTimeout(t);
	}, [open, denied]);
	(0, import_react.useEffect)(() => {
		try {
			if (localStorage.getItem(KEY) !== "1") setOpen(true);
		} catch {
			setOpen(true);
		}
	}, []);
	(0, import_react.useEffect)(() => {
		document.documentElement.style.overflow = open ? "hidden" : "";
	}, [open]);
	if (!open) return null;
	const accept = () => {
		try {
			localStorage.setItem(KEY, "1");
		} catch {}
		setOpen(false);
	};
	const trap = (e) => {
		if (e.key !== "Tab" || !cardRef.current) return;
		const items = [...cardRef.current.querySelectorAll("button")];
		if (items.length === 0) {
			e.preventDefault();
			cardRef.current.focus();
			return;
		}
		const first = items[0];
		const last = items[items.length - 1];
		if (e.shiftKey && document.activeElement === first) {
			e.preventDefault();
			last.focus();
		} else if (!e.shiftKey && document.activeElement === last) {
			e.preventDefault();
			first.focus();
		} else if (!cardRef.current.contains(document.activeElement)) {
			e.preventDefault();
			first.focus();
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "gate",
		role: "dialog",
		"aria-modal": "true",
		"aria-labelledby": "gate-title",
		onKeyDown: trap,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "gate-card",
			ref: cardRef,
			tabIndex: -1,
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: "/brand/street/mascot-shout.webp",
					alt: "มาสคอต JAGUAR SPK",
					className: "mx-auto -mt-16 h-36 w-auto object-contain drop-shadow-[0_10px_14px_rgb(0_0_0/0.7)]"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "kicker mt-4",
					children: "JAGUAR SPK · 20+ only"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					id: "gate-title",
					className: "mt-2 font-display text-2xl font-semibold",
					children: "คุณอายุ 20 ปีขึ้นไปหรือไม่?"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "lede mt-2 text-sm",
					children: "เว็บไซต์นี้มีสินค้ากัญชาและเครื่องดื่มสมุนไพร จำหน่ายเฉพาะผู้มีอายุ 20 ปีบริบูรณ์ขึ้นไป ไม่จำหน่ายแก่สตรีมีครรภ์และสตรีให้นมบุตร"
				}),
				denied ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-6 rounded-xl bg-bg/60 p-3 text-sm text-gold ring-1 ring-line",
					children: "ขออภัย เราให้บริการเฉพาะผู้มีอายุ 20 ปีขึ้นไปเท่านั้น"
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-6 grid gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "btn btn-primary w-full",
						onClick: accept,
						id: "age-yes",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { size: 18 }), " ใช่ ฉันอายุ 20+ แล้ว"]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "btn btn-ghost w-full",
						onClick: () => setDenied(true),
						id: "age-no",
						children: "ยังไม่ถึง"
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-4 text-xs text-muted",
					children: "ต้องแสดงบัตรประชาชนตอนรับสินค้า"
				})
			]
		})
	});
}
function AccountButton() {
	const { user, isPending } = useCurrentUserState();
	const [open, setOpen] = (0, import_react.useState)(false);
	const [canSignOut, setCanSignOut] = (0, import_react.useState)(false);
	const box = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => setCanSignOut(!hasGateSessionMarker()), [user]);
	(0, import_react.useEffect)(() => {
		if (!open) return;
		const close = (e) => {
			if (!box.current?.contains(e.target)) setOpen(false);
		};
		const esc = (e) => e.key === "Escape" && setOpen(false);
		document.addEventListener("pointerdown", close);
		document.addEventListener("keydown", esc);
		return () => {
			document.removeEventListener("pointerdown", close);
			document.removeEventListener("keydown", esc);
		};
	}, [open]);
	const [mounted, setMounted] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => setMounted(true), []);
	if (!mounted || isPending) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "icon-btn opacity-40",
		"aria-hidden": true
	});
	if (!user) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
		to: "/login",
		className: "icon-btn",
		"aria-label": "เข้าสู่ระบบสมาชิก",
		id: "header-login",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
			src: "/brand/ui/ic-user.webp",
			alt: "",
			className: "icon-img"
		})
	});
	const initial = (user.displayName || user.primaryEmail || "?").trim().charAt(0).toUpperCase();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "relative",
		ref: box,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
			type: "button",
			className: "icon-btn !bg-em font-display font-extrabold !text-white",
			"aria-label": "บัญชีของฉัน",
			"aria-expanded": open,
			onClick: () => setOpen((o) => !o),
			id: "header-account",
			children: initial
		}), open && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "gate-card absolute right-0 top-14 z-50 w-64 !p-4 text-left",
			style: { animation: "none" },
			id: "account-menu",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "truncate font-display font-bold",
					children: user.displayName || "สมาชิก"
				}),
				user.primaryEmail && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "truncate text-xs text-muted",
					children: user.primaryEmail
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
					to: "/card",
					className: "btn btn-ghost mt-3 w-full",
					onClick: () => setOpen(false),
					id: "account-card",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Ticket, { size: 16 }), " บัตรสะสมแต้มของฉัน"]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
					to: "/track",
					className: "btn btn-ghost mt-2 w-full",
					onClick: () => setOpen(false),
					id: "account-track",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { size: 16 }), " ติดตามออเดอร์"]
				}),
				canSignOut && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "btn btn-ghost mt-2 w-full",
					onClick: async () => {
						setOpen(false);
						try {
							await signOut("/");
						} catch {
							window.location.assign("/");
						}
					},
					id: "account-signout",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogOut, { size: 16 }), " ออกจากระบบ"]
				})
			]
		})]
	});
}
function ShopShell({ children }) {
	const path = useRouterState({ select: (s) => s.location.pathname });
	const routerHash = useRouterState({ select: (s) => s.location.hash });
	const [hash, setHash] = (0, import_react.useState)("");
	(0, import_react.useEffect)(() => setHash(routerHash), [routerHash]);
	const shop = useShop();
	const [scrolled, setScrolled] = (0, import_react.useState)(false);
	const [bump, setBump] = (0, import_react.useState)(false);
	const prevCount = (0, import_react.useRef)(shop.count);
	(0, import_react.useEffect)(() => {
		const onScroll = () => setScrolled(window.scrollY > 24);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);
	(0, import_react.useEffect)(() => {
		if ((shop.count > prevCount.current || shop.pulseTick > 0) && shop.count > 0) {
			setBump(true);
			const t = window.setTimeout(() => setBump(false), 480);
			prevCount.current = shop.count;
			return () => window.clearTimeout(t);
		}
		prevCount.current = shop.count;
	}, [shop.count, shop.pulseTick]);
	const onHome = path === "/";
	const menuOn = onHome && hash === "menu";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "safe-dock min-h-dvh",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
				className: `topbar ${scrolled || !onHome ? "is-scrolled" : ""}`,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "wrap flex h-16 items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: "/",
						className: "flex min-w-0 items-center gap-2.5 text-ink no-underline",
						id: "nav-logo",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/brand/logo-hd-2026/logo-nav.webp",
							alt: "JAGUAR SPK",
							width: 512,
							height: 226,
							className: "h-12 w-auto object-contain drop-shadow-[0_3px_0_rgb(0_0_0/0.6)]"
						})
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
								href: LINE_URL,
								target: "_blank",
								rel: "noopener noreferrer",
								className: "icon-btn hidden sm:grid",
								"aria-label": "แชท LINE",
								id: "header-line",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: "/brand/ui/ic-line-3d.webp",
									alt: "",
									className: "icon-img"
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccountButton, {}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								className: `icon-btn ${bump ? "bag-bounce" : ""}`,
								"aria-label": `ตะกร้า ${shop.count} ชิ้น`,
								onClick: () => shop.setCartOpen(true),
								id: "header-cart",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: "/brand/ui/ic-bag.webp",
									alt: "",
									className: "icon-img"
								}), shop.count > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `badge-count ${bump ? "pop" : ""}`,
									children: shop.count
								})]
							})
						]
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", { children }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "dock",
				children: [shop.count > 0 && !shop.cartOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: `cartbar ${bump ? "cartbar-pop" : ""}`,
					onClick: () => shop.setCartOpen(true),
					id: "dock-cartbar",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/brand/ui/ic-bag.webp",
							alt: "",
							className: "size-10 shrink-0 object-contain drop-shadow-[0_3px_0_rgb(0_0_0/0.5)]"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "leading-tight",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "block text-xs opacity-60",
								children: [shop.count, " ชิ้นในตะกร้า"]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "price block text-lg",
								children: ["฿", shop.total]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "cartbar-go",
							children: ["ดูตะกร้า ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, { size: 16 })]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("nav", {
					className: "nav",
					"aria-label": "เมนูหลัก",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
							to: "/",
							hash: "",
							className: `nav-link ${onHome && !menuOn ? "is-on" : ""}`,
							id: "dock-home",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: "/brand/ui/ic-home.webp",
								alt: "",
								className: "nav-ic"
							}), "หน้าแรก"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
							to: "/",
							hash: "menu",
							className: `nav-link ${menuOn ? "is-on" : ""}`,
							id: "dock-menu",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: "/brand/ui/ic-menu.webp",
								alt: "",
								className: "nav-ic"
							}), "เมนู"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
							to: "/card",
							className: `nav-link ${path === "/card" ? "is-on" : ""}`,
							id: "dock-kratom-card",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: "/brand/ui/ic-stamp-coin.webp",
								alt: "",
								className: "nav-ic"
							}), "บัตรแต้ม"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
							to: "/cannabis-card",
							className: `nav-link ${path === "/cannabis-card" ? "is-on" : ""}`,
							id: "dock-cannabis-card",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: "/brand/ui/ic-cannabis-pass.webp",
								alt: "",
								className: "nav-ic"
							}), "บัตรกัญชา"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
							href: LINE_URL,
							target: "_blank",
							rel: "noopener noreferrer",
							className: "nav-link",
							id: "dock-line",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: "/brand/ui/ic-line-3d.webp",
								alt: "",
								className: "nav-ic"
							}), "LINE"]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartSheet, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AgeGate, {})
		]
	});
}
var styles_default = "/assets/styles-C4HEz98x.css";
var APP_NAME = "JAGUAR SPK";
var Route$7 = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1"
			},
			{ title: APP_NAME },
			{
				name: "description",
				content: "เครื่องดื่มสมุนไพรและบัตรสมาชิก JAGUAR SPK เปิด 24 ชม. ซอยบุญศิริ 6 สมุทรปราการ ส่งฟรีเมื่อครบ 150฿"
			},
			{
				name: "theme-color",
				content: "#060807"
			}
		],
		links: [
			{
				rel: "preconnect",
				href: "https://fonts.googleapis.com"
			},
			{
				rel: "preconnect",
				href: "https://fonts.gstatic.com",
				crossOrigin: "anonymous"
			},
			{
				rel: "stylesheet",
				href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&family=Kanit:ital,wght@0,500;0,600;0,700;0,800;1,700;1,800&display=swap"
			},
			{
				rel: "icon",
				href: "/favicon.ico",
				sizes: "any"
			},
			{
				rel: "icon",
				type: "image/png",
				sizes: "64x64",
				href: "/favicon.png"
			},
			{
				rel: "icon",
				type: "image/svg+xml",
				href: "/favicon.svg"
			},
			{
				rel: "stylesheet",
				href: styles_default
			},
			{
				rel: "manifest",
				href: "/__grok/manifest.webmanifest"
			},
			{
				rel: "apple-touch-icon",
				sizes: "180x180",
				href: "/apple-touch-icon.png"
			},
			{
				rel: "apple-touch-icon",
				href: "/__grok/icon-180.png"
			}
		]
	}),
	component: () => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("html", {
		lang: "th",
		suppressHydrationWarning: true,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("head", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HeadContent, {}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("body", { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PreviewHostBridge, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AuthProvider, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShopProvider, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShopShell, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Outlet, {}) }) }) }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scripts, {})
		] })]
	})
});
var $$splitComponentImporter$5 = () => import("./routes-DJlbUrZQ.mjs");
var Route$6 = createFileRoute("/")({
	head: () => ({ meta: [{ title: "JAGUAR SPK · ส่งเครื่องดื่มสมุนไพรและกัญชาตอนเที่ยงคืน สมุทรปราการ" }, {
		name: "description",
		content: "JAGUAR SPK มิดไนท์เดลิเวอรี่ น้ำกระท่อม 1 ลิตรและดอกกัญชาคัดเกรด เปิด 24 ชม. ส่งฟรีบางเมือง–ปากน้ำเมื่อครบ 150฿ สำหรับผู้มีอายุ 20 ปีขึ้นไป"
	}] }),
	component: lazyRouteComponent($$splitComponentImporter$5, "component")
});
var $$splitComponentImporter$4 = () => import("./cannabis-card-BQX6rjR_.mjs");
var Route$5 = createFileRoute("/cannabis-card")({
	head: () => ({ meta: [{ title: "บัตรกัญชา · JAGUAR SPK" }] }),
	component: lazyRouteComponent($$splitComponentImporter$4, "component")
});
var $$splitComponentImporter$3 = () => import("./card-B9Te3_XD.mjs");
var Route$4 = createFileRoute("/card")({
	head: () => ({ meta: [{ title: "บัตรกระท่อม · JAGUAR SPK" }] }),
	component: lazyRouteComponent($$splitComponentImporter$3, "component")
});
var $$splitComponentImporter$2 = () => import("./login-Dw8kJig7.mjs");
var Route$3 = createFileRoute("/login")({
	validateSearch: (s) => {
		return { next: typeof s.next === "string" && s.next.startsWith("/") && !s.next.startsWith("//") ? s.next : void 0 };
	},
	head: () => ({ meta: [{ title: "เข้าสู่ระบบ · JAGUAR SPK" }] }),
	component: lazyRouteComponent($$splitComponentImporter$2, "component")
});
/** Same key the auth client reads; the preview iframe can't keep cookies, so keep the bearer. */
var $$splitComponentImporter$1 = () => import("./promo-Dl7r-JJZ.mjs");
var Route$2 = createFileRoute("/promo")({
	head: () => ({ meta: [{ title: "โปรเด็ดคืนนี้ · JAGUAR SPK" }, {
		name: "description",
		content: "รวมโปรโมชัน JAGUAR SPK: คอมโบ 150฿ ส่งฟรี, ซุปเปอร์บูฟ 3 กรัม 100฿, 3 ขวดส่งฟรี และสะสม 10 แถม 1"
	}] }),
	component: lazyRouteComponent($$splitComponentImporter$1, "component")
});
var $$splitComponentImporter = () => import("./staff-9pyxh4jf.mjs");
var Route$1 = createFileRoute("/staff")({
	head: () => ({ meta: [{ title: "พนักงาน · ปั๊มแต้ม · JAGUAR SPK" }, {
		name: "robots",
		content: "noindex"
	}] }),
	component: lazyRouteComponent($$splitComponentImporter, "component")
});
var Route = createFileRoute("/api/auth/$")({ server: { handlers: {
	GET: ({ request }) => auth.handler(request),
	POST: ({ request }) => auth.handler(request)
} } });
var rootRouteChildren = {
	IndexRoute: Route$6.update({
		id: "/",
		path: "/",
		getParentRoute: () => Route$7
	}),
	CannabisCardRoute: Route$5.update({
		id: "/cannabis-card",
		path: "/cannabis-card",
		getParentRoute: () => Route$7
	}),
	CardRoute: Route$4.update({
		id: "/card",
		path: "/card",
		getParentRoute: () => Route$7
	}),
	LoginRoute: Route$3.update({
		id: "/login",
		path: "/login",
		getParentRoute: () => Route$7
	}),
	PromoRoute: Route$2.update({
		id: "/promo",
		path: "/promo",
		getParentRoute: () => Route$7
	}),
	StaffRoute: Route$1.update({
		id: "/staff",
		path: "/staff",
		getParentRoute: () => Route$7
	}),
	TrackRoute: Route$8.update({
		id: "/track",
		path: "/track",
		getParentRoute: () => Route$7
	}),
	ApiAuthSplatRoute: Route.update({
		id: "/api/auth/$",
		path: "/api/auth/$",
		getParentRoute: () => Route$7
	})
};
var routeTree = Route$7._addFileChildren(rootRouteChildren)._addFileTypes();
var router_exports = /* @__PURE__ */ __exportAll({ getRouter: () => getRouter });
function getRouter() {
	return createRouter({
		routeTree,
		rewrite: previewPathRewrite(),
		defaultErrorComponent: AppErrorComponent
	});
}
//#endregion
export { createSsrRpc as C, trackOrder as S, staffListOrders as _, shipCopy as a, staffShiftSummary as b, LINE_ID as c, MENU as d, getMyOrders as f, staffDashboard as g, staffCreatePosSale as h, useCurrentUserState as i, LINE_URL as l, staffCloseShift as m, Route$3 as n, useShop as o, parseOrderCode as p, LAST_ORDER_KEY as r, COMBO as s, router_exports as t, MAPS_URL as u, staffResetMenuItem as v, staffUpdateOrderStatus as x, staffSaveMenuItem as y };
