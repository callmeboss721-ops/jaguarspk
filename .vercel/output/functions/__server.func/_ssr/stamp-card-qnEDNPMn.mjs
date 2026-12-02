import { o as __toESM } from "../_runtime.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as require_jsx_runtime } from "../_libs/radix-ui__react-context+react.mjs";
import { a as qrPayload } from "./loyalty-api-CRNtfvr2.mjs";
import { L as LoaderCircle, R as History, b as QrCode, m as ShieldCheck, v as RefreshCw } from "../_libs/lucide-react.mjs";
import { t as useMyCard } from "./use-my-card-CYmeGbUr.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/stamp-card-qnEDNPMn.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var TITLES = {
	kratom: "บัตรกระท่อม",
	cannabis: "บัตรกัญชา"
};
/** Full-screen white QR for scanning in the dark. Live: re-renders as staff stamps. */
function QrNight({ kind, points, memberCode, open, flash, onClose }) {
	const [src, setSrc] = (0, import_react.useState)("");
	const code = qrPayload(memberCode);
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
		import("../_libs/qrcode.mjs").then((n) => /* @__PURE__ */ __toESM(n.t())).then((mod) => mod.default.toDataURL(code, {
			margin: 2,
			width: 720,
			errorCorrectionLevel: "M",
			color: {
				dark: "#111311",
				light: "#ffffff"
			}
		})).then((url) => {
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
			className: "flex min-h-full flex-col items-center justify-center gap-4 px-5 py-8",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "font-display text-2xl font-extrabold",
					children: TITLES[kind]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-center text-sm font-semibold",
					children: "ให้พนักงานสแกนเพื่อปั๊มแต้ม · หน้านี้อัปเดตเองอัตโนมัติ"
				}),
				src ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src,
					alt: `คิวอาร์สมาชิก ${memberCode}`,
					className: "w-full max-w-xs bg-scan"
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid size-64 place-items-center text-sm font-semibold",
					children: "กำลังสร้างคิวอาร์…"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-center font-display text-3xl font-extrabold tracking-wider",
					id: "qr-member",
					children: memberCode
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: `text-center font-display text-xl font-extrabold ${flash ? "qr-flash" : ""}`,
					id: "qr-points",
					children: flash ?? `${points} / 10 แต้ม`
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
		otherLabel: "ไปบัตรกัญชา",
		otherTo: "/cannabis-card",
		next: "/card"
	},
	cannabis: {
		title: "บัตรกัญชา",
		kicker: "ดอกสมุนไพร",
		skin: "skin-flower",
		otherLabel: "ไปบัตรกระท่อม",
		otherTo: "/card",
		next: "/cannabis-card"
	}
};
function coinSrc(index, points) {
	if (index === 10) return "/ui/street-emerald-2026/stamps/stamp-free-10-street.png";
	if (index <= points) return "/ui/street-emerald-2026/stamps/stamp-stamped-emerald.png";
	return `/ui/street-emerald-2026/stamps/stamp-0${index}-street.png`;
}
var ACTION_LABEL = {
	stamp: "ปั๊มแต้ม",
	redeem: "แลกของฟรี",
	adjust: "แก้ไขแต้ม"
};
function when(ts) {
	const d = new Date(ts.includes("T") ? ts : ts.replace(" ", "T"));
	if (Number.isNaN(d.getTime())) return ts;
	return new Intl.DateTimeFormat("th-TH", {
		day: "numeric",
		month: "short",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: "Asia/Bangkok"
	}).format(d);
}
function StampCard({ kind }) {
	const copy = COPY[kind];
	const [night, setNight] = (0, import_react.useState)(false);
	const my = useMyCard(night ? 3e3 : 2e4);
	const points = my.card?.balances[kind] ?? 0;
	const ready = points >= 10;
	const [flash, setFlash] = (0, import_react.useState)(null);
	const prev = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		if (!my.card) return;
		const before = prev.current;
		prev.current = points;
		if (before === null || before === points) return;
		setFlash(points > before ? `+${points - before} แต้ม!` : points === 0 && before >= 10 ? "แลกของฟรีแล้ว!" : "อัปเดตแต้มแล้ว");
		const t = window.setTimeout(() => setFlash(null), 3200);
		return () => window.clearTimeout(t);
	}, [my.card, points]);
	if (my.loading) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "grid gap-6 lg:grid-cols-2",
		"aria-busy": "true",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "panel grid min-h-60 place-items-center p-6 text-muted",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "animate-spin" })
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "vip-stage skin-kratom opacity-40" })]
	});
	if (my.signedOut) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "panel mx-auto max-w-lg p-6 text-center",
		id: "card-signin",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
				src: "/brand/street/mascot-shout.webp",
				alt: "",
				className: "mx-auto h-36 w-auto object-contain"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "kicker mt-3",
				children: "Jaguar Club"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "mt-1 font-display text-3xl font-extrabold italic",
				children: copy.title
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "lede mt-2",
				children: "เข้าสู่ระบบเพื่อเปิดบัตรสะสมแต้ม แต้มเก็บบนระบบ ใช้ได้ทุกเครื่อง ไม่หายแม้เปลี่ยนมือถือ"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
				to: "/login",
				search: { next: copy.next },
				className: "btn btn-primary mt-6 w-full",
				id: "card-signin-cta",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { size: 18 }), " เข้าสู่ระบบ / สมัครฟรี"]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-3 text-xs text-muted",
				children: [
					"ทุก ฿100 = 1 แต้ม · ครบ ",
					10,
					" แถมฟรี 1 · พนักงานเป็นผู้ปั๊มแต้ม"
				]
			})
		]
	});
	if (!my.card) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "panel mx-auto max-w-lg p-6 text-center",
		role: "alert",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "font-display text-xl",
				children: "โหลดบัตรไม่สำเร็จ"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "lede mt-1 text-sm",
				children: my.error ?? "ลองใหม่อีกครั้ง"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "btn btn-ghost mt-4",
				onClick: () => void my.refresh(),
				id: "card-retry",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { size: 16 }), " ลองใหม่"]
			})
		]
	});
	const history = my.card.history.filter((e) => e.kind === kind);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "grid items-start gap-6 lg:grid-cols-2",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "kicker",
					id: "member-code",
					children: ["สมาชิก ", my.card.memberCode]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "mt-3 font-display text-4xl font-extrabold italic leading-none",
					children: copy.title
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "mt-3 max-w-md text-sm leading-relaxed text-muted",
					children: [
						"ทุก ฿100 = 1 แต้ม · ปั๊มครบ ",
						10,
						" ช่องรับฟรี 1 · แสดง QR ให้พนักงานสแกนเพื่อปั๊มแต้มหรือแลกของ"
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "bounce-qr plate plate-em mt-5 h-14 w-full max-w-sm text-base",
					onClick: () => setNight(true),
					id: "open-qr",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrCode, {
							size: 20,
							className: "mr-2"
						}),
						" ",
						ready ? "แสดง QR รับของฟรี" : "แสดง QR ให้พนักงานสแกน"
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: "/ui/street-emerald-2026/wallet_cards/ticket-free-1-street.png",
					alt: "คูปอง FREE แถมฟรี 1",
					className: `mt-5 w-full max-w-sm transition-opacity duration-200 ${ready ? "opacity-100" : "opacity-40"}`
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 text-xs font-semibold text-gold",
					id: "coupon-status",
					children: ready ? "ครบ 10 แล้ว! แสดง QR ให้พนักงานเพื่อรับของฟรี" : `อีก ${10 - points} แต้ม รับฟรี 1`
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-5 flex flex-wrap gap-3",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: copy.otherTo,
						className: "plate plate-cream h-12 px-5 text-sm",
						id: "card-other",
						children: copy.otherLabel
					})
				})
			] }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid gap-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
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
									id: "card-points",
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
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-xs text-ink/80",
								children: [
									"JAGUAR SPK · ",
									my.card.memberCode,
									" · SAMUT PRAKAN"
								]
							})
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "panel p-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "flex items-center gap-2 font-display font-semibold",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, {
							size: 16,
							className: "text-gold"
						}), " ประวัติแต้ม"]
					}), history.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-2 text-sm text-muted",
						children: "ยังไม่มีรายการ — สั่งครบ ฿100 แล้วให้พนักงานสแกน QR"
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "mt-2 divide-y divide-line text-sm",
						id: "card-history",
						children: history.map((e) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
							className: "flex items-center justify-between gap-3 py-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [ACTION_LABEL[e.action], /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "block text-xs text-muted",
								children: [when(e.createdAt), e.staffLabel ? ` · ${e.staffLabel}` : ""]
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: `price ${e.delta > 0 ? "text-em-hi" : "text-gold"}`,
								children: e.delta > 0 ? `+${e.delta}` : e.delta
							})]
						}, e.id))
					})]
				})]
			}),
			flash && !night && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "toast",
				role: "status",
				id: "card-flash",
				children: flash
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrNight, {
				kind,
				points,
				memberCode: my.card.memberCode,
				open: night,
				flash,
				onClose: () => setNight(false)
			})
		]
	});
}
//#endregion
export { StampCard as t };
