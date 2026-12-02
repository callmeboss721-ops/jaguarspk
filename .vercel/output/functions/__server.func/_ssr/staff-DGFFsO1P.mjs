import { o as __toESM } from "../_runtime.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as require_jsx_runtime } from "../_libs/radix-ui__react-context+react.mjs";
import { c as staffLookup, i as parseMemberCode, o as staffApply, r as getStaffMode, s as staffLogin, t as KINDS } from "./loyalty-api-D_vMeLR7.mjs";
import { A as Gift, B as Bike, F as CircleCheck, H as ArrowLeft, L as ChartColumn, N as ClipboardList, O as LoaderCircle, P as CircleX, R as Camera, T as LogOut, _ as Plus, a as UserRound, d as ShieldCheck, f as Search, h as RefreshCw, j as Delete, m as RotateCcw, n as UtensilsCrossed, p as Save, r as Users, u as Stamp, v as Pencil, x as Minus, y as Package, z as CameraOff } from "../_libs/lucide-react.mjs";
import { _ as staffSaveMenuItem, d as MENU, g as staffResetMenuItem, h as staffListOrders, m as staffDashboard, o as useShop, v as staffUpdateOrderStatus } from "./router-CWQv9phB.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/staff-DGFFsO1P.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var STATUS_META = {
	received: {
		label: "รับออเดอร์",
		color: "text-gold"
	},
	delivering: {
		label: "กำลังส่ง",
		color: "text-em-hi"
	},
	delivered: {
		label: "ส่งถึงแล้ว",
		color: "text-muted"
	},
	cancelled: {
		label: "ยกเลิก",
		color: "text-muted line-through"
	}
};
var MENU_IMAGE_OPTIONS = MENU.map((m) => ({
	label: m.name,
	value: m.image
}));
function fmtTime(iso) {
	try {
		return new Intl.DateTimeFormat("th-TH", {
			hour: "2-digit",
			minute: "2-digit",
			timeZone: "Asia/Bangkok"
		}).format(new Date(iso));
	} catch {
		return iso.slice(11, 16);
	}
}
function StaffOrdersPanel({ token, staffName, onError, setToast }) {
	const [orders, setOrders] = (0, import_react.useState)([]);
	const [loading, setLoading] = (0, import_react.useState)(true);
	const [busyCode, setBusyCode] = (0, import_react.useState)(null);
	const load = (0, import_react.useCallback)(async () => {
		setLoading(true);
		try {
			setOrders(await staffListOrders({ data: { token } }));
		} catch (e) {
			onError(e);
		} finally {
			setLoading(false);
		}
	}, [token, onError]);
	(0, import_react.useEffect)(() => {
		load();
	}, [load]);
	const setStatus = async (orderCode, status) => {
		setBusyCode(orderCode);
		try {
			const updated = await staffUpdateOrderStatus({ data: {
				token,
				orderCode,
				status,
				staffLabel: staffName
			} });
			setOrders((prev) => prev.map((o) => o.orderCode === orderCode ? updated : o));
			setToast({ msg: `${orderCode} → ${STATUS_META[status].label}` });
		} catch (e) {
			onError(e);
		} finally {
			setBusyCode(null);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mt-5 grid gap-3",
		id: "staff-orders-panel",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex items-center justify-between",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "text-sm text-muted",
				children: [
					"ออเดอร์ทั้งหมด (",
					orders.length,
					")"
				]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "btn btn-ghost min-h-11 px-3.5 text-xs",
				onClick: () => void load(),
				disabled: loading,
				id: "staff-orders-refresh",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, {
					size: 14,
					className: loading ? "animate-spin" : ""
				}), " รีเฟรช"]
			})]
		}), loading && orders.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "flex justify-center py-8 text-muted",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "animate-spin" })
		}) : orders.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "panel p-6 text-center text-sm text-muted",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, {
				size: 28,
				className: "mx-auto mb-2 opacity-60"
			}), "ยังไม่มีออเดอร์ที่บันทึกในระบบ"]
		}) : orders.map((o) => {
			const meta = STATUS_META[o.status];
			const isBusy = busyCode === o.orderCode;
			return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
				className: "panel p-4",
				id: `staff-order-${o.orderCode}`,
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-mono text-base font-extrabold text-gold",
							children: o.orderCode
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-muted",
							children: [
								fmtTime(o.createdAt),
								" ",
								o.area ? `· ${o.area}` : ""
							]
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: `text-xs font-bold ${meta.color}`,
							children: meta.label
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "mt-2.5 space-y-1 text-sm",
						children: o.items.map((it, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
							className: "flex justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								it.name,
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-muted",
									children: ["×", it.qty]
								})
							] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "price text-gold",
								children: ["฿", it.price * it.qty]
							})]
						}, `${it.id}-${idx}`))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-3 flex items-center justify-between border-t border-line pt-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "price text-lg",
							children: ["รวม ฿", o.total]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap gap-1.5",
							children: [
								o.status === "received" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "btn btn-primary min-h-11 px-3.5 text-xs",
									disabled: isBusy,
									onClick: () => void setStatus(o.orderCode, "delivering"),
									id: `order-ship-${o.orderCode}`,
									children: [isBusy ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
										size: 14,
										className: "animate-spin"
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bike, { size: 15 }), " ออกส่งแล้ว"]
								}),
								o.status === "delivering" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "btn btn-gold min-h-11 px-3.5 text-xs",
									disabled: isBusy,
									onClick: () => void setStatus(o.orderCode, "delivered"),
									id: `order-done-${o.orderCode}`,
									children: [isBusy ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
										size: 14,
										className: "animate-spin"
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { size: 15 }), " ส่งถึงแล้ว"]
								}),
								(o.status === "received" || o.status === "delivering") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									className: "btn btn-ghost min-h-11 px-3 text-xs",
									disabled: isBusy,
									onClick: () => void setStatus(o.orderCode, "cancelled"),
									"aria-label": "ยกเลิกออเดอร์",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleX, { size: 15 })
								})
							]
						})]
					})
				]
			}, o.orderCode);
		})]
	});
}
function StaffDashboardPanel({ token, onError, onPickMember }) {
	const [data, setData] = (0, import_react.useState)(null);
	const [loading, setLoading] = (0, import_react.useState)(true);
	const load = (0, import_react.useCallback)(async () => {
		setLoading(true);
		try {
			setData(await staffDashboard({ data: { token } }));
		} catch (e) {
			onError(e);
		} finally {
			setLoading(false);
		}
	}, [token, onError]);
	(0, import_react.useEffect)(() => {
		load();
	}, [load]);
	if (loading && !data) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex justify-center py-10 text-muted",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "animate-spin" })
	});
	if (!data) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mt-5 grid gap-4",
		id: "staff-dash-panel",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "flex items-center gap-1.5 text-sm text-muted",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartColumn, { size: 15 }), " สรุปวันนี้ (เวลาไทย)"]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "btn btn-ghost min-h-11 px-3.5 text-xs",
					onClick: () => void load(),
					disabled: loading,
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, {
						size: 14,
						className: loading ? "animate-spin" : ""
					}), " รีเฟรช"]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 gap-3 sm:grid-cols-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "panel p-3.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-muted",
							children: "แต้มที่ปั๊มวันนี้"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "mt-1 font-display text-2xl font-extrabold text-em-hi",
							id: "dash-stamps-today",
							children: ["+", data.todayStamps]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "panel p-3.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-muted",
							children: "แลกฟรีวันนี้"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-1 font-display text-2xl font-extrabold text-gold",
							children: data.todayRedeems
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "panel p-3.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-muted",
							children: "สมาชิกทั้งหมด"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-1 font-display text-2xl font-extrabold",
							children: data.totalMembers
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "panel p-3.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-muted",
							children: "ออเดอร์กำลังส่ง"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-1 font-display text-2xl font-extrabold text-em-hi",
							children: data.activeOrders
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "panel p-3.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-muted",
							children: "ส่งแล้ววันนี้"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-1 font-display text-2xl font-extrabold",
							children: data.todayDelivered
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "panel p-3.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-muted",
							children: "ยอดออเดอร์วันนี้"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "price mt-1 text-2xl text-gold",
							children: ["฿", data.todayRevenue]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "panel p-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, { size: 14 }), " ลูกค้าประจำ (Top Members)"]
				}), data.topMembers.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-3 text-sm text-muted",
					children: "ยังไม่มีสมาชิกในระบบ"
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: "mt-3 divide-y divide-line",
					id: "dash-top-members",
					children: data.topMembers.map((m, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
						className: "flex items-center justify-between gap-2 py-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "min-h-11 text-left hover:underline",
							onClick: () => onPickMember(m.memberCode),
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "font-mono text-sm font-bold text-ink",
								children: [
									"#",
									i + 1,
									" ",
									m.memberCode
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-xs text-muted",
								children: [
									"กระท่อม ",
									m.kratomPoints,
									"/10 · กัญชา ",
									m.cannabisPoints,
									"/10"
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "rounded-full bg-em/15 px-2.5 py-1 text-xs font-bold text-em-hi",
							children: [
								"รวม ",
								m.totalStamps,
								" แต้ม"
							]
						})]
					}, m.memberCode))
				})]
			}),
			data.recentEvents.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "panel p-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardList, { size: 14 }), " ประวัติปั๊มแต้มล่าสุด"]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: "mt-2.5 space-y-1.5 text-sm",
					children: data.recentEvents.map((ev) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "truncate",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
									className: "font-mono text-xs text-gold",
									children: ev.memberCode
								}),
								" ",
								ev.delta > 0 ? `+${ev.delta}` : ev.delta,
								" (",
								ev.kind === "kratom" ? "กระท่อม" : "กัญชา",
								")",
								ev.staffLabel ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-muted",
									children: [" · ", ev.staffLabel]
								}) : null
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "shrink-0 text-xs text-muted",
							children: fmtTime(ev.createdAt)
						})]
					}, ev.id))
				})]
			})
		]
	});
}
function StaffMenuPanel({ token, onError, setToast }) {
	const shop = useShop();
	const [editing, setEditing] = (0, import_react.useState)(null);
	const [creating, setCreating] = (0, import_react.useState)(false);
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [id, setId] = (0, import_react.useState)("");
	const [name, setName] = (0, import_react.useState)("");
	const [tag, setTag] = (0, import_react.useState)("");
	const [price, setPrice] = (0, import_react.useState)("50");
	const [cat, setCat] = (0, import_react.useState)("bottle");
	const [image, setImage] = (0, import_react.useState)(MENU_IMAGE_OPTIONS[0].value);
	const [note, setNote] = (0, import_react.useState)("");
	const [inStock, setInStock] = (0, import_react.useState)(true);
	const openEdit = (item) => {
		setCreating(false);
		setEditing(item);
		setId(item.id);
		setName(item.name);
		setTag(item.tag);
		setPrice(String(item.price));
		setCat(item.cat);
		setImage(item.image);
		setNote(item.note);
		setInStock(item.inStock);
	};
	const openNew = () => {
		setEditing(null);
		setCreating(true);
		setId(`item-${Date.now().toString(36).slice(-4)}`);
		setName("");
		setTag("เมนูใหม่");
		setPrice("50");
		setCat("bottle");
		setImage(MENU_IMAGE_OPTIONS[0].value);
		setNote("");
		setInStock(true);
	};
	const save = async (e) => {
		e.preventDefault();
		setBusy(true);
		try {
			await staffSaveMenuItem({ data: {
				token,
				id,
				name,
				tag,
				price: Number(price),
				cat,
				image,
				note,
				inStock
			} });
			shop.refreshMenu();
			setEditing(null);
			setCreating(false);
			setToast({ msg: `บันทึก "${name}" แล้ว` });
		} catch (err) {
			onError(err);
		} finally {
			setBusy(false);
		}
	};
	const resetItem = async (itemId, itemName) => {
		setBusy(true);
		try {
			await staffResetMenuItem({ data: {
				token,
				id: itemId
			} });
			shop.refreshMenu();
			setEditing(null);
			setToast({ msg: `คืนค่า/ลบ "${itemName}" แล้ว` });
		} catch (err) {
			onError(err);
		} finally {
			setBusy(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mt-5 grid gap-3",
		id: "staff-menu-panel",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-sm text-muted",
					children: [
						"จัดการสินค้าและราคา (",
						shop.menu.length,
						" รายการ)"
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "btn btn-primary min-h-11 px-4 text-xs",
					onClick: openNew,
					id: "staff-menu-add",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { size: 15 }), " เพิ่มเมนูใหม่"]
				})]
			}),
			(editing || creating) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				onSubmit: save,
				className: "panel grid gap-3 p-4",
				id: "staff-menu-form",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "font-display text-base font-bold text-gold",
						children: creating ? "เพิ่มสินค้าใหม่" : `แก้ไข: ${editing?.name}`
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "grid gap-1 text-xs text-muted",
							children: ["ชื่อสินค้า", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								className: "field",
								value: name,
								onChange: (e) => setName(e.target.value),
								required: true,
								id: "menu-edit-name"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "grid gap-1 text-xs text-muted",
							children: ["ราคา (บาท)", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								className: "field",
								type: "number",
								min: 1,
								max: 9999,
								value: price,
								onChange: (e) => setPrice(e.target.value),
								required: true,
								id: "menu-edit-price"
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "grid gap-1 text-xs text-muted",
							children: ["ป้ายกำกับ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								className: "field",
								value: tag,
								onChange: (e) => setTag(e.target.value),
								required: true,
								id: "menu-edit-tag"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "grid gap-1 text-xs text-muted",
							children: ["หมวดหมู่", /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
								className: "field",
								value: cat,
								onChange: (e) => setCat(e.target.value),
								id: "menu-edit-cat",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "bottle",
									children: "น้ำสมุนไพร 1L"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "flower",
									children: "ดอกกัญชา"
								})]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "grid gap-1 text-xs text-muted",
						children: ["รูปสินค้า", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
							className: "field",
							value: image,
							onChange: (e) => setImage(e.target.value),
							id: "menu-edit-image",
							children: MENU_IMAGE_OPTIONS.map((opt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: opt.value,
								children: opt.label
							}, opt.value))
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "grid gap-1 text-xs text-muted",
						children: ["คำอธิบายสั้น", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							className: "field",
							value: note,
							onChange: (e) => setNote(e.target.value),
							id: "menu-edit-note"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "flex min-h-11 cursor-pointer items-center gap-2.5 text-sm",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "checkbox",
							checked: inStock,
							onChange: (e) => setInStock(e.target.checked),
							className: "size-4 accent-em",
							id: "menu-edit-stock"
						}), "มีของพร้อมส่ง (เอาติ๊กออกเพื่อขึ้น \"หมดชั่วคราว\")"]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap gap-2 pt-1",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								className: "btn btn-primary min-h-11 px-5 text-sm",
								disabled: busy,
								id: "menu-edit-save",
								children: [busy ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
									size: 15,
									className: "animate-spin"
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { size: 15 }), " บันทึก"]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "btn btn-ghost min-h-11 px-4 text-sm",
								onClick: () => {
									setEditing(null);
									setCreating(false);
								},
								children: "ยกเลิก"
							}),
							editing && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "btn btn-ghost ml-auto min-h-11 px-3 text-xs text-muted",
								disabled: busy,
								onClick: () => void resetItem(editing.id, editing.name),
								id: "menu-edit-reset",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { size: 14 }),
									" ",
									editing.isCustom ? "ลบรายการ" : "คืนค่าเดิม"
								]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "grid gap-2",
				children: shop.menu.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3 rounded-xl bg-surface/90 p-3 ring-1 ring-line",
					id: `staff-menu-row-${item.id}`,
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: item.image,
							alt: "",
							className: "size-12 shrink-0 rounded-lg object-cover"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0 flex-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "truncate font-display text-sm font-bold",
								children: [
									item.name,
									" ",
									!item.inStock && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "ml-1 rounded bg-bg px-1.5 py-0.5 text-[10px] text-gold",
										children: "หมด"
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-xs text-muted",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "price text-gold",
										children: ["฿", item.price]
									}),
									" · ",
									item.tag
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "btn btn-ghost min-h-11 px-3 text-xs",
							onClick: () => openEdit(item),
							id: `staff-menu-edit-${item.id}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { size: 14 }), " แก้"]
						})
					]
				}, item.id))
			})
		]
	});
}
var TOKEN_KEY = "jg-staff-token";
var NAME_KEY = "jg-staff-name";
var KIND_LABEL = {
	kratom: "บัตรน้ำกระท่อม",
	cannabis: "บัตรกัญชา"
};
var ACTION_LABEL = {
	stamp: "ปั๊ม",
	redeem: "แลกของฟรี",
	adjust: "แก้ไข"
};
function msgOf(e) {
	return e instanceof Error ? e.message : "เกิดข้อผิดพลาด ลองใหม่";
}
function isExpired(msg) {
	return msg.includes("PIN ใหม่");
}
function readSession() {
	try {
		const s = JSON.parse(sessionStorage.getItem(TOKEN_KEY) ?? "null");
		return s && s.expiresAt > Date.now() ? s : null;
	} catch {
		return null;
	}
}
function StaffPage() {
	const [mode, setMode] = (0, import_react.useState)(null);
	const [session, setSession] = (0, import_react.useState)(null);
	const [ready, setReady] = (0, import_react.useState)(false);
	const [toast, setToast] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		setSession(readSession());
		setReady(true);
		getStaffMode().then(setMode).catch(() => setMode({
			configured: false,
			previewPin: null
		}));
	}, []);
	(0, import_react.useEffect)(() => {
		if (!toast) return;
		const id = window.setTimeout(() => setToast(null), 2600);
		return () => window.clearTimeout(id);
	}, [toast]);
	const logout = (0, import_react.useCallback)(() => {
		sessionStorage.removeItem(TOKEN_KEY);
		setSession(null);
	}, []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "wrap max-w-lg py-6 pb-16",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
					to: "/",
					className: "inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-ink",
					id: "staff-back",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { size: 16 }), " หน้าร้าน"]
				}), session && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "btn btn-ghost min-h-11 px-4 text-sm",
					onClick: logout,
					id: "staff-logout",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogOut, { size: 16 }), " ล็อกเครื่อง"]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "kicker mt-4 flex items-center gap-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { size: 14 }), " Staff only"]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "mt-1 font-display text-3xl font-extrabold italic",
				children: "ระบบจัดการร้าน"
			}),
			!ready || !mode ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-10 flex justify-center text-muted",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "animate-spin" })
			}) : !mode.configured ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "gate-card mt-8 text-left",
				style: { animation: "none" },
				id: "staff-off",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "font-display text-lg font-bold",
					children: "ระบบพนักงานยังไม่เปิด"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 text-sm text-muted",
					children: "เจ้าของร้านต้องตั้งรหัส PIN พนักงาน (STAFF_PIN, ตัวเลข 4–12 หลัก) ในการตั้งค่าโปรเจกต์ก่อน"
				})]
			}) : session ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Console, {
				session,
				onExpired: () => {
					logout();
					setToast({
						msg: "หมดเวลาใช้งาน ใส่ PIN ใหม่",
						error: true
					});
				},
				setToast
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PinScreen, {
				previewPin: mode.previewPin,
				onUnlock: (s) => {
					sessionStorage.setItem(TOKEN_KEY, JSON.stringify(s));
					setSession(s);
				}
			}),
			toast && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: `toast ${toast.error ? "is-error" : ""}`,
				role: "status",
				id: "staff-toast",
				children: toast.msg
			})
		]
	});
}
function PinScreen({ previewPin, onUnlock }) {
	const [pin, setPin] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)(null);
	const submit = async (value = pin) => {
		if (value.length < 4 || busy) return;
		setBusy(true);
		setError(null);
		try {
			onUnlock(await staffLogin({ data: { pin: value } }));
		} catch (e) {
			setError(msgOf(e));
			setPin("");
		} finally {
			setBusy(false);
		}
	};
	(0, import_react.useEffect)(() => {
		const onKey = (e) => {
			if (/^\d$/.test(e.key)) setPin((p) => p.length < 12 ? p + e.key : p);
			else if (e.key === "Backspace") setPin((p) => p.slice(0, -1));
			else if (e.key === "Enter") submit();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "gate-card mx-auto mt-8 w-full max-w-sm",
		style: { animation: "none" },
		id: "staff-pin",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "font-display text-lg font-bold",
				children: "ใส่ PIN พนักงาน"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-1 text-sm text-muted",
				children: "เครื่องนี้จะปลดล็อก 12 ชม. (หนึ่งกะ)"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "pin-dots mt-5",
				"aria-label": `ใส่แล้ว ${pin.length} หลัก`,
				children: Array.from({ length: Math.max(4, pin.length) }, (_, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: i < pin.length ? "on" : "" }, i))
			}),
			error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-4 rounded-xl bg-bg/60 p-2.5 text-sm text-gold ring-1 ring-line",
				role: "alert",
				id: "staff-pin-error",
				children: error
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pinpad mt-5",
				children: [
					[
						"1",
						"2",
						"3",
						"4",
						"5",
						"6",
						"7",
						"8",
						"9"
					].map((d) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setPin((p) => p.length < 12 ? p + d : p),
						id: `pin-${d}`,
						children: d
					}, d)),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						"aria-label": "ลบ",
						onClick: () => setPin((p) => p.slice(0, -1)),
						id: "pin-del",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Delete, {
							className: "mx-auto",
							size: 22
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setPin((p) => p.length < 12 ? p + "0" : p),
						id: "pin-0",
						children: "0"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						"aria-label": "ยืนยัน",
						className: "!bg-em !text-white",
						disabled: pin.length < 4 || busy,
						onClick: () => void submit(),
						id: "pin-ok",
						children: busy ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
							className: "mx-auto animate-spin",
							size: 22
						}) : "OK"
					})
				]
			}),
			previewPin && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-4 text-xs text-muted",
				id: "staff-preview-pin",
				children: [
					"โหมดพรีวิว: PIN ทดลอง ",
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
						className: "text-ink",
						children: previewPin
					}),
					" (ใช้ไม่ได้บนเว็บจริง)"
				]
			})
		]
	});
}
function Console({ session, onExpired, setToast }) {
	const [tab, setTab] = (0, import_react.useState)("stamp");
	const [staffName, setStaffName] = (0, import_react.useState)("");
	const [code, setCode] = (0, import_react.useState)("");
	const [member, setMember] = (0, import_react.useState)(null);
	const [busy, setBusy] = (0, import_react.useState)(null);
	const [scanning, setScanning] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		setStaffName(sessionStorage.getItem(NAME_KEY) ?? "");
	}, []);
	const fail = (0, import_react.useCallback)((e) => {
		const m = msgOf(e);
		if (isExpired(m)) onExpired();
		else setToast({
			msg: m,
			error: true
		});
	}, [onExpired, setToast]);
	const lookup = async (raw) => {
		const parsed = parseMemberCode(raw);
		if (!parsed) {
			setToast({
				msg: "รหัสสมาชิกไม่ถูกต้อง (JG-XXXXXX)",
				error: true
			});
			return;
		}
		setCode(parsed);
		setBusy("lookup");
		try {
			setMember(await staffLookup({ data: {
				token: session.token,
				code: parsed
			} }));
		} catch (e) {
			setMember(null);
			fail(e);
		} finally {
			setBusy(null);
		}
	};
	const apply = async (kind, action, count = 1) => {
		if (!member) return;
		setBusy(`${kind}-${action}`);
		try {
			const next = await staffApply({ data: {
				token: session.token,
				code: member.memberCode,
				kind,
				action,
				count,
				staffLabel: staffName
			} });
			setMember(next);
			setToast({ msg: action === "stamp" ? `ปั๊ม +${count} ${KIND_LABEL[kind]} → ${next.balances[kind]}/10` : action === "redeem" ? `แลกของฟรีแล้ว · ${KIND_LABEL[kind]} เริ่มใหม่` : `แก้ไข −1 → ${next.balances[kind]}/10` });
		} catch (e) {
			fail(e);
		} finally {
			setBusy(null);
		}
	};
	const onSubmit = (e) => {
		e.preventDefault();
		lookup(code);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mt-5",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "staff-tabs",
			role: "tablist",
			"aria-label": "เมนูพนักงาน",
			children: [
				{
					id: "stamp",
					label: "ปั๊มแต้ม",
					icon: Stamp
				},
				{
					id: "orders",
					label: "ออเดอร์",
					icon: Package
				},
				{
					id: "dash",
					label: "แดชบอร์ด",
					icon: ChartColumn
				},
				{
					id: "menu",
					label: "เมนู/ราคา",
					icon: UtensilsCrossed
				}
			].map((t) => {
				const Icon = t.icon;
				return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					role: "tab",
					"aria-selected": tab === t.id,
					className: "staff-tab",
					onClick: () => setTab(t.id),
					id: `staff-tab-${t.id}`,
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { size: 15 }),
						" ",
						t.label
					]
				}, t.id);
			})
		}), tab === "orders" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StaffOrdersPanel, {
			token: session.token,
			staffName,
			onError: fail,
			setToast
		}) : tab === "dash" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StaffDashboardPanel, {
			token: session.token,
			onError: fail,
			onPickMember: (memberCode) => {
				setTab("stamp");
				lookup(memberCode);
			}
		}) : tab === "menu" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StaffMenuPanel, {
			token: session.token,
			onError: fail,
			setToast
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "mt-5 grid gap-4",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
					className: "field",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "sr-only",
							children: "ชื่อพนักงาน"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserRound, {
							size: 16,
							className: "text-muted"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							id: "staff-name",
							value: staffName,
							maxLength: 40,
							placeholder: "ชื่อพนักงาน (บันทึกในประวัติ)",
							onChange: (e) => {
								setStaffName(e.target.value);
								sessionStorage.setItem(NAME_KEY, e.target.value);
							}
						})
					]
				}),
				scanning ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scanner, {
					onCode: (text) => {
						setScanning(false);
						lookup(text);
					},
					onClose: () => setScanning(false),
					onError: (m) => {
						setScanning(false);
						setToast({
							msg: m,
							error: true
						});
					}
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "btn btn-primary w-full",
					onClick: () => setScanning(true),
					id: "staff-scan",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { size: 18 }), " สแกน QR ลูกค้า"]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					className: "flex gap-2",
					onSubmit,
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "field flex-1",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "sr-only",
								children: "รหัสสมาชิก"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, {
								size: 16,
								className: "text-muted"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								id: "staff-code",
								value: code,
								onChange: (e) => setCode(e.target.value.toUpperCase()),
								placeholder: "หรือพิมพ์รหัส JG-XXXXXX",
								autoCapitalize: "characters",
								autoComplete: "off"
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "submit",
						className: "btn btn-ghost px-5",
						disabled: busy !== null,
						id: "staff-lookup",
						children: busy === "lookup" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
							size: 18,
							className: "animate-spin"
						}) : "ค้นหา"
					})]
				}),
				member && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid gap-3",
					id: "staff-member",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-sm text-muted",
							children: ["สมาชิก ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
								className: "font-display text-lg text-ink",
								id: "staff-member-code",
								children: member.memberCode
							})]
						}),
						KINDS.map((kind) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KindPanel, {
							kind,
							points: member.balances[kind],
							busy,
							onApply: apply
						}, kind)),
						member.history.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-2xl border-2 border-black bg-surface p-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "kicker",
								children: "ล่าสุด"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
								className: "mt-2 grid gap-1.5 text-sm",
								id: "staff-history",
								children: member.history.map((h) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
									className: "flex justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										ACTION_LABEL[h.action],
										" ",
										h.delta > 0 ? `+${h.delta}` : h.delta,
										" · ",
										KIND_LABEL[h.kind],
										h.staffLabel ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-muted",
											children: [" · ", h.staffLabel]
										}) : null
									] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "shrink-0 text-muted",
										children: h.createdAt.slice(11, 16)
									})]
								}, h.id))
							})]
						})
					]
				})
			]
		})]
	});
}
function KindPanel({ kind, points, busy, onApply }) {
	const [count, setCount] = (0, import_react.useState)(1);
	const room = 10 - points;
	const full = points >= 10;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: `pass ${kind === "kratom" ? "pass-kratom" : "pass-flower"} !min-h-0 gap-3`,
		id: `panel-${kind}`,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative flex items-center justify-between",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "font-display text-lg font-bold",
					children: KIND_LABEL[kind]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "font-display text-xl font-extrabold",
					id: `points-${kind}`,
					children: [
						points,
						"/",
						10
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "pips relative",
				children: Array.from({ length: 10 }, (_, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: i < points ? "on" : "" }, i))
			}),
			full ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "btn btn-primary relative w-full",
				disabled: busy !== null,
				onClick: () => void onApply(kind, "redeem"),
				id: `redeem-${kind}`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Gift, { size: 18 }), " ครบแล้ว · แลกของฟรี 1 ชิ้น"]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative flex flex-wrap items-center gap-2",
				children: [[
					1,
					2,
					3,
					4,
					5
				].map((n) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "chip",
					"aria-pressed": count === n,
					disabled: n > room,
					onClick: () => setCount(n),
					id: `count-${kind}-${n}`,
					children: n
				}, n)), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "btn btn-primary ml-auto px-5",
					disabled: busy !== null || count > room,
					onClick: () => void onApply(kind, "stamp", Math.min(count, room)),
					id: `stamp-${kind}`,
					children: [
						busy === `${kind}-stamp` ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
							size: 18,
							className: "animate-spin"
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stamp, { size: 18 }),
						" ปั๊ม +",
						Math.min(count, room)
					]
				})]
			}),
			points > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "relative inline-flex min-h-11 items-center gap-1 self-start text-sm text-ink/80 hover:underline",
				disabled: busy !== null,
				onClick: () => void onApply(kind, "adjust"),
				id: `adjust-${kind}`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { size: 14 }), " แก้ไข −1 (ปั๊มผิด)"]
			})
		]
	});
}
function Scanner({ onCode, onClose, onError }) {
	const videoRef = (0, import_react.useRef)(null);
	const done = (0, import_react.useRef)(false);
	(0, import_react.useEffect)(() => {
		let stream = null;
		let raf = 0;
		let stopped = false;
		const canvas = document.createElement("canvas");
		const ctx = canvas.getContext("2d", { willReadFrequently: true });
		(async () => {
			if (!navigator.mediaDevices?.getUserMedia) {
				onError("อุปกรณ์นี้เปิดกล้องไม่ได้ — พิมพ์รหัสแทน");
				return;
			}
			try {
				stream = await navigator.mediaDevices.getUserMedia({
					video: { facingMode: "environment" },
					audio: false
				});
			} catch {
				onError("ไม่ได้รับอนุญาตใช้กล้อง — พิมพ์รหัสแทน");
				return;
			}
			if (stopped) return;
			const video = videoRef.current;
			if (!video) return;
			video.srcObject = stream;
			await video.play().catch(() => void 0);
			const { default: jsQR } = await import("../_libs/jsqr.mjs").then((n) => /* @__PURE__ */ __toESM(n.t()));
			const tick = () => {
				if (stopped || done.current) return;
				if (ctx && video.readyState >= 2 && video.videoWidth) {
					const w = Math.min(640, video.videoWidth);
					const h = Math.round(video.videoHeight / video.videoWidth * w);
					canvas.width = w;
					canvas.height = h;
					ctx.drawImage(video, 0, 0, w, h);
					const hit = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
					if (hit?.data && parseMemberCode(hit.data)) {
						done.current = true;
						onCode(hit.data);
						return;
					}
				}
				raf = requestAnimationFrame(tick);
			};
			raf = requestAnimationFrame(tick);
		})();
		return () => {
			stopped = true;
			cancelAnimationFrame(raf);
			stream?.getTracks().forEach((t) => t.stop());
		};
	}, []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "grid gap-2",
		id: "staff-scanner",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "scan-view",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("video", {
				ref: videoRef,
				muted: true,
				playsInline: true
			})
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			className: "btn btn-ghost w-full",
			onClick: onClose,
			id: "staff-scan-close",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CameraOff, { size: 18 }), " ปิดกล้อง"]
		})]
	});
}
//#endregion
export { StaffPage as component };
