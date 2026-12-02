import { i as __toESM } from "../_runtime.mjs";
import { J as require_react, S as require_jsx_runtime, _ as lazyRouteComponent, b as Link, d as Scripts, f as HeadContent, g as Outlet, h as createRouter, p as useRouterState, v as createFileRoute, x as useRouter, y as createRootRoute } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as TriangleAlert } from "../_libs/lucide-react.mjs";
import { a as union, i as string, n as number, r as object, t as literal } from "../_libs/zod.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/router-CE4t3Kxt.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var __defProp = Object.defineProperty;
var __exportAll = (all, no_symbols) => {
	let target = {};
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!no_symbols) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return target;
};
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
		image: "/brand/menu/kratom-red.webp"
	},
	{
		id: "silver",
		name: "สูตรเงิน 1L",
		tag: "นุ่มละมุน",
		price: 50,
		cat: "bottle",
		image: "/brand/menu/kratom-silver.webp"
	},
	{
		id: "kai",
		name: "สูตรไก่ 1L",
		tag: "เข้มข้นจัดเต็ม",
		price: 50,
		cat: "bottle",
		image: "/brand/menu/kratom-kai.webp"
	},
	{
		id: "king",
		name: "คิง (King) 1G",
		tag: "ท็อปเชลฟ์",
		price: 40,
		cat: "flower",
		image: "/brand/menu/cannabis-king.webp"
	},
	{
		id: "superboof",
		name: "ซุปเปอร์บูฟ 3G",
		tag: "โปร 3G ร้อย",
		price: 100,
		cat: "flower",
		image: "/brand/menu/cannabis-superboof.webp"
	},
	{
		id: "mochi",
		name: "โมชิ (Moshi) 1G",
		tag: "แน่นหอมนุ่ม",
		price: 25,
		cat: "flower",
		image: "/brand/menu/cannabis-mochi.webp"
	},
	{
		id: "miami",
		name: "ไมอามี่ 1G",
		tag: "สดชื่นสายเขียว",
		price: 20,
		cat: "flower",
		image: "/brand/menu/cannabis-miami.webp"
	},
	{
		id: "trim",
		name: "ทริม (Trim) 1G",
		tag: "สายประหยัด",
		price: 15,
		cat: "flower",
		image: "/brand/menu/cannabis-trim.webp"
	}
];
var COMBO = {
	id: "combo-150",
	name: "ชุดคอมโบ 150฿",
	price: 150
};
function findProduct(id) {
	if (id === COMBO.id) return COMBO;
	return MENU.find((item) => item.id === id);
}
function lineMessage(lines, total) {
	return `สั่ง JAGUAR SPK\n${lines.length === 0 ? "สนใจสั่ง JAGUAR SPK" : lines.map((line) => `- ${line.name} x${line.qty} = ${line.price * line.qty}฿`).join("\n")}\nรวม ${total}฿\n${total >= 150 ? "ส่งฟรีบางเมือง–ปากน้ำ" : total === 0 ? "ยังไม่เลือกสินค้า" : `ขาดอีก ${150 - total}฿ ถึงส่งฟรี`}\nซอยบุญศิริ 6`;
}
function lineOrderUrl(text) {
	return `https://line.me/R/oaMessage/${LINE_ID}/?${encodeURIComponent(text)}`;
}
var KEY = "jaguar-spk-shop-v1";
var EMPTY = {
	kratom: 0,
	cannabis: 0,
	member: "",
	cart: []
};
function clampStamp(value) {
	const n = typeof value === "number" ? value : Number(value);
	if (!Number.isFinite(n)) return 0;
	return Math.max(0, Math.min(10, Math.floor(n)));
}
function memberId() {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
	let id = "JG-";
	for (let i = 0; i < 6; i += 1) id += alphabet[Math.floor(Math.random() * 32)];
	return id;
}
function sanitize(raw) {
	const data = raw && typeof raw === "object" ? raw : {};
	const cart = Array.isArray(data.cart) ? data.cart.flatMap((line) => {
		if (!line || typeof line !== "object") return [];
		const id = "id" in line && typeof line.id === "string" ? line.id : "";
		const qty = "qty" in line && typeof line.qty === "number" ? Math.floor(line.qty) : 0;
		if (!findProduct(id) || qty < 1) return [];
		return [{
			id,
			qty: Math.min(99, qty)
		}];
	}) : [];
	const member = typeof data.member === "string" && /^JG-[A-Z0-9]{6}$/.test(data.member) ? data.member : memberId();
	return {
		kratom: clampStamp(data.kratom),
		cannabis: clampStamp(data.cannabis),
		member,
		cart
	};
}
var ShopContext = (0, import_react.createContext)(null);
function ShopProvider({ children }) {
	const [state, setState] = (0, import_react.useState)(EMPTY);
	const [ready, setReady] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		try {
			const raw = localStorage.getItem(KEY);
			setState(raw ? sanitize(JSON.parse(raw)) : sanitize({}));
		} catch {
			setState(sanitize({}));
		}
		setReady(true);
	}, []);
	(0, import_react.useEffect)(() => {
		if (!ready) return;
		localStorage.setItem(KEY, JSON.stringify(state));
	}, [ready, state]);
	const api = (0, import_react.useMemo)(() => {
		const total = state.cart.reduce((sum, line) => {
			const product = findProduct(line.id);
			return sum + (product ? product.price * line.qty : 0);
		}, 0);
		const count = state.cart.reduce((sum, line) => sum + line.qty, 0);
		return {
			ready,
			member: state.member,
			cart: state.cart,
			total,
			count,
			stamps: {
				kratom: state.kratom,
				cannabis: state.cannabis
			},
			add: (id) => {
				if (!findProduct(id)) return;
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
			})),
			pump: (kind) => {
				setState((prev) => ({
					...prev,
					[kind]: prev[kind] >= 10 ? prev[kind] : prev[kind] + 1
				}));
			},
			redeem: (kind) => {
				setState((prev) => prev[kind] >= 10 ? {
					...prev,
					[kind]: 0
				} : prev);
			}
		};
	}, [ready, state]);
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
var QUICK = [
	{
		href: "/#menu",
		label: "น้ำสมุนไพร",
		icon: "/brand/v4/png/128/kratom-bottle.png"
	},
	{
		href: "/card",
		label: "บัตรกระท่อม",
		icon: "/brand/v4/png/128/kratom-leaf.png"
	},
	{
		href: "/cannabis-card",
		label: "บัตรกัญชา",
		icon: "/brand/v4/png/128/cannabis-pass.png"
	},
	{
		href: "/#ship",
		label: "ส่งฟรี 150฿",
		icon: "/brand/v4/png/128/delivery-24h.png"
	},
	{
		href: "/card",
		label: "ครบ 10 ฟรี 1",
		icon: "/brand/v4/png/128/reward-gift.png"
	},
	{
		href: "/#menu",
		label: "โปร 3G ร้อย",
		icon: "/brand/v4/png/128/spark-bonus.png",
		add: "superboof"
	},
	{
		href: "line",
		label: "ทักไลน์ร้าน",
		icon: "/brand/v4/png/128/line-chat.png"
	},
	{
		href: "maps",
		label: "ซอยบุญศิริ 6",
		icon: "/brand/v4/png/128/map-pin-spk.png"
	}
];
function ShopShell({ children }) {
	const path = useRouterState({ select: (s) => s.location.pathname });
	const { count } = useShop();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "page-scrim safe-dock",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
				className: "sticky top-0 z-40 border-b border-line bg-bg/75 backdrop-blur-xl",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
						to: "/",
						className: "flex min-w-0 items-center gap-2.5 text-ink",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/brand/logo-hd-2026/jaguar_spk_logo_street_badge.png",
							alt: "",
							className: "size-11 object-contain"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "truncate font-display text-xl font-extrabold tracking-wide",
							children: ["JAGUAR ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-em-hi",
								children: "SPK"
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 text-xs font-bold text-em-hi",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "inline-block size-2 rounded-full bg-em-hi",
								"aria-hidden": true
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "hidden sm:inline",
								children: "เปิด 24 ชม. · ซอยบุญศิริ 6"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
								to: "/",
								hash: "ship",
								className: "rounded-full border border-line px-3 py-2 text-gold",
								children: ["ตะกร้า ", count]
							})
						]
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
				className: "mx-auto w-full max-w-5xl px-4",
				children
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
				className: "dock-fixed",
				"aria-label": "เมนูลัด",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "dock-nav",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
							to: "/",
							className: `dock-link ${path === "/" ? "is-on" : ""}`,
							children: "หน้าแรก"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
							to: "/",
							hash: "menu",
							className: "dock-link",
							children: "เมนู"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
							to: "/card",
							className: `dock-link dock-center ${path === "/card" ? "is-on" : ""}`,
							children: "แต้ม"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
							to: "/cannabis-card",
							className: `dock-link ${path === "/cannabis-card" ? "is-on" : ""}`,
							children: "กัญชา"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
							href: LINE_URL,
							target: "_blank",
							rel: "noopener noreferrer",
							className: "dock-link",
							children: "LINE"
						})
					]
				})
			})
		]
	});
}
var styles_default = "/assets/styles-CZoN2QUM.css";
var APP_NAME = "JAGUAR SPK";
var Route$3 = createRootRoute({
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
				content: "#00a651"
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
				href: "https://fonts.googleapis.com/css2?family=Kanit:wght@600;700;800&family=Prompt:wght@400;500;600;700&display=swap"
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
				href: "/__grok/icon-180.png"
			},
			{
				rel: "apple-touch-icon",
				href: "/icons/apple-touch-icon.png"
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
var $$splitComponentImporter$2 = () => import("./routes-FlSq6DNX.mjs");
var Route$2 = createFileRoute("/")({ component: lazyRouteComponent($$splitComponentImporter$2, "component") });
var $$splitComponentImporter$1 = () => import("./cannabis-card-Dj_gM3CM.mjs");
var Route$1 = createFileRoute("/cannabis-card")({
	head: () => ({ meta: [{ title: "บัตรกัญชา · JAGUAR SPK" }] }),
	component: lazyRouteComponent($$splitComponentImporter$1, "component")
});
var $$splitComponentImporter = () => import("./card-3s8e6QI_.mjs");
var Route = createFileRoute("/card")({
	head: () => ({ meta: [{ title: "บัตรกระท่อม · JAGUAR SPK" }] }),
	component: lazyRouteComponent($$splitComponentImporter, "component")
});
var rootRouteChildren = {
	IndexRoute: Route$2.update({
		id: "/",
		path: "/",
		getParentRoute: () => Route$3
	}),
	CannabisCardRoute: Route$1.update({
		id: "/cannabis-card",
		path: "/cannabis-card",
		getParentRoute: () => Route$3
	}),
	CardRoute: Route.update({
		id: "/card",
		path: "/card",
		getParentRoute: () => Route$3
	})
};
var routeTree = Route$3._addFileChildren(rootRouteChildren)._addFileTypes();
var router_exports = /* @__PURE__ */ __exportAll({ getRouter: () => getRouter });
function getRouter() {
	return createRouter({
		routeTree,
		rewrite: previewPathRewrite(),
		defaultErrorComponent: AppErrorComponent
	});
}
//#endregion
export { COMBO as a, MAPS_URL as c, lineMessage as d, lineOrderUrl as f, useShop as i, MENU as l, QUICK as n, LINE_ID as o, shipCopy as r, LINE_URL as s, router_exports as t, findProduct as u };
