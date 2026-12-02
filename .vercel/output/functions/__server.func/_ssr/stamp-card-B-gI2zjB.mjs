import { i as __toESM } from "../_runtime.mjs";
import { J as require_react, S as require_jsx_runtime, b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { i as useShop } from "./router-CE4t3Kxt.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/stamp-card-B-gI2zjB.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var TITLES = {
	kratom: "บัตรกระท่อม",
	cannabis: "บัตรกัญชา"
};
function QrNight({ kind, points, member, open, onClose }) {
	const [src, setSrc] = (0, import_react.useState)("");
	const code = `JAGUARSPK|${kind === "kratom" ? "KRATOM" : "CANNABIS"}|${member || "GUEST"}|${points}/10`;
	(0, import_react.useEffect)(() => {
		if (!open) return;
		const prev = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		const onKey = (event) => {
			if (event.key === "Escape") onClose();
		};
		window.addEventListener("keydown", onKey);
		return () => {
			document.body.style.overflow = prev;
			window.removeEventListener("keydown", onKey);
		};
	}, [open, onClose]);
	(0, import_react.useEffect)(() => {
		if (!open) return;
		let alive = true;
		setSrc("");
		import("../_libs/qrcode.mjs").then((n) => /* @__PURE__ */ __toESM(n.t())).then((mod) => {
			return mod.default.toDataURL(code, {
				margin: 2,
				width: 720,
				errorCorrectionLevel: "H",
				color: {
					dark: "#111311",
					light: "#ffffff"
				}
			});
		}).then((url) => {
			if (alive) setSrc(url);
		});
		return () => {
			alive = false;
		};
	}, [open, code]);
	if (!open) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 overflow-y-auto bg-scan text-scan-ink",
		role: "dialog",
		"aria-modal": "true",
		"aria-label": "คิวอาร์สแกนกลางคืน",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex min-h-full flex-col items-center justify-center gap-5 px-5 py-8",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "font-display text-2xl font-extrabold",
					children: TITLES[kind]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-center text-sm font-semibold",
					children: "พื้นขาวเต็มจอ · ให้พนักงานสแกนตอนกลางคืน"
				}),
				src ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src,
					alt: `คิวอาร์${TITLES[kind]} ${points} จาก 10`,
					className: "w-full max-w-xs bg-scan"
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid size-64 place-items-center text-sm font-semibold",
					children: "กำลังสร้างคิวอาร์…"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-center font-display text-xl font-extrabold",
					children: [points, " / 10"]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "max-w-xs break-all text-center font-mono text-xs",
					children: code
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onClose,
					className: "mt-2 h-12 min-w-40 rounded-full bg-bg px-6 font-display text-base font-extrabold text-ink",
					children: "ปิดหน้าสแกน"
				})
			]
		})
	});
}
var COPY = {
	kratom: {
		title: "บัตรกระท่อม",
		kicker: "น้ำกระท่อม 1L",
		skin: "skin-kratom",
		other: "cannabis",
		otherLabel: "ไปบัตรกัญชา",
		otherTo: "/cannabis-card"
	},
	cannabis: {
		title: "บัตรกัญชา",
		kicker: "ดอกสมุนไพร",
		skin: "skin-flower",
		other: "kratom",
		otherLabel: "ไปบัตรกระท่อม",
		otherTo: "/card"
	}
};
function coinSrc(index, points) {
	if (index === 10) return "/ui/street-emerald-2026/stamps/stamp-free-10-street.png";
	if (index <= points) return "/ui/street-emerald-2026/stamps/stamp-stamped-emerald.png";
	return `/ui/street-emerald-2026/stamps/stamp-0${index}-street.png`;
}
function StampCard({ kind }) {
	const shop = useShop();
	const copy = COPY[kind];
	const points = shop.stamps[kind];
	const ready = points >= 10;
	const [night, setNight] = (0, import_react.useState)(false);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "grid items-start gap-6 lg:grid-cols-2",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "kicker",
					children: ["สมาชิก ", shop.member || "····"]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "mt-3 font-display text-4xl font-extrabold leading-none",
					children: copy.title
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-3 max-w-md text-sm leading-relaxed text-muted",
					children: "ปั๊มครบ 10 ช่อง รับคูปองแถมฟรี 1 · ครบ 100฿ = 1 แต้ม · 97/56 ซอยบุญศิริ 6 สมุทรปราการ"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-5 flex flex-wrap gap-3",
					children: [ready ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "plate plate-cream h-12 w-44 text-sm",
						onClick: () => shop.redeem(kind),
						children: "ใช้คูปองฟรี 1"
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "plate plate-em h-12 w-44 text-sm",
						onClick: () => shop.pump(kind),
						children: "+ ปั๊ม 1 แต้ม"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: copy.otherTo,
						className: "plate plate-cream h-12 w-44 text-sm",
						children: copy.otherLabel
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "bounce-qr plate plate-em mt-4 h-14 w-full max-w-sm text-base",
					onClick: () => setNight(true),
					children: "เปิด QR สแกนกลางคืน"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: "/ui/street-emerald-2026/wallet_cards/ticket-free-1-street.png",
					alt: "คูปอง FREE แถมฟรี 1",
					className: `mt-5 w-full max-w-sm transition-opacity duration-200 ${ready ? "opacity-100" : "opacity-40"}`
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 text-xs font-semibold text-gold",
					children: ready ? "คูปองพร้อมใช้ · แสดง QR ให้พนักงานสแกน" : "คูปองจะสว่างเมื่อครบ 10 แต้ม"
				})
			] }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `vip-stage ${copy.skin}`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "vip-scrim" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "relative z-10 flex h-full flex-col justify-between gap-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs font-bold text-em-hi",
								children: copy.kicker
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-display text-xl font-extrabold",
								children: "บัตรสะสมแต้ม"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "font-display text-lg font-extrabold text-gold",
								children: [
									points,
									" / ",
									10
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-5 gap-2 rounded-2xl bg-bg/55 p-2.5 backdrop-blur-sm",
							children: Array.from({ length: 10 }, (_, i) => {
								const n = i + 1;
								const src = coinSrc(n, points);
								return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src,
									alt: n === 10 ? "ช่องแถมฟรี" : n <= points ? `แต้มที่ ${n} ปั๊มแล้ว` : `ช่องที่ ${n} ว่าง`,
									className: "aspect-square w-full object-contain"
								}, src + n);
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-ink/80",
							children: "JAGUAR SPK · SAMUT PRAKAN · 24H"
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrNight, {
				kind,
				points,
				member: shop.member,
				open: night,
				onClose: () => setNight(false)
			})
		]
	});
}
//#endregion
export { StampCard as t };
