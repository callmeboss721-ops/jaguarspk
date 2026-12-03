import { o as __toESM } from "../_runtime.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as require_jsx_runtime } from "../_libs/radix-ui__react-context+react.mjs";
import { K as CircleX, L as LoaderCircle, W as ClipboardList, et as Bike, h as Search, it as ArrowLeft, q as CircleCheck, v as RefreshCw } from "../_libs/lucide-react.mjs";
import { S as trackOrder, f as getMyOrders, i as useCurrentUserState, p as parseOrderCode, r as LAST_ORDER_KEY } from "./router-CKsvQkid.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/track-JSA4h6uL.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var STEPS = [
	{
		id: "received",
		label: "รับออเดอร์แล้ว",
		sub: "ร้านกำลังจัดเตรียมสินค้า",
		icon: ClipboardList
	},
	{
		id: "delivering",
		label: "กำลังส่ง",
		sub: "ไรเดอร์ออกจากซอยบุญศิริ 6 แล้ว (~20–30 นาที)",
		icon: Bike
	},
	{
		id: "delivered",
		label: "ส่งถึงแล้ว",
		sub: "ขอบคุณที่ใช้บริการ JAGUAR SPK",
		icon: CircleCheck
	}
];
var STEP_INDEX = {
	received: 0,
	delivering: 1,
	delivered: 2,
	cancelled: -1
};
function fmtTime(iso) {
	try {
		return new Intl.DateTimeFormat("th-TH", {
			hour: "2-digit",
			minute: "2-digit",
			day: "2-digit",
			month: "short",
			timeZone: "Asia/Bangkok"
		}).format(new Date(iso));
	} catch {
		return iso;
	}
}
function TrackPage() {
	const { user } = useCurrentUserState();
	const [mounted, setMounted] = (0, import_react.useState)(false);
	const [input, setInput] = (0, import_react.useState)("");
	const [order, setOrder] = (0, import_react.useState)(null);
	const [myOrders, setMyOrders] = (0, import_react.useState)([]);
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)(null);
	const lookup = (0, import_react.useCallback)(async (raw, silent = false) => {
		const code = parseOrderCode(raw);
		if (!code) {
			if (!silent) setError("รหัสออเดอร์ไม่ถูกต้อง (ตัวอย่าง: SPK-4A9K)");
			return;
		}
		if (!silent) {
			setBusy(true);
			setError(null);
		}
		try {
			const found = await trackOrder({ data: { code } });
			setOrder(found);
			setInput(found.orderCode);
			localStorage.setItem(LAST_ORDER_KEY, found.orderCode);
		} catch (e) {
			if (!silent) {
				setOrder(null);
				setError(e instanceof Error ? e.message : "ไม่พบออเดอร์นี้");
			}
		} finally {
			if (!silent) setBusy(false);
		}
	}, []);
	(0, import_react.useEffect)(() => {
		setMounted(true);
		const saved = new URLSearchParams(window.location.search).get("code") || localStorage.getItem("jaguar-spk-last-order");
		if (saved) {
			setInput(saved);
			lookup(saved);
		}
	}, [lookup]);
	(0, import_react.useEffect)(() => {
		if (!mounted || !user) return;
		getMyOrders().then((list) => {
			setMyOrders(list);
			if (!order && list[0] && !localStorage.getItem("jaguar-spk-last-order")) {
				setOrder(list[0]);
				setInput(list[0].orderCode);
			}
		}).catch(() => {});
	}, [mounted, user]);
	(0, import_react.useEffect)(() => {
		if (!order || order.status !== "received" && order.status !== "delivering") return;
		const id = window.setInterval(() => {
			lookup(order.orderCode, true);
		}, 12e3);
		return () => window.clearInterval(id);
	}, [order, lookup]);
	const onSubmit = (e) => {
		e.preventDefault();
		lookup(input);
	};
	const activeIdx = order ? STEP_INDEX[order.status] : -1;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "wrap max-w-lg py-6 pb-20",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
				to: "/",
				className: "inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-ink",
				id: "track-back",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { size: 16 }), " กลับหน้าร้าน"]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-4 flex items-center gap-3.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: "/brand/gfx/gfx-clean-delivery.webp",
					alt: "",
					width: 80,
					height: 80,
					className: "size-16 shrink-0 object-contain drop-shadow-[0_6px_12px_rgb(0_0_0/0.6)]"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "eyebrow",
					children: "Live Delivery Tracker"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h1", {
					className: "street-title mt-1 text-4xl",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "hl",
							children: "ติดตาม"
						}),
						" ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "gold",
							children: "ออเดอร์"
						})
					]
				})] })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-2.5 text-sm text-muted",
				children: "ใส่รหัสออเดอร์ (SPK-XXXX) เพื่อเช็กสถานะการจัดส่งแบบเรียลไทม์"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				onSubmit,
				className: "mt-5 flex gap-2",
				id: "track-form",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					type: "text",
					value: input,
					onChange: (e) => setInput(e.target.value.toUpperCase()),
					placeholder: "SPK-XXXX",
					"aria-label": "รหัสออเดอร์",
					className: "field flex-1 font-mono uppercase tracking-wider",
					id: "track-input"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "submit",
					className: "btn btn-primary min-h-12 px-5",
					disabled: busy,
					id: "track-submit",
					children: [busy ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
						size: 18,
						className: "animate-spin"
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { size: 18 }), " ค้นหา"]
				})]
			}),
			error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-4 rounded-xl bg-bg/80 p-3 text-sm text-gold ring-1 ring-line",
				role: "alert",
				id: "track-error",
				children: error
			}),
			order && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "panel mt-6 p-5",
				id: "track-card",
				"aria-label": "สถานะออเดอร์",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-muted",
								children: "รหัสออเดอร์"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-mono text-2xl font-extrabold tracking-wider text-gold",
								id: "track-code",
								children: order.orderCode
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "mt-0.5 text-xs text-muted",
								children: ["สั่งเมื่อ ", fmtTime(order.createdAt)]
							})
						] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "btn btn-ghost min-h-11 px-3.5 text-xs",
							onClick: () => void lookup(order.orderCode),
							disabled: busy,
							id: "track-refresh",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, {
								size: 14,
								className: busy ? "animate-spin" : ""
							}), " อัปเดต"]
						})]
					}),
					order.status === "cancelled" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-5 flex items-center gap-3 rounded-xl bg-bg/70 p-4 text-sm text-gold ring-1 ring-line",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleX, {
							size: 22,
							className: "shrink-0"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-bold",
							children: "ออเดอร์นี้ถูกยกเลิก"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-muted",
							children: [
								"ติดต่อแอดมินผ่าน LINE ",
								"@880beqva",
								" หากมีข้อสงสัย"
							]
						})] })]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ol", {
						className: "track-steps mt-6",
						id: "track-steps",
						children: STEPS.map((step, i) => {
							const Icon = step.icon;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
								className: `track-step ${i < activeIdx ? "is-done" : ""} ${i === activeIdx ? "is-current" : ""}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "track-dot",
									"aria-hidden": true,
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { size: 18 })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "font-display text-base font-bold",
										children: step.label
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-muted",
										children: step.sub
									})]
								})]
							}, step.id);
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-6 border-t border-line pt-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs font-medium text-muted",
								children: "รายการสินค้า"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
								className: "mt-2 space-y-1.5 text-sm",
								children: order.items.map((item, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
									className: "flex justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										item.name,
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-muted",
											children: ["×", item.qty]
										})
									] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "price text-gold",
										children: ["฿", item.price * item.qty]
									})]
								}, `${item.id}-${idx}`))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-3 flex items-baseline justify-between border-t border-line pt-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-medium",
									children: "ยอดรวม"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "price text-2xl text-ink",
									children: ["฿", order.total]
								})]
							}),
							order.area && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "mt-2 text-xs text-muted",
								children: ["โซนส่ง: ", order.area]
							}),
							order.note && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "mt-1 text-xs text-muted",
								children: ["หมายเหตุ: ", order.note]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
						href: "https://line.me/R/ti/p/@880beqva",
						target: "_blank",
						rel: "noopener noreferrer",
						className: "btn btn-ghost mt-5 w-full text-sm",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: "/brand/ui/ic-line-3d.webp",
								alt: "",
								className: "size-6 object-contain"
							}),
							"ทักแอดมินทาง LINE ",
							"@880beqva"
						]
					})
				]
			}),
			mounted && myOrders.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-7",
				"aria-label": "ออเดอร์ล่าสุดของคุณ",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "eyebrow",
					children: "ออเดอร์ล่าสุดในบัญชี"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-3 space-y-2",
					children: myOrders.map((o) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "flex min-h-14 w-full items-center justify-between rounded-xl bg-surface/90 px-4 py-3 text-left ring-1 ring-line hover:ring-gold/50",
						onClick: () => void lookup(o.orderCode),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-mono text-sm font-bold text-gold",
							children: o.orderCode
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-muted",
							children: [
								fmtTime(o.createdAt),
								" · ",
								o.items.length,
								" รายการ"
							]
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-right",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "price text-base",
								children: ["฿", o.total]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-em-hi",
								children: o.status === "received" ? "รับออเดอร์" : o.status === "delivering" ? "กำลังส่ง" : o.status === "delivered" ? "ถึงแล้ว" : "ยกเลิก"
							})]
						})]
					}, o.orderCode))
				})]
			})
		]
	});
}
//#endregion
export { TrackPage as component };
