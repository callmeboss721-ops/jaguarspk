import { o as __toESM } from "../_runtime.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as require_jsx_runtime } from "../_libs/radix-ui__react-context+react.mjs";
import { c as staffLookup, i as parseMemberCode, o as staffApply, r as getStaffMode, s as staffLogin, t as KINDS } from "./loyalty-api-CRNtfvr2.mjs";
import { $ as CameraOff, A as Minus, B as Download, C as Play, E as Palette, G as ClipboardCopy, H as Clock, J as ChevronUp, K as CircleX, L as LoaderCircle, P as LogOut, Q as Camera, R as History, S as Plus, T as Pause, V as Delete, W as ClipboardList, X as Check, Y as ChevronDown, Z as ChartColumn, _ as RotateCcw, d as Sun, et as Bike, f as Stamp, g as Save, h as Search, i as Users, it as ArrowLeft, k as Moon, l as Trash2, m as ShieldCheck, n as VolumeX, nt as ArrowUpRight, o as UserRound, p as Sparkles, q as CircleCheck, r as Volume2, tt as Bell, v as RefreshCw, w as Pencil, x as Printer, y as ReceiptText, z as Gift } from "../_libs/lucide-react.mjs";
import { _ as staffListOrders, b as staffShiftSummary, c as LINE_ID, d as MENU, g as staffDashboard, h as staffCreatePosSale, m as staffCloseShift, o as useShop, s as COMBO, v as staffResetMenuItem, x as staffUpdateOrderStatus, y as staffSaveMenuItem } from "./router-CKsvQkid.mjs";
import { n as MotionConfig, r as AnimatePresence } from "../_libs/framer-motion+[...].mjs";
import { t as motion } from "../_libs/motion.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/staff-C6q3z6YB.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var MENU_IMAGE_OPTIONS = MENU.map((m) => ({
	label: m.name,
	value: m.image
}));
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
var CAT_TABS = [
	{
		id: "all",
		label: "ทั้งหมด",
		icon: "/brand/pos/pos-counter-badge.webp"
	},
	{
		id: "bottle",
		label: "น้ำสมุนไพร 1L",
		icon: "/brand/pos/pos-cat-bottle.webp"
	},
	{
		id: "flower",
		label: "ดอกกัญชา",
		icon: "/brand/pos/pos-cat-flower.webp"
	},
	{
		id: "combo",
		label: "ชุดคอมโบ/โปร",
		icon: "/brand/pos/pos-cat-combo.webp"
	}
];
var SECTION_META = {
	bottle: {
		title: "หมวดน้ำสมุนไพร 1 ลิตร",
		icon: "/brand/pos/pos-cat-bottle.webp",
		badge: "HERBAL 1L"
	},
	flower: {
		title: "หมวดดอกกัญชาคัดเกรด",
		icon: "/brand/pos/pos-cat-flower.webp",
		badge: "FLOWER 20+"
	},
	combo: {
		title: "หมวดชุดคอมโบ & โปรเคาน์เตอร์",
		icon: "/brand/pos/pos-cat-combo.webp",
		badge: "COMBO DEAL"
	}
};
function cutImageFor(image) {
	if (image.startsWith("/brand/menu-v2/") && image.endsWith(".webp") && !image.endsWith("-cut.webp")) return image.replace(".webp", "-cut.webp");
	return image;
}
function JaguarPosCounter({ token, staffName, search, onSaleRecorded, onError, setToast, onGoStamp }) {
	const shop = useShop();
	const [cat, setCat] = (0, import_react.useState)("all");
	const [ticket, setTicket] = (0, import_react.useState)(() => /* @__PURE__ */ new Map());
	const [payMethod, setPayMethod] = (0, import_react.useState)("cash");
	const [cashInput, setCashInput] = (0, import_react.useState)("");
	const [memberCode, setMemberCode] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [receipt, setReceipt] = (0, import_react.useState)(null);
	const catalog = (0, import_react.useMemo)(() => {
		const liveItems = shop.menu.map((m) => ({
			id: m.id,
			name: m.name,
			sub: m.tag,
			price: m.price,
			cat: m.cat,
			image: cutImageFor(m.image),
			inStock: m.inStock
		}));
		const red = shop.menu.find((m) => m.id === "red");
		const silver = shop.menu.find((m) => m.id === "silver");
		const kai = shop.menu.find((m) => m.id === "kai");
		const combos = [
			{
				id: COMBO.id,
				name: COMBO.name,
				sub: "น้ำสมุนไพร + ดอก (เลือกสูตร)",
				price: COMBO.price,
				cat: "combo",
				image: "/brand/pos/pos-cat-combo.webp",
				inStock: true
			},
			...red ? [{
				id: "pos-trio-red",
				name: "เซต 3 ขวด สูตรแดง",
				sub: "3 × 1L คุ้มส่งฟรี",
				price: red.price * 3,
				cat: "combo",
				image: cutImageFor(red.image),
				inStock: red.inStock,
				expand: [{
					id: red.id,
					name: red.name,
					qty: 3,
					price: red.price
				}]
			}] : [],
			...silver ? [{
				id: "pos-trio-silver",
				name: "เซต 3 ขวด สูตรเงิน",
				sub: "3 × 1L รสนุ่ม",
				price: silver.price * 3,
				cat: "combo",
				image: cutImageFor(silver.image),
				inStock: silver.inStock,
				expand: [{
					id: silver.id,
					name: silver.name,
					qty: 3,
					price: silver.price
				}]
			}] : [],
			...kai ? [{
				id: "pos-trio-kai",
				name: "เซต 3 ขวด สูตรไก่",
				sub: "3 × 1L เข้มจัดเต็ม",
				price: kai.price * 3,
				cat: "combo",
				image: cutImageFor(kai.image),
				inStock: kai.inStock,
				expand: [{
					id: kai.id,
					name: kai.name,
					qty: 3,
					price: kai.price
				}]
			}] : []
		];
		return [...liveItems, ...combos];
	}, [shop.menu]);
	const filtered = (0, import_react.useMemo)(() => {
		const q = search.trim().toLowerCase();
		return catalog.filter((p) => {
			if (cat !== "all" && p.cat !== cat) return false;
			if (!q) return true;
			return p.name.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q) || p.id.toLowerCase().includes(q);
		});
	}, [
		catalog,
		cat,
		search
	]);
	const grouped = (0, import_react.useMemo)(() => {
		return (cat === "all" ? [
			"bottle",
			"flower",
			"combo"
		] : [cat]).map((section) => ({
			key: section,
			meta: SECTION_META[section],
			items: filtered.filter((i) => i.cat === section)
		})).filter((g) => g.items.length > 0);
	}, [filtered, cat]);
	const addItem = (item) => {
		if (!item.inStock) return;
		setReceipt(null);
		setTicket((prev) => {
			const next = new Map(prev);
			const cur = next.get(item.id);
			next.set(item.id, {
				item,
				qty: Math.min(50, (cur?.qty ?? 0) + 1)
			});
			return next;
		});
	};
	const decItem = (id) => {
		setTicket((prev) => {
			const next = new Map(prev);
			const cur = next.get(id);
			if (!cur) return prev;
			if (cur.qty <= 1) next.delete(id);
			else next.set(id, {
				...cur,
				qty: cur.qty - 1
			});
			return next;
		});
	};
	const ticketEntries = Array.from(ticket.values());
	const total = ticketEntries.reduce((s, e) => s + e.item.price * e.qty, 0);
	const totalCount = ticketEntries.reduce((s, e) => s + e.qty, 0);
	const cashNum = cashInput === "" ? total : Math.max(0, Math.floor(Number(cashInput) || 0));
	const changeDue = payMethod === "cash" ? Math.max(0, cashNum - total) : 0;
	const earnedStamps = Math.floor(total / 100);
	const checkout = async () => {
		if (ticketEntries.length === 0 || busy) return;
		if (payMethod === "cash" && cashNum < total) {
			setToast({
				msg: `รับเงินมาไม่พอ (ขาดอีก ฿${total - cashNum})`,
				error: true
			});
			return;
		}
		setBusy(true);
		try {
			const merged = /* @__PURE__ */ new Map();
			for (const { item, qty } of ticketEntries) {
				const parts = item.expand ? item.expand.map((ex) => ({
					...ex,
					qty: ex.qty * qty
				})) : [{
					id: item.id,
					name: item.name,
					qty,
					price: item.price
				}];
				for (const line of parts) {
					const prev = merged.get(line.id);
					if (prev) prev.qty += line.qty;
					else merged.set(line.id, { ...line });
				}
			}
			const sale = await staffCreatePosSale({ data: {
				token,
				items: Array.from(merged.values()),
				paymentMethod: payMethod,
				cashReceived: payMethod === "cash" ? cashNum : total,
				memberCode: memberCode.trim() || void 0,
				staffLabel: staffName
			} });
			setReceipt({
				...sale,
				memberCode: memberCode.trim().toUpperCase() || void 0
			});
			setTicket(/* @__PURE__ */ new Map());
			setCashInput("");
			setToast({ msg: `บันทึกขาย ${sale.orderCode} · ฿${sale.total} แล้ว` });
			onSaleRecorded();
		} catch (e) {
			onError(e);
		} finally {
			setBusy(false);
		}
	};
	const printThermalReceipt = (r) => {
		const win = window.open("", "_blank", "width=340,height=600");
		if (!win) {
			setToast({
				msg: "เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัป",
				error: true
			});
			return;
		}
		const when = new Intl.DateTimeFormat("th-TH", {
			dateStyle: "short",
			timeStyle: "short",
			timeZone: "Asia/Bangkok"
		}).format(new Date(r.createdAt));
		const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
		const rows = r.items.map((i) => `<tr><td>${esc(i.name)} ×${i.qty}</td><td style="text-align:right">฿${i.price * i.qty}</td></tr>`).join("");
		win.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>ใบเสร็จ ${esc(r.orderCode)}</title>
      <style>
        @page { size: 80mm auto; margin: 4mm; }
        body { font-family: ui-monospace, Menlo, monospace; width: 72mm; margin: 0 auto; color: #000; font-size: 12px; line-height: 1.45; }
        h1 { text-align: center; font-size: 18px; margin: 0; letter-spacing: 1px; }
        .sub { text-align: center; font-size: 11px; margin: 2px 0 8px; }
        hr { border: 0; border-top: 1px dashed #000; margin: 8px 0; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 2px 0; vertical-align: top; }
        .tot { font-size: 16px; font-weight: 800; }
        .foot { text-align: center; font-size: 10px; margin-top: 10px; }
      </style></head><body>
      <h1>JAGUAR SPK</h1>
      <p class="sub">Midnight Delivery · บุญศิริ ซอย 6<br>ใบเสร็จเคาน์เตอร์ #${esc(r.orderCode)}<br>${esc(when)}</p>
      <hr><table>${rows}</table><hr>
      <table>
        <tr class="tot"><td>รวมสุทธิ</td><td style="text-align:right">฿${r.total}</td></tr>
        <tr><td>ชำระโดย</td><td style="text-align:right">${r.paymentMethod === "cash" ? "เงินสด" : "โอน / QR"}</td></tr>
        ${r.paymentMethod === "cash" ? `<tr><td>รับเงิน</td><td style="text-align:right">฿${r.cashReceived}</td></tr><tr><td>เงินทอน</td><td style="text-align:right">฿${r.changeDue}</td></tr>` : ""}
        ${r.staffLabel ? `<tr><td>พนักงาน</td><td style="text-align:right">${esc(r.staffLabel)}</td></tr>` : ""}
        ${r.memberCode ? `<tr><td>สมาชิก</td><td style="text-align:right">${esc(r.memberCode)}</td></tr>` : ""}
      </table>
      <hr><p class="foot">สะสมครบ 10 แต้ม แถมฟรี 1 ชิ้น<br>LINE ${esc(LINE_ID)} · ขอบคุณครับ</p>
      <script>window.onload=()=>{window.print();}<\/script></body></html>`);
		win.document.close();
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]",
		id: "staff-pos-panel",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-w-0 grid gap-4",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "grid grid-cols-2 gap-2 sm:grid-cols-4",
				role: "tablist",
				"aria-label": "หมวดสินค้าเคาน์เตอร์",
				children: CAT_TABS.map((t) => {
					const on = cat === t.id;
					const count = t.id === "all" ? catalog.length : catalog.filter((p) => p.cat === t.id).length;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						role: "tab",
						"aria-selected": on,
						onClick: () => setCat(t.id),
						id: `pos-cat-${t.id}`,
						className: `flex min-h-14 items-center gap-2.5 rounded-2xl border px-3 py-2 text-left transition ${on ? "border-[var(--fy-600)] bg-gradient-to-br from-[var(--fy-700)] to-[var(--fy-950)] text-white shadow-md" : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg)] hover:bg-[var(--fy-soft)]"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: t.icon,
							alt: "",
							className: "size-9 shrink-0 object-contain drop-shadow-[0_3px_4px_rgb(0_0_0/0.45)]"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "truncate text-xs font-extrabold",
								children: t.label
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: `text-[11px] ${on ? "text-white/80" : "text-[var(--fy-fg-m)]"}`,
								children: [count, " รายการ"]
							})]
						})]
					}, t.id);
				})
			}), grouped.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fy-card p-8 text-center text-sm text-[var(--fy-fg-m)]",
				children: "ไม่พบสินค้าที่ตรงกับคำค้นหา"
			}) : grouped.map((group) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "grid gap-2.5",
				"aria-label": group.meta.title,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-2 px-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: group.meta.icon,
							alt: "",
							className: "size-6 object-contain"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "font-display text-sm font-extrabold tracking-wide",
							children: group.meta.title
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "rounded-full bg-[var(--fy-soft)] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[var(--fy-fg)]",
						children: [
							group.meta.badge,
							" · ",
							group.items.length
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-2 gap-2.5 sm:grid-cols-3",
					children: group.items.map((item) => {
						const qty = ticket.get(item.id)?.qty ?? 0;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: !item.inStock,
							onClick: () => addItem(item),
							id: `pos-item-${item.id}`,
							className: `fy-card group relative flex flex-col items-center p-3 text-center transition ${!item.inStock ? "cursor-not-allowed opacity-50" : qty > 0 ? "!border-[var(--fy-600)] ring-2 ring-[var(--fy-600)]/40" : "hover:-translate-y-0.5 hover:border-[var(--fy-600)]"}`,
							children: [
								qty > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "absolute right-2 top-2 grid min-w-6 place-items-center rounded-full bg-[var(--fy-700)] px-1.5 py-0.5 text-xs font-extrabold text-white shadow",
									children: ["×", qty]
								}),
								!item.inStock && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "absolute left-2 top-2 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-amber-300",
									children: "หมด"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid h-24 w-full place-items-center rounded-xl bg-[radial-gradient(circle_at_50%_60%,color-mix(in_srgb,var(--fy-700)_22%,transparent),transparent_72%)]",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: item.image,
										alt: item.name,
										className: "h-20 w-20 object-contain drop-shadow-[0_6px_8px_rgb(0_0_0/0.55)] transition-transform duration-200 group-hover:scale-105",
										loading: "lazy"
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-2 line-clamp-1 font-display text-sm font-bold",
									children: item.name
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "line-clamp-1 text-[11px] text-[var(--fy-fg-m)]",
									children: item.sub
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "price mt-1.5 text-lg font-extrabold text-amber-400",
									children: ["฿", item.price]
								})
							]
						}, item.id);
					})
				})]
			}, group.key))]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
			className: "fy-card flex flex-col gap-3.5 p-4 xl:sticky xl:top-4 xl:self-start",
			id: "pos-register",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between border-b border-[var(--fy-border)] pb-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/brand/pos/pos-counter-badge.webp",
							alt: "",
							className: "size-8 object-contain"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-display text-sm font-extrabold",
							children: "บิลเคาน์เตอร์"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-[11px] text-[var(--fy-fg-m)]",
							children: [totalCount, " ชิ้นในบิล"]
						})] })]
					}), ticketEntries.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => {
							setTicket(/* @__PURE__ */ new Map());
							setCashInput("");
						},
						className: "fy-ghost-btn !min-h-9 !px-2.5 !text-xs",
						"aria-label": "ล้างบิล",
						id: "pos-clear",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { size: 14 }), " ล้าง"]
					})]
				}),
				receipt && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-xl border border-[var(--fy-600)]/50 bg-[var(--fy-soft)] p-3 text-xs",
					id: "pos-receipt",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex items-center gap-1 font-bold text-[var(--fy-600)]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { size: 14 }), " ปิดบิลแล้ว"]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-mono font-extrabold",
								children: receipt.orderCode
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "mt-1 text-[var(--fy-fg-m)]",
							children: [
								"ยอด ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", { children: ["฿", receipt.total] }),
								" · ",
								receipt.paymentMethod === "cash" ? `เงินสด (ทอน ฿${receipt.changeDue})` : "โอน/QR"
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-2 flex flex-wrap gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => printThermalReceipt(receipt),
								className: "fy-ghost-btn flex-1 !min-h-9 !px-2.5 !text-xs",
								id: "pos-print-receipt",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { size: 13 }), " พิมพ์ใบเสร็จ"]
							}), receipt.memberCode && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => onGoStamp(receipt.memberCode),
								className: "fy-pill-btn flex-1 !min-h-9 !px-2.5 !text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stamp, { size: 13 }), " ปั๊มแต้ม"]
							})]
						})
					]
				}),
				ticketEntries.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-xl border border-dashed border-[var(--fy-border)] py-8 text-center text-xs text-[var(--fy-fg-m)]",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReceiptText, {
						size: 24,
						className: "mx-auto mb-1.5 opacity-60"
					}), "แตะสินค้าด้านซ้ายเพื่อเปิดบิลขายหน้าร้าน"]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: "grid max-h-60 gap-2 overflow-y-auto pr-1",
					id: "pos-ticket-lines",
					children: ticketEntries.map(({ item, qty }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
						className: "flex items-center justify-between gap-2 rounded-xl bg-[var(--fy-muted)] px-2.5 py-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0 flex-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "truncate text-xs font-bold",
								children: item.name
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "price text-xs text-amber-400",
								children: ["฿", item.price * qty]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-1",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => decItem(item.id),
									"aria-label": `ลด ${item.name}`,
									className: "grid size-8 place-items-center rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)]",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { size: 13 })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "w-6 text-center text-xs font-extrabold",
									children: qty
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => addItem(item),
									"aria-label": `เพิ่ม ${item.name}`,
									className: "grid size-8 place-items-center rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)]",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { size: 13 })
								})
							]
						})]
					}, item.id))
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-2 gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setPayMethod("cash"),
						id: "pos-pay-cash",
						className: `flex min-h-12 items-center justify-center gap-2 rounded-xl border px-2.5 text-xs font-bold transition ${payMethod === "cash" ? "border-[var(--fy-600)] bg-[var(--fy-soft)]" : "border-[var(--fy-border)] bg-[var(--fy-muted)] opacity-75"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/brand/pos/pos-pay-cash.webp",
							alt: "",
							className: "size-7 object-contain"
						}), "เงินสด"]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setPayMethod("qr"),
						id: "pos-pay-qr",
						className: `flex min-h-12 items-center justify-center gap-2 rounded-xl border px-2.5 text-xs font-bold transition ${payMethod === "qr" ? "border-[var(--fy-600)] bg-[var(--fy-soft)]" : "border-[var(--fy-border)] bg-[var(--fy-muted)] opacity-75"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/brand/pos/pos-pay-qr.webp",
							alt: "",
							className: "size-7 object-contain"
						}), "โอน / QR"]
					})]
				}),
				payMethod === "cash" && total > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid gap-2 rounded-xl bg-[var(--fy-muted)] p-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[var(--fy-fg-m)]",
								children: "รับเงินสด"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								min: 0,
								value: cashInput,
								placeholder: String(total),
								onChange: (e) => setCashInput(e.target.value),
								className: "w-24 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 py-1 text-right font-mono text-sm font-bold",
								id: "pos-cash-input"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-4 gap-1",
							children: [
								{
									label: "พอดี",
									val: total
								},
								{
									label: "฿100",
									val: 100
								},
								{
									label: "฿500",
									val: 500
								},
								{
									label: "฿1,000",
									val: 1e3
								}
							].map((b) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setCashInput(String(b.val)),
								className: "min-h-8 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] text-[11px] font-bold hover:bg-[var(--fy-soft)]",
								children: b.label
							}, b.label))
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-baseline justify-between border-t border-[var(--fy-border)] pt-2 text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[var(--fy-fg-m)]",
								children: "เงินทอน"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "price text-base font-extrabold text-[var(--fy-600)]",
								id: "pos-change",
								children: ["฿", changeDue]
							})]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid gap-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						type: "text",
						value: memberCode,
						onChange: (e) => setMemberCode(e.target.value.toUpperCase()),
						placeholder: "รหัสสมาชิก (ถ้ามี เช่น JG-XXXXXX)",
						className: "min-h-10 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-mono text-xs uppercase",
						id: "pos-member-code"
					}), earnedStamps > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "px-1 text-[11px] text-[var(--fy-600)]",
						children: [
							"บิลนี้สะสมได้ +",
							earnedStamps,
							" แต้ม (ทุก ฿100 = 1 แต้ม)"
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "border-t border-[var(--fy-border)] pt-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-baseline justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-sm font-bold",
							children: "ยอดรวมสุทธิ"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "price text-3xl font-extrabold text-amber-400",
							id: "pos-total",
							children: ["฿", total]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						disabled: ticketEntries.length === 0 || busy,
						onClick: () => void checkout(),
						className: "fy-pill-btn mt-3 w-full !min-h-12 !text-sm disabled:opacity-45",
						id: "pos-checkout",
						children: [
							busy ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
								size: 16,
								className: "animate-spin"
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { size: 16 }),
							"บันทึกขาย & รับเงิน ฿",
							total
						]
					})]
				})
			]
		})]
	});
}
function fmtDateTime(iso) {
	try {
		return new Intl.DateTimeFormat("th-TH", {
			dateStyle: "short",
			timeStyle: "short",
			timeZone: "Asia/Bangkok"
		}).format(new Date(iso));
	} catch {
		return iso;
	}
}
function JaguarShiftClose({ token, staffName, onError, setToast, onClosed }) {
	const [summary, setSummary] = (0, import_react.useState)(null);
	const [loading, setLoading] = (0, import_react.useState)(true);
	const [cashCounted, setCashCounted] = (0, import_react.useState)("");
	const [note, setNote] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [lastClosed, setLastClosed] = (0, import_react.useState)(null);
	const load = (0, import_react.useCallback)(async () => {
		setLoading(true);
		try {
			const s = await staffShiftSummary({ data: { token } });
			setSummary(s);
			setCashCounted((cur) => cur === "" ? String(s.cashExpected) : cur);
		} catch (e) {
			onError(e);
		} finally {
			setLoading(false);
		}
	}, [token, onError]);
	(0, import_react.useEffect)(() => {
		load();
	}, [load]);
	const countedNum = cashCounted === "" ? summary?.cashExpected ?? 0 : Math.max(0, Math.floor(Number(cashCounted) || 0));
	const diff = countedNum - (summary?.cashExpected ?? 0);
	const submitClose = async (e) => {
		e.preventDefault();
		if (busy) return;
		setBusy(true);
		try {
			const rec = await staffCloseShift({ data: {
				token,
				cashCounted: countedNum,
				staffLabel: staffName,
				note: note.trim() || void 0
			} });
			setLastClosed(rec);
			setNote("");
			setToast({ msg: `บันทึกปิดกะ #${rec.id} เรียบร้อยแล้ว` });
			onClosed?.();
			const fresh = await staffShiftSummary({ data: { token } });
			setSummary(fresh);
			setCashCounted(String(fresh.cashExpected));
		} catch (err) {
			onError(err);
		} finally {
			setBusy(false);
		}
	};
	const buildReportText = (rec) => {
		const s = rec ? {
			cashExpected: rec.cashExpected,
			cashCounted: rec.cashCounted,
			cashDiff: rec.cashDiff,
			qrTotal: rec.qrTotal,
			deliveryTotal: rec.deliveryTotal,
			grandTotal: rec.grandTotal,
			orderCount: rec.orderCount,
			stampCount: rec.stampCount,
			redeemCount: rec.redeemCount,
			staff: rec.staffLabel || staffName || "พนักงานกะดึก",
			when: fmtDateTime(rec.createdAt),
			note: rec.note
		} : {
			cashExpected: summary?.cashExpected ?? 0,
			cashCounted: countedNum,
			cashDiff: diff,
			qrTotal: summary?.qrTotal ?? 0,
			deliveryTotal: summary?.deliveryTotal ?? 0,
			grandTotal: summary?.grandTotal ?? 0,
			orderCount: summary?.orderCount ?? 0,
			stampCount: summary?.stampCount ?? 0,
			redeemCount: summary?.redeemCount ?? 0,
			staff: staffName || "พนักงานกะดึก",
			when: fmtDateTime((/* @__PURE__ */ new Date()).toISOString()),
			note: note.trim() || null
		};
		const diffLabel = s.cashDiff === 0 ? "ตรงเป๊ะ (฿0)" : s.cashDiff > 0 ? `เกิน +฿${s.cashDiff}` : `ขาด -฿${Math.abs(s.cashDiff)}`;
		return [
			`สรุปปิดกะ JAGUAR SPK`,
			`เวลา: ${s.when}`,
			`พนักงาน: ${s.staff}`,
			`----------------`,
			`เงินสด (ระบบ): ฿${s.cashExpected}`,
			`เงินสด (นับจริง): ฿${s.cashCounted} [${diffLabel}]`,
			`โอน / QR: ฿${s.qrTotal}`,
			`เดลิเวอรี่: ฿${s.deliveryTotal}`,
			`ยอดรวมทั้งหมด: ฿${s.grandTotal} (${s.orderCount} บิล)`,
			`ปั๊มแต้ม: +${s.stampCount} · แลกฟรี: ${s.redeemCount}`,
			...s.note ? [`หมายเหตุ: ${s.note}`] : []
		].join("\n");
	};
	const copySummary = async (rec) => {
		try {
			await navigator.clipboard.writeText(buildReportText(rec));
			setToast({ msg: "คัดลอกสรุปปิดกะแล้ว วางส่ง LINE เจ้าของร้านได้เลย" });
		} catch {
			setToast({
				msg: "คัดลอกไม่สำเร็จ",
				error: true
			});
		}
	};
	const printReport = (rec) => {
		const win = window.open("", "_blank", "width=340,height=640");
		if (!win) {
			setToast({
				msg: "เบราว์เซอร์บล็อกหน้าต่างพิมพ์",
				error: true
			});
			return;
		}
		const esc = (v) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
		const text = esc(buildReportText(rec)).replace(/\n/g, "<br>");
		const topRows = (summary?.topItems ?? []).map((i) => `<tr><td>${esc(i.name)} ×${i.qty}</td><td style="text-align:right">฿${i.revenue}</td></tr>`).join("");
		win.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>สรุปปิดกะ JAGUAR SPK</title>
      <style>
        @page { size: 80mm auto; margin: 4mm; }
        body { font-family: ui-monospace, Menlo, monospace; width: 72mm; margin: 0 auto; color: #000; font-size: 12px; line-height: 1.5; }
        h1 { text-align: center; font-size: 16px; margin: 0 0 6px; }
        hr { border: 0; border-top: 1px dashed #000; margin: 8px 0; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 2px 0; }
      </style></head><body>
      <h1>JAGUAR SPK · SHIFT CLOSE</h1>
      <div>${text}</div>
      ${topRows ? `<hr><p style="margin:0 0 4px;font-weight:700">สินค้าขายดีในกะ</p><table>${topRows}</table>` : ""}
      <script>window.onload=()=>{window.print();}<\/script></body></html>`);
		win.document.close();
	};
	if (loading && !summary) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex justify-center py-10 text-[var(--fy-fg-m)]",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "animate-spin" })
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "grid gap-4",
		id: "staff-shift-panel",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "font-display text-base font-extrabold",
					children: "สรุปยอดปิดกะ (Shift Closing)"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-xs text-[var(--fy-fg-m)]",
					children: [
						"นับยอดตั้งแต่ ",
						summary ? fmtDateTime(summary.sinceAt) : "—",
						" · ",
						summary?.orderCount ?? 0,
						" บิล",
						summary && summary.cancelledCount > 0 ? ` (ยกเลิก ${summary.cancelledCount})` : ""
					]
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap gap-1.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "fy-ghost-btn !min-h-10 !px-3 !text-xs",
							onClick: () => void load(),
							disabled: loading,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, {
								size: 14,
								className: loading ? "animate-spin" : ""
							}), " อัปเดต"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "fy-ghost-btn !min-h-10 !px-3 !text-xs",
							onClick: () => void copySummary(lastClosed),
							id: "shift-copy-summary",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardCopy, { size: 14 }), " คัดลอกส่ง LINE"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "fy-ghost-btn !min-h-10 !px-3 !text-xs",
							onClick: () => printReport(lastClosed),
							id: "shift-print-report",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { size: 14 }), " พิมพ์ 80mm"]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 gap-3 xl:grid-cols-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "fy-hero p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs font-semibold opacity-85",
								children: "ยอดรวมประจำกะ"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "price mt-1.5 text-3xl font-extrabold",
								id: "shift-grand-total",
								children: ["฿", summary?.grandTotal ?? 0]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "mt-1 text-[11px] opacity-80",
								children: [
									"ปั๊ม +",
									summary?.stampCount ?? 0,
									" แต้ม · แลกฟรี ",
									summary?.redeemCount ?? 0
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "fy-card p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs font-semibold text-[var(--fy-fg-m)]",
									children: "เงินสดในเก๊ะ"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: "/brand/pos/pos-pay-cash.webp",
									alt: "",
									className: "size-7 object-contain"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "price mt-1.5 text-2xl font-extrabold text-[var(--fy-600)]",
								id: "shift-cash-expected",
								children: ["฿", summary?.cashExpected ?? 0]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-0.5 text-[11px] text-[var(--fy-fg-m)]",
								children: "ยอดเคาน์เตอร์เงินสด"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "fy-card p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs font-semibold text-[var(--fy-fg-m)]",
									children: "โอน / QR"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: "/brand/pos/pos-pay-qr.webp",
									alt: "",
									className: "size-7 object-contain"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "price mt-1.5 text-2xl font-extrabold",
								id: "shift-qr-total",
								children: ["฿", summary?.qrTotal ?? 0]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-0.5 text-[11px] text-[var(--fy-fg-m)]",
								children: "ยอดเคาน์เตอร์โอนเข้าบัญชี"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "fy-card p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-[var(--fy-fg-m)]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs font-semibold",
									children: "เดลิเวอรี่"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bike, { size: 16 })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "price mt-1.5 text-2xl font-extrabold",
								id: "shift-delivery-total",
								children: ["฿", summary?.deliveryTotal ?? 0]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-0.5 text-[11px] text-[var(--fy-fg-m)]",
								children: "ออเดอร์ออนไลน์/ส่งดึก"
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid gap-3 xl:grid-cols-12",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: submitClose,
					className: "fy-card grid gap-3 p-4 xl:col-span-7",
					id: "shift-close-form",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { size: 14 }), " ตรวจนับเงินสดจริง & บันทึกปิดกะ"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid gap-3 sm:grid-cols-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "grid gap-1 text-xs text-[var(--fy-fg-m)]",
								children: ["เงินสดที่นับได้จริงในลิ้นชัก (บาท)", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									min: 0,
									max: 1e6,
									value: cashCounted,
									onChange: (e) => setCashCounted(e.target.value),
									className: "min-h-11 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-mono text-lg font-extrabold text-[var(--fy-fg)]",
									id: "shift-cash-input"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-col justify-center rounded-xl bg-[var(--fy-muted)] px-3.5 py-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[11px] text-[var(--fy-fg-m)]",
									children: "ส่วนต่างเงินสด (นับจริง − ระบบ)"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `price mt-0.5 text-xl font-extrabold ${diff === 0 ? "text-[var(--fy-600)]" : diff > 0 ? "text-amber-400" : "text-rose-400"}`,
									id: "shift-cash-diff",
									children: diff === 0 ? "ตรงเป๊ะ ฿0" : diff > 0 ? `เกิน +฿${diff}` : `ขาด -฿${Math.abs(diff)}`
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "grid gap-1 text-xs text-[var(--fy-fg-m)]",
							children: ["หมายเหตุส่งกะ (เช่น ของใกล้หมด, เงินทอนสำรอง)", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								maxLength: 200,
								value: note,
								onChange: (e) => setNote(e.target.value),
								placeholder: "พิมพ์หมายเหตุถึงเจ้าของร้านหรือกะถัดไป...",
								className: "min-h-11 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)]",
								id: "shift-note-input"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2 pt-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								disabled: busy,
								className: "fy-pill-btn !min-h-11 !px-5",
								id: "shift-close-submit",
								children: [busy ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
									size: 15,
									className: "animate-spin"
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { size: 15 }), "ยืนยันบันทึกปิดกะ"]
							}), lastClosed && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-xs font-semibold text-[var(--fy-600)]",
								id: "shift-closed-badge",
								children: [
									"ปิดกะล่าสุด #",
									lastClosed.id,
									" แล้ว · ยอด ฿",
									lastClosed.grandTotal
								]
							})]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "fy-card p-4 xl:col-span-5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]",
						children: "สินค้าขายดีในกะนี้"
					}), !summary?.topItems.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-3 text-xs text-[var(--fy-fg-m)]",
						children: "ยังไม่มีรายการขายในกะนี้"
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "mt-2.5 divide-y divide-[var(--fy-border)] text-sm",
						children: summary.topItems.map((it) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
							className: "flex items-center justify-between gap-2 py-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "truncate font-medium",
								children: [
									it.name,
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-xs text-[var(--fy-fg-m)]",
										children: ["×", it.qty]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "price text-sm font-bold text-amber-400",
								children: ["฿", it.revenue]
							})]
						}, it.name))
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "fy-card p-4",
				id: "shift-history",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { size: 14 }), " ประวัติการปิดกะล่าสุด"]
				}), !summary?.recentCloses.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-3 text-xs text-[var(--fy-fg-m)]",
					children: "ยังไม่มีประวัติการปิดกะ"
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-2.5 grid gap-2",
					children: summary.recentCloses.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--fy-muted)] px-3.5 py-2.5 text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "font-bold",
							children: [
								"กะ #",
								c.id,
								" · ",
								fmtDateTime(c.createdAt),
								" ",
								c.staffLabel ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-[var(--fy-fg-m)]",
									children: [
										"(",
										c.staffLabel,
										")"
									]
								}) : null
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "mt-0.5 text-[var(--fy-fg-m)]",
							children: [
								"สด ฿",
								c.cashExpected,
								" (นับ ฿",
								c.cashCounted,
								") · โอน ฿",
								c.qrTotal,
								" · ส่ง ฿",
								c.deliveryTotal,
								c.note ? ` · ${c.note}` : ""
							]
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `rounded-full px-2 py-0.5 font-bold ${c.cashDiff === 0 ? "bg-[var(--fy-soft)] text-[var(--fy-600)]" : c.cashDiff > 0 ? "bg-amber-500/15 text-amber-400" : "bg-rose-500/15 text-rose-400"}`,
									children: c.cashDiff === 0 ? "ตรงเป๊ะ" : c.cashDiff > 0 ? `+฿${c.cashDiff}` : `-฿${Math.abs(c.cashDiff)}`
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "price text-base font-extrabold",
									children: ["฿", c.grandTotal]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => printReport(c),
									className: "fy-ghost-btn !min-h-8 !px-2",
									"aria-label": `พิมพ์ใบสรุปกะ ${c.id}`,
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Printer, { size: 13 })
								})
							]
						})]
					}, c.id))
				})]
			})
		]
	});
}
var STORAGE_PREFIX = "jg-shift-missions-";
function bangkokDateKey() {
	return new Intl.DateTimeFormat("en-CA", {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		timeZone: "Asia/Bangkok"
	}).format(/* @__PURE__ */ new Date());
}
function JaguarShiftMissions({ todayStamps, todayDelivered, activeOrders, hasClosedToday, onNavigate, onAllDone }) {
	const [open, setOpen] = (0, import_react.useState)(false);
	const [manual, setManual] = (0, import_react.useState)({});
	const [celebrated, setCelebrated] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		try {
			const saved = JSON.parse(localStorage.getItem(STORAGE_PREFIX + bangkokDateKey()) ?? "{}");
			if (saved && typeof saved === "object") setManual(saved);
		} catch {
			setManual({});
		}
	}, []);
	const toggleManual = (id) => {
		setManual((prev) => {
			const next = {
				...prev,
				[id]: !prev[id]
			};
			try {
				localStorage.setItem(STORAGE_PREFIX + bangkokDateKey(), JSON.stringify(next));
			} catch {}
			return next;
		});
	};
	const missions = (0, import_react.useMemo)(() => [
		{
			id: "ice",
			title: "เช็กน้ำแข็ง & แช่เย็น 1L",
			hint: "เช็กขวดสูตรแดง เงิน ไก่ พร้อมเสิร์ฟเย็นจัด",
			icon: "/brand/gfx/gfx-clean-cooler.webp",
			xp: 20,
			done: Boolean(manual.ice)
		},
		{
			id: "pos",
			title: "บันทึกขายหน้าร้าน POS",
			hint: todayDelivered > 0 ? `วันนี้ปิดบิลแล้ว ${todayDelivered} รายการ` : "กดไปหน้าขายของเมื่อมีลูกค้าหน้าร้าน",
			icon: "/brand/pos/pos-counter-badge.webp",
			xp: 20,
			done: todayDelivered > 0 || Boolean(manual.pos),
			auto: todayDelivered > 0,
			goView: "pos"
		},
		{
			id: "stamp",
			title: "ปั๊มแต้มให้ลูกค้าสมาชิก",
			hint: todayStamps > 0 ? `วันนี้ปั๊มไปแล้ว +${todayStamps} แต้ม` : "อย่าลืมชวนลูกค้าสแกน QR สะสม 10 แถม 1",
			icon: "/brand/staff/staff-nav-stamp.webp",
			xp: 20,
			done: todayStamps > 0 || Boolean(manual.stamp),
			auto: todayStamps > 0,
			goView: "stamp"
		},
		{
			id: "orders",
			title: activeOrders > 0 ? `เคลียร์ออเดอร์ค้าง (${activeOrders})` : "ไม่มีออเดอร์ค้างส่ง",
			hint: activeOrders > 0 ? "รีบกดอัปเดตสถานะในบอร์ดออเดอร์" : "เคลียร์ครบทุกรายการแล้ว เยี่ยมมาก!",
			icon: "/brand/staff/staff-nav-orders.webp",
			xp: 20,
			done: activeOrders === 0,
			auto: true,
			goView: "orders",
			urgent: activeOrders > 0
		},
		{
			id: "shift",
			title: "นับเงินสด & บันทึกปิดกะ",
			hint: hasClosedToday ? "บันทึกปิดกะเรียบร้อยแล้ว" : "ก่อนกลับอย่าลืมนับเก๊ะ + กดส่งสรุปให้เจ้าของ",
			icon: "/brand/staff/staff-nav-shift.webp",
			xp: 20,
			done: hasClosedToday || Boolean(manual.shift),
			auto: hasClosedToday,
			goView: "shift"
		}
	], [
		manual,
		todayDelivered,
		todayStamps,
		activeOrders,
		hasClosedToday
	]);
	const doneCount = missions.filter((m) => m.done).length;
	const pct = Math.round(doneCount / missions.length * 100);
	const allDone = doneCount === missions.length;
	(0, import_react.useEffect)(() => {
		if (allDone && !celebrated) {
			setCelebrated(true);
			onAllDone?.();
		}
	}, [
		allDone,
		celebrated,
		onAllDone
	]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: `mt-3 overflow-hidden rounded-2xl border transition ${allDone ? "border-amber-400/60 bg-gradient-to-r from-emerald-950/60 via-[var(--fy-card)] to-amber-950/30" : "border-[var(--fy-border)] bg-[var(--fy-card)]"}`,
		id: "staff-missions",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			onClick: () => setOpen((o) => !o),
			className: "flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--fy-soft)]",
			id: "staff-missions-toggle",
			"aria-expanded": open,
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: allDone ? "/brand/gfx/gfx-clean-check.webp" : "/brand/staff/staff-nav-mission.webp",
					alt: "",
					className: "size-9 shrink-0 object-contain drop-shadow-[0_3px_4px_rgb(0_0_0/0.45)]"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0 flex-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "truncate text-xs font-extrabold",
							children: allDone ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "inline-flex items-center gap-1 text-amber-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { size: 13 }), " ครบภารกิจกะนี้ 100%! ยอดเยี่ยมมาก"]
							}) : `ภารกิจประจำกะ · ทำแล้ว ${doneCount}/${missions.length} ข้อ (${pct}%)`
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "shrink-0 rounded-full bg-[var(--fy-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--fy-600)]",
							children: [doneCount * 20, "/100 XP"]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--fy-muted)]",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: `h-full rounded-full transition-all duration-300 ${allDone ? "bg-gradient-to-r from-emerald-400 to-amber-400" : "bg-gradient-to-r from-[var(--fy-700)] to-[var(--fy-400)]"}`,
							style: { width: `${pct}%` }
						})
					})]
				}),
				open ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronUp, {
					size: 16,
					className: "shrink-0 text-[var(--fy-fg-m)]"
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, {
					size: 16,
					className: "shrink-0 text-[var(--fy-fg-m)]"
				})
			]
		}), open && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "grid gap-2 border-t border-[var(--fy-border)] p-3 sm:grid-cols-2 lg:grid-cols-5",
			id: "staff-missions-list",
			children: missions.map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `flex flex-col justify-between gap-2 rounded-xl border p-2.5 transition ${m.done ? "border-[var(--fy-600)]/50 bg-[var(--fy-soft)]" : m.urgent ? "border-amber-400/70 bg-amber-500/10" : "border-[var(--fy-border)] bg-[var(--fy-muted)]"}`,
				id: `mission-${m.id}`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-start gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
						src: m.icon,
						alt: "",
						className: "size-8 shrink-0 object-contain"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0 flex-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: `text-xs font-bold leading-snug ${m.done ? "line-through opacity-75" : ""}`,
							children: m.title
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-0.5 text-[10px] leading-tight text-[var(--fy-fg-m)]",
							children: m.hint
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-1 pt-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => toggleManual(m.id),
						disabled: m.auto,
						id: `mission-check-${m.id}`,
						className: `inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold transition ${m.done ? "bg-[var(--fy-700)] text-white" : "border border-[var(--fy-border)] bg-[var(--fy-card)] hover:bg-[var(--fy-soft)]"}`,
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { size: 12 }),
							" ",
							m.done ? "เสร็จแล้ว" : "ติ๊กเสร็จ"
						]
					}), m.goView && !m.done && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => {
							setOpen(false);
							onNavigate(m.goView);
						},
						className: "min-h-8 whitespace-nowrap rounded-full px-2 text-[11px] font-bold text-[var(--fy-600)] hover:underline",
						children: "ทำเลย →"
					})]
				})]
			}, m.id))
		})]
	});
}
/**
* JAGUAR SPK — Owner & Staff Command Dashboard
* Built in the Fernly dashboard design language (emerald accent mixing, hero KPI card,
* swirl shift timer, interactive 7-day bar chart, Kanban order board, live menu editor)
* wired directly to JAGUAR SPK's real Postgres database & server functions.
*/
var ACCENTS = [
	{
		name: "Jaguar Emerald",
		hex: "#00a651"
	},
	{
		name: "Forest Deep",
		hex: "#146c43"
	},
	{
		name: "Midnight Teal",
		hex: "#0f766e"
	},
	{
		name: "Royal Gold",
		hex: "#a16207"
	},
	{
		name: "Obsidian Slate",
		hex: "#334155"
	}
];
var NAV_ITEMS = [
	{
		id: "stamp",
		label: "ปั๊มแต้ม QR",
		short: "ปั๊มแต้ม",
		hint: "สแกนบัตร 10 แถม 1",
		img: "/brand/staff/staff-nav-stamp.webp"
	},
	{
		id: "pos",
		label: "ขายหน้าร้าน POS",
		short: "ขายของ",
		hint: "คิดเงิน & พิมพ์ใบเสร็จ",
		img: "/brand/pos/pos-counter-badge.webp"
	},
	{
		id: "orders",
		label: "บอร์ดออเดอร์",
		short: "ออเดอร์",
		hint: "รับส่งเดลิเวอรี่",
		img: "/brand/staff/staff-nav-orders.webp"
	},
	{
		id: "dash",
		label: "แดชบอร์ดเจ้าของ",
		short: "แดชบอร์ด",
		hint: "ยอดขาย & ลูกค้าประจำ",
		img: "/brand/staff/staff-nav-dash.webp"
	},
	{
		id: "shift",
		label: "สรุปปิดกะ",
		short: "ปิดกะ",
		hint: "นับเก๊ะ & ส่งยอด",
		img: "/brand/staff/staff-nav-shift.webp"
	},
	{
		id: "menu",
		label: "จัดการเมนู/ราคา",
		short: "เมนู/ราคา",
		hint: "แก้ราคา / ของหมด",
		img: "/brand/staff/staff-nav-menu.webp"
	},
	{
		id: "settings",
		label: "ตั้งค่าหน้าจอ",
		short: "ตั้งค่า",
		hint: "สีธีม & ชื่อพนักงาน",
		img: "/brand/staff/staff-nav-settings.webp"
	}
];
var KANBAN_COLS = [
	{
		id: "received",
		label: "รับออเดอร์",
		dot: "#e8a317"
	},
	{
		id: "delivering",
		label: "กำลังส่ง",
		dot: "var(--fy-600)"
	},
	{
		id: "delivered",
		label: "ส่งถึงแล้ว",
		dot: "var(--fy-hatch)"
	}
];
var STATUS_LABEL = {
	received: "รับออเดอร์",
	delivering: "กำลังส่ง",
	delivered: "ส่งถึงแล้ว",
	cancelled: "ยกเลิก"
};
var E_OUT = [
	.22,
	1,
	.36,
	1
];
var hms = (s) => [
	s / 3600,
	s % 3600 / 60,
	s % 60
].map((v) => String(Math.floor(v)).padStart(2, "0")).join(":");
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
var FERNLY_STYLE = `
.fy-root{
  --fy-950:color-mix(in srgb,var(--fy-a) 46%,#000);--fy-800:color-mix(in srgb,var(--fy-a) 76%,#000);
  --fy-700:var(--fy-a);--fy-600:color-mix(in oklab,var(--fy-a) 86%,#fff);
  --fy-400:color-mix(in oklab,var(--fy-a) 60%,#fff);--fy-100:color-mix(in oklab,var(--fy-a) 13%,#fff);
  --fy-bg:#eef1ef;--fy-muted:#f5f7f6;--fy-card:#ffffff;--fy-fg:#131a15;
  --fy-fg-m:#5f6b64;--fy-border:#dde3df;--fy-hatch:#8d9a92;
  --fy-soft:var(--fy-100);--fy-deep:color-mix(in srgb,var(--fy-950) 58%,#000);
  --fy-swirl:color-mix(in srgb,var(--fy-400) 24%,transparent);
  --fy-shadow:0 1px 2px rgb(19 26 21/.05),0 10px 24px -12px rgb(19 26 21/.12);
  color:var(--fy-fg);background:var(--fy-bg);border-radius:1.35rem;
  border:1px solid var(--fy-border);box-shadow:var(--fy-shadow);
}
.fy-root.fy-dark{
  --fy-bg:#0a0f0c;--fy-muted:#111914;--fy-card:#16201a;--fy-fg:#eef3ef;
  --fy-fg-m:#96a39b;--fy-border:#233128;--fy-hatch:#55665c;
  --fy-soft:color-mix(in oklab,var(--fy-a) 22%,#16201a);
  --fy-shadow:0 1px 2px rgb(0 0 0/.35),0 16px 32px -16px rgb(0 0 0/.75);
}
.fy-card{background:var(--fy-card);border:1px solid var(--fy-border);border-radius:1.1rem;box-shadow:var(--fy-shadow)}
.fy-hero{position:relative;overflow:hidden;color:#f1f8f3;border-radius:1.1rem;
  background:linear-gradient(135deg,var(--fy-800) 0%,var(--fy-950) 100%);
  box-shadow:0 14px 30px -16px color-mix(in srgb,var(--fy-950) 75%,transparent)}
.fy-hero::after{content:"";position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(90% 80% at 100% 100%,color-mix(in srgb,var(--fy-400) 30%,transparent),transparent 60%)}
.fy-swirl{position:relative;isolation:isolate;overflow:hidden;color:#eef6f1;border-radius:1.1rem;background:var(--fy-deep)}
.fy-swirl::before{content:"";position:absolute;inset:-40%;z-index:-1;background:
  repeating-radial-gradient(circle at 78% 70%,transparent 0 14px,var(--fy-swirl) 15px 16px),
  radial-gradient(70% 60% at 85% 85%,var(--fy-700),transparent 70%),
  radial-gradient(60% 50% at 10% 0%,var(--fy-950),transparent 70%)}
.fy-hatch{background:repeating-linear-gradient(-45deg,var(--fy-hatch) 0 2.5px,transparent 2.5px 7px);
  box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--fy-hatch) 38%,transparent)}
.fy-pill-btn{display:inline-flex;align-items:center;justify-content:center;gap:0.4rem;
  min-height:2.75rem;padding:0 1rem;border-radius:999px;font-size:0.82rem;font-weight:700;
  color:#f2f8f4;background:linear-gradient(180deg,var(--fy-700),var(--fy-950));
  transition:transform 150ms ease,filter 150ms ease}
.fy-pill-btn:hover{filter:brightness(1.08)}
.fy-pill-btn:active{transform:scale(0.97)}
.fy-ghost-btn{display:inline-flex;align-items:center;justify-content:center;gap:0.4rem;
  min-height:2.75rem;padding:0 0.9rem;border-radius:999px;font-size:0.82rem;font-weight:600;
  color:var(--fy-fg);background:var(--fy-card);border:1px solid var(--fy-border)}
.fy-ghost-btn:hover{background:var(--fy-soft)}
.fy-nav-btn{position:relative;display:flex;align-items:center;gap:0.65rem;width:100%;
  min-height:2.75rem;padding:0.5rem 0.8rem;border-radius:0.85rem;font-size:0.85rem;font-weight:600;
  color:var(--fy-fg-m);transition:color 150ms ease,background 150ms ease}
.fy-nav-btn:hover{color:var(--fy-fg);background:var(--fy-soft)}
.fy-nav-btn[aria-selected="true"]{color:#fff;background:linear-gradient(135deg,var(--fy-700),var(--fy-950))}
`;
function playOrderChime() {
	try {
		const AudioCtx = window.AudioContext || window.webkitAudioContext;
		if (!AudioCtx) return;
		const ctx = new AudioCtx();
		[880, 1174.66].forEach((freq, idx) => {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = "sine";
			osc.frequency.value = freq;
			const t0 = ctx.currentTime + idx * .14;
			gain.gain.setValueAtTime(.001, t0);
			gain.gain.exponentialRampToValueAtTime(.18, t0 + .02);
			gain.gain.exponentialRampToValueAtTime(1e-4, t0 + .32);
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start(t0);
			osc.stop(t0 + .34);
		});
		window.setTimeout(() => void ctx.close(), 900);
	} catch {}
}
function JaguarOwnerDashboard({ token, staffName, onStaffNameChange, onLogout, onError, setToast, onPickMember, stampConsole, activeView, onViewChange }) {
	const [theme, setTheme] = (0, import_react.useState)("dark");
	const [accent, setAccent] = (0, import_react.useState)("#00a651");
	const [soundOn, setSoundOn] = (0, import_react.useState)(true);
	const [search, setSearch] = (0, import_react.useState)("");
	const [notifOpen, setNotifOpen] = (0, import_react.useState)(false);
	const [dash, setDash] = (0, import_react.useState)(null);
	const [orders, setOrders] = (0, import_react.useState)([]);
	const [loading, setLoading] = (0, import_react.useState)(false);
	const [busyCode, setBusyCode] = (0, import_react.useState)(null);
	const [hoverBar, setHoverBar] = (0, import_react.useState)(null);
	const [shiftRunning, setShiftRunning] = (0, import_react.useState)(true);
	const [shiftSec, setShiftSec] = (0, import_react.useState)(0);
	const [shiftClosedToday, setShiftClosedToday] = (0, import_react.useState)(false);
	const seenOrderIds = (0, import_react.useRef)(null);
	const loadData = (0, import_react.useCallback)(async (silent = false) => {
		if (!silent) setLoading(true);
		try {
			const [d, o] = await Promise.all([staffDashboard({ data: { token } }), staffListOrders({ data: { token } })]);
			const incoming = o.filter((x) => x.status === "received");
			if (seenOrderIds.current) {
				const fresh = incoming.filter((x) => !seenOrderIds.current.has(x.orderCode));
				if (fresh.length > 0) {
					if (soundOn) playOrderChime();
					setToast({ msg: `ออเดอร์ใหม่เข้า! ${fresh[0].orderCode} (฿${fresh[0].total})` });
				}
			}
			seenOrderIds.current = new Set(incoming.map((x) => x.orderCode));
			setDash(d);
			setOrders(o);
		} catch (e) {
			if (!silent) onError(e);
		} finally {
			if (!silent) setLoading(false);
		}
	}, [
		token,
		onError,
		soundOn,
		setToast
	]);
	(0, import_react.useEffect)(() => {
		loadData(false);
		const id = window.setInterval(() => void loadData(true), 15e3);
		return () => window.clearInterval(id);
	}, [loadData]);
	const exportSalesCsv = () => {
		const esc = (v) => `"${String(v ?? "").replace(/"/g, "\"\"")}"`;
		const csv = "﻿" + [[
			"รหัสออเดอร์",
			"เวลา",
			"สถานะ",
			"ช่องทาง/ชำระเงิน",
			"รายการสินค้า",
			"ยอดรวม (บาท)",
			"พนักงาน"
		], ...orders.map((o) => [
			o.orderCode,
			o.createdAt,
			STATUS_LABEL[o.status],
			o.area ?? "เดลิเวอรี่",
			o.items.map((i) => `${i.name} x${i.qty}`).join(" | "),
			o.total,
			o.staffLabel ?? ""
		])].map((r) => r.map(esc).join(",")).join("\n");
		const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `jaguar-spk-sales-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`;
		document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
		setToast({ msg: `ส่งออกไฟล์ CSV (${orders.length} รายการ) แล้ว` });
	};
	(0, import_react.useEffect)(() => {
		if (!shiftRunning) return;
		const id = window.setInterval(() => setShiftSec((s) => s + 1), 1e3);
		return () => window.clearInterval(id);
	}, [shiftRunning]);
	const setOrderStatus = async (orderCode, status) => {
		setBusyCode(orderCode);
		try {
			const updated = await staffUpdateOrderStatus({ data: {
				token,
				orderCode,
				status,
				staffLabel: staffName
			} });
			setOrders((prev) => prev.map((o) => o.orderCode === orderCode ? updated : o));
			setToast({ msg: `${orderCode} → ${STATUS_LABEL[status]}` });
			staffDashboard({ data: { token } }).then(setDash).catch(() => {});
		} catch (e) {
			onError(e);
		} finally {
			setBusyCode(null);
		}
	};
	const activeOrders = (0, import_react.useMemo)(() => orders.filter((o) => o.status === "received" || o.status === "delivering"), [orders]);
	const filteredOrders = (0, import_react.useMemo)(() => {
		const q = search.trim().toLowerCase();
		if (!q) return orders;
		return orders.filter((o) => o.orderCode.toLowerCase().includes(q) || (o.area ?? "").toLowerCase().includes(q) || o.items.some((i) => i.name.toLowerCase().includes(q)));
	}, [orders, search]);
	const completionPct = (0, import_react.useMemo)(() => {
		const valid = orders.filter((o) => o.status !== "cancelled");
		if (valid.length === 0) return 100;
		const done = valid.filter((o) => o.status === "delivered").length;
		return Math.round(done / valid.length * 100);
	}, [orders]);
	const maxBar = (0, import_react.useMemo)(() => {
		if (!dash?.weeklyBars?.length) return 1;
		return Math.max(1, ...dash.weeklyBars.map((b) => b.revenue || b.stamps * 50 || 1));
	}, [dash]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(MotionConfig, {
		reducedMotion: "user",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("style", { children: FERNLY_STYLE }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: `fy-root ${theme === "dark" ? "fy-dark" : ""} overflow-hidden`,
			style: { "--fy-a": accent },
			id: "owner-dashboard",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid lg:grid-cols-[232px_minmax(0,1fr)]",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
					className: "hidden flex-col border-r border-[var(--fy-border)] bg-[var(--fy-muted)] p-4 lg:flex",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5 px-2 pb-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: "/brand/logo-hd-2026/logo-nav.webp",
								alt: "JAGUAR SPK",
								className: "h-9 w-auto object-contain"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "rounded-full bg-[var(--fy-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--fy-fg)]",
								children: "OWNER"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--fy-fg-m)]",
							children: "เมนูจัดการ"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
							className: "grid gap-1.5",
							role: "tablist",
							"aria-label": "เมนูพนักงาน",
							children: NAV_ITEMS.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								role: "tab",
								"aria-selected": activeView === item.id,
								className: "fy-nav-btn !py-2",
								onClick: () => onViewChange(item.id),
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: item.img,
										alt: "",
										className: "size-7 shrink-0 object-contain drop-shadow-[0_3px_4px_rgb(0_0_0/0.45)]"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "min-w-0 flex-1 text-left leading-tight",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block truncate text-[13px] font-bold",
											children: item.label
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `block truncate text-[10px] ${activeView === item.id ? "text-white/75" : "text-[var(--fy-fg-m)]"}`,
											children: item.hint
										})]
									}),
									item.id === "orders" && activeOrders.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-400",
										children: activeOrders.length
									})
								]
							}, item.id))
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "fy-swirl mt-auto p-3.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] font-semibold uppercase tracking-wider opacity-80",
									children: "Shift Live"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-1 font-mono text-2xl font-extrabold tracking-tight",
									children: hms(shiftSec)
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-0.5 truncate text-xs opacity-75",
									children: staffName || "พนักงานกะดึก"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "mt-3 flex gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setShiftRunning((r) => !r),
										className: "inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-full bg-white/15 px-2.5 text-xs font-bold text-white hover:bg-white/25",
										children: [shiftRunning ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pause, { size: 13 }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { size: 13 }), shiftRunning ? "พักกะ" : "ต่อกะ"]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => onViewChange("shift"),
										className: "inline-flex min-h-9 items-center justify-center rounded-full bg-white px-3 text-xs font-extrabold text-[#0b2616] hover:bg-white/90",
										children: "ปิดกะ"
									})]
								})
							]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0 p-3.5 sm:p-5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--fy-border)] pb-3.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative min-w-0 flex-1 sm:max-w-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, {
									size: 15,
									className: "pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "search",
									value: search,
									onChange: (e) => setSearch(e.target.value),
									placeholder: "ค้นหารหัสออเดอร์ / สินค้า...",
									className: "min-h-11 w-full rounded-full border border-[var(--fy-border)] bg-[var(--fy-card)] pl-9 pr-3.5 text-sm text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:outline-none focus:ring-2 focus:ring-[var(--fy-700)]",
									id: "owner-search"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										className: "fy-ghost-btn !px-3",
										onClick: () => void loadData(),
										disabled: loading,
										"aria-label": "รีเฟรชข้อมูล",
										id: "owner-refresh",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, {
											size: 15,
											className: loading ? "animate-spin" : ""
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										className: "fy-ghost-btn !px-3",
										onClick: () => {
											const next = !soundOn;
											setSoundOn(next);
											if (next) playOrderChime();
											setToast({ msg: next ? "เปิดเสียงแจ้งเตือนออเดอร์ใหม่" : "ปิดเสียงแจ้งเตือน" });
										},
										"aria-label": soundOn ? "ปิดเสียงแจ้งเตือน" : "เปิดเสียงแจ้งเตือน",
										id: "owner-sound-toggle",
										children: soundOn ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { size: 15 }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, { size: 15 })
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										className: "fy-ghost-btn !px-3",
										onClick: () => setTheme((t) => t === "dark" ? "light" : "dark"),
										"aria-label": "สลับโหมดสี",
										id: "owner-theme-toggle",
										children: theme === "dark" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sun, { size: 15 }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Moon, { size: 15 })
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "relative",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											className: "fy-ghost-btn relative !px-3",
											onClick: () => setNotifOpen((o) => !o),
											"aria-label": "แจ้งเตือนออเดอร์",
											id: "owner-notif",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { size: 15 }), activeOrders.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-amber-500 text-[10px] font-extrabold text-black",
												children: activeOrders.length
											})]
										}), notifOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "fy-card absolute right-0 top-12 z-40 w-64 p-3 text-left",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-xs font-bold text-[var(--fy-fg-m)]",
												children: [
													"ออเดอร์ที่รอจัดการ (",
													activeOrders.length,
													")"
												]
											}), activeOrders.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "mt-2 text-xs text-[var(--fy-fg-m)]",
												children: "ไม่มีออเดอร์ค้างอยู่"
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
												className: "mt-2 grid gap-1.5",
												children: activeOrders.slice(0, 5).map((o) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													className: "flex w-full items-center justify-between rounded-lg bg-[var(--fy-muted)] px-2.5 py-2 text-xs hover:bg-[var(--fy-soft)]",
													onClick: () => {
														setNotifOpen(false);
														onViewChange("orders");
													},
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-mono font-bold",
														children: o.orderCode
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
														"฿",
														o.total,
														" · ",
														STATUS_LABEL[o.status]
													] })]
												}) }, o.orderCode))
											})]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										className: "fy-ghost-btn !px-3 text-xs",
										onClick: onLogout,
										id: "staff-logout",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogOut, { size: 15 }),
											" ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "hidden sm:inline",
												children: "ล็อกเครื่อง"
											})
										]
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "mt-3 grid grid-cols-4 gap-1.5 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-1.5 sm:grid-cols-7 lg:hidden",
							role: "tablist",
							children: NAV_ITEMS.map((item) => {
								const on = activeView === item.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									role: "tab",
									"aria-selected": on,
									onClick: () => onViewChange(item.id),
									id: `staff-tab-${item.id}`,
									className: `relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-bold transition ${on ? "bg-gradient-to-b from-[var(--fy-700)] to-[var(--fy-950)] text-white shadow" : "text-[var(--fy-fg-m)]"}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: item.img,
											alt: "",
											className: "size-7 object-contain drop-shadow-[0_2px_3px_rgb(0_0_0/0.45)]"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "truncate",
											children: item.short
										}),
										item.id === "orders" && activeOrders.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-amber-500 text-[9px] font-extrabold text-black",
											children: activeOrders.length
										})
									]
								}, item.id);
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(JaguarShiftMissions, {
							todayStamps: dash?.todayStamps ?? 0,
							todayDelivered: dash?.todayDelivered ?? 0,
							activeOrders: activeOrders.length,
							hasClosedToday: shiftClosedToday,
							onNavigate: onViewChange,
							onAllDone: () => {
								if (soundOn) playOrderChime();
								setToast({ msg: "ครบภารกิจกะนี้ 5/5 แล้ว! เยี่ยมมาก" });
							}
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AnimatePresence, {
							mode: "wait",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(motion.div, {
								initial: {
									opacity: 0,
									y: 8
								},
								animate: {
									opacity: 1,
									y: 0
								},
								exit: {
									opacity: 0,
									y: -6
								},
								transition: {
									duration: .18,
									ease: E_OUT
								},
								className: "mt-4",
								children: [
									activeView === "stamp" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: stampConsole }),
									activeView === "pos" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(JaguarPosCounter, {
										token,
										staffName,
										search,
										onSaleRecorded: () => void loadData(),
										onError,
										setToast,
										onGoStamp: onPickMember
									}),
									activeView === "shift" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(JaguarShiftClose, {
										token,
										staffName,
										onError,
										setToast,
										onClosed: () => setShiftClosedToday(true)
									}),
									activeView === "dash" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid gap-4",
										id: "staff-dash-panel",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "grid grid-cols-2 gap-3 xl:grid-cols-4",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "fy-hero p-4",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-center justify-between",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "text-xs font-semibold opacity-85",
																	children: "ยอดออเดอร์วันนี้"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "grid size-7 place-items-center rounded-full bg-white/15",
																	children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { size: 14 })
																})]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
																className: "price mt-2 text-3xl font-extrabold",
																id: "dash-revenue-today",
																children: ["฿", dash?.todayRevenue ?? 0]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
																className: "mt-1 text-[11px] opacity-80",
																children: [
																	"ส่งแล้ว ",
																	dash?.todayDelivered ?? 0,
																	" ออเดอร์วันนี้"
																]
															})
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "fy-card p-4",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-center justify-between text-[var(--fy-fg-m)]",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "text-xs font-semibold",
																	children: "แต้มที่ปั๊มวันนี้"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stamp, { size: 15 })]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
																className: "mt-2 font-display text-3xl font-extrabold text-[var(--fy-600)]",
																id: "dash-stamps-today",
																children: ["+", dash?.todayStamps ?? 0]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
																className: "mt-1 text-[11px] text-[var(--fy-fg-m)]",
																children: [
																	"แลกฟรีวันนี้ ",
																	dash?.todayRedeems ?? 0,
																	" ครั้ง"
																]
															})
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "fy-card p-4",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-center justify-between text-[var(--fy-fg-m)]",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "text-xs font-semibold",
																	children: "ออเดอร์กำลังส่ง"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bike, { size: 15 })]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
																className: "mt-2 font-display text-3xl font-extrabold",
																children: dash?.activeOrders ?? 0
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																type: "button",
																onClick: () => onViewChange("orders"),
																className: "mt-1 text-[11px] font-semibold text-[var(--fy-600)] hover:underline",
																children: "เปิดบอร์ดออเดอร์ →"
															})
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "fy-card p-4",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex items-center justify-between text-[var(--fy-fg-m)]",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "text-xs font-semibold",
																	children: "สมาชิกทั้งหมด"
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, { size: 15 })]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
																className: "mt-2 font-display text-3xl font-extrabold",
																children: dash?.totalMembers ?? 0
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
																className: "mt-1 text-[11px] text-[var(--fy-fg-m)]",
																children: "ระบบสะสม 10 แถม 1"
															})
														]
													})
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "grid gap-3 xl:grid-cols-12",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
													className: "fy-card p-4 xl:col-span-7",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center justify-between",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
															className: "flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartColumn, { size: 14 }), " สรุป 7 วันล่าสุด (เวลาไทย)"]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
															className: "mt-0.5 text-xs text-[var(--fy-fg-m)]",
															children: hoverBar !== null && dash?.weeklyBars[hoverBar] ? `${dash.weeklyBars[hoverBar].full}: ยอด ฿${dash.weeklyBars[hoverBar].revenue} · ${dash.weeklyBars[hoverBar].orders} ออเดอร์ · +${dash.weeklyBars[hoverBar].stamps} แต้ม` : "แตะหรือชี้ที่แท่งเพื่อดูรายละเอียดแต่ละวัน"
														})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
															type: "button",
															onClick: exportSalesCsv,
															className: "fy-ghost-btn shrink-0 !min-h-9 !px-3 !text-xs",
															id: "dash-export-csv",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { size: 13 }), " Export CSV"]
														})]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "mt-4 grid h-40 grid-cols-7 items-end gap-2 pt-2",
														children: (dash?.weeklyBars ?? []).map((bar, idx) => {
															const score = bar.revenue || bar.stamps * 50;
															const pct = score > 0 ? Math.max(18, Math.round(score / maxBar * 100)) : 14;
															const isToday = idx === 6;
															return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																type: "button",
																onMouseEnter: () => setHoverBar(idx),
																onMouseLeave: () => setHoverBar(null),
																onClick: () => setHoverBar(idx),
																className: "flex h-full flex-col items-center justify-end gap-1.5 focus:outline-none",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(motion.div, {
																	initial: { height: "10%" },
																	animate: { height: `${pct}%` },
																	transition: {
																		duration: .45,
																		delay: idx * .04,
																		ease: E_OUT
																	},
																	className: `w-full max-w-[34px] rounded-full ${isToday ? "bg-gradient-to-t from-[var(--fy-950)] to-[var(--fy-600)]" : score > 0 ? "bg-[var(--fy-700)]/80" : "fy-hatch"}`
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: `text-[11px] font-bold ${isToday ? "text-[var(--fy-600)]" : "text-[var(--fy-fg-m)]"}`,
																	children: bar.day
																})]
															}, `${bar.day}-${idx}`);
														})
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
													className: "fy-card flex flex-col justify-between p-4 xl:col-span-5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center justify-between",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
															className: "text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]",
															children: "อัตราการส่งสำเร็จ"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "rounded-full bg-[var(--fy-soft)] px-2.5 py-0.5 text-xs font-bold",
															children: [
																orders.filter((o) => o.status === "delivered").length,
																"/",
																orders.filter((o) => o.status !== "cancelled").length
															]
														})]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "my-3 flex items-center gap-4",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
															viewBox: "0 0 100 100",
															className: "size-24 shrink-0 -rotate-90",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
																cx: "50",
																cy: "50",
																r: "40",
																fill: "none",
																stroke: "var(--fy-border)",
																strokeWidth: "10"
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
																cx: "50",
																cy: "50",
																r: "40",
																fill: "none",
																stroke: "var(--fy-700)",
																strokeWidth: "10",
																strokeLinecap: "round",
																strokeDasharray: `${completionPct / 100 * 251.2} 251.2`
															})]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
																className: "font-display text-3xl font-extrabold",
																children: [completionPct, "%"]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
																className: "text-xs text-[var(--fy-fg-m)]",
																children: "ออเดอร์ที่ส่งถึงหน้าบ้านแล้ว"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																type: "button",
																onClick: () => onViewChange("stamp"),
																className: "fy-pill-btn mt-2.5 !min-h-9 !px-3.5 !text-xs",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stamp, { size: 13 }), " ไปหน้าสแกน QR"]
															})
														] })]
													})]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "grid gap-3 xl:grid-cols-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
													className: "fy-card p-4",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, { size: 14 }), " ลูกค้าประจำ (Top Members)"]
													}), !dash?.topMembers.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "mt-3 text-sm text-[var(--fy-fg-m)]",
														children: "ยังไม่มีสมาชิกในระบบ"
													}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
														className: "mt-2.5 divide-y divide-[var(--fy-border)]",
														id: "dash-top-members",
														children: dash.topMembers.map((m, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
															className: "flex items-center justify-between gap-2 py-2",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																type: "button",
																className: "min-h-11 text-left hover:underline",
																onClick: () => onPickMember(m.memberCode),
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
																	className: "font-mono text-sm font-bold",
																	children: [
																		"#",
																		i + 1,
																		" ",
																		m.memberCode
																	]
																}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
																	className: "text-xs text-[var(--fy-fg-m)]",
																	children: [
																		"กระท่อม ",
																		m.kratomPoints,
																		"/10 · กัญชา ",
																		m.cannabisPoints,
																		"/10"
																	]
																})]
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "rounded-full bg-[var(--fy-soft)] px-2.5 py-1 text-xs font-bold",
																children: [
																	"รวม ",
																	m.totalStamps,
																	" แต้ม"
																]
															})]
														}, m.memberCode))
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
													className: "fy-card p-4",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardList, { size: 14 }), " ประวัติปั๊มแต้มล่าสุด"]
													}), !dash?.recentEvents.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "mt-3 text-sm text-[var(--fy-fg-m)]",
														children: "ยังไม่มีรายการปั๊มแต้ม"
													}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
														className: "mt-2.5 divide-y divide-[var(--fy-border)] text-sm",
														children: dash.recentEvents.map((ev) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
															className: "flex items-center justify-between gap-2 py-2",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "truncate",
																children: [
																	/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
																		className: "font-mono text-xs",
																		children: ev.memberCode
																	}),
																	" ",
																	/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																		className: "font-bold text-[var(--fy-600)]",
																		children: ev.delta > 0 ? `+${ev.delta}` : ev.delta
																	}),
																	" ",
																	"(",
																	ev.kind === "kratom" ? "กระท่อม" : "กัญชา",
																	")",
																	ev.staffLabel ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																		className: "text-[var(--fy-fg-m)]",
																		children: [" · ", ev.staffLabel]
																	}) : null
																]
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "shrink-0 text-xs text-[var(--fy-fg-m)]",
																children: fmtTime(ev.createdAt)
															})]
														}, ev.id))
													})]
												})]
											})
										]
									}),
									activeView === "orders" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid gap-3",
										id: "staff-orders-panel",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-sm text-[var(--fy-fg-m)]",
												children: [
													"บอร์ดออเดอร์ (",
													filteredOrders.length,
													" รายการ)"
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												className: "fy-ghost-btn !min-h-10 !px-3.5 !text-xs",
												onClick: () => void loadData(),
												disabled: loading,
												id: "staff-orders-refresh",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, {
													size: 14,
													className: loading ? "animate-spin" : ""
												}), " รีเฟรช"]
											})]
										}), loading && orders.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "flex justify-center py-10 text-[var(--fy-fg-m)]",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "animate-spin" })
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "grid gap-3 xl:grid-cols-3",
											children: KANBAN_COLS.map((col) => {
												const colOrders = filteredOrders.filter((o) => o.status === col.id);
												return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "mb-2.5 flex items-center justify-between px-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "flex items-center gap-2 text-xs font-bold uppercase tracking-wider",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "size-2.5 rounded-full",
																style: { background: col.dot }
															}), col.label]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "rounded-full bg-[var(--fy-card)] px-2 py-0.5 text-xs font-bold text-[var(--fy-fg-m)]",
															children: colOrders.length
														})]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "grid gap-2.5",
														children: colOrders.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
															className: "rounded-xl border border-dashed border-[var(--fy-border)] py-6 text-center text-xs text-[var(--fy-fg-m)]",
															children: "ไม่มีออเดอร์ในช่องนี้"
														}) : colOrders.map((o) => {
															const isBusy = busyCode === o.orderCode;
															return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
																className: "fy-card p-3.5",
																id: `staff-order-${o.orderCode}`,
																children: [
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "flex items-start justify-between gap-2",
																		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
																			className: "font-mono text-sm font-extrabold text-[var(--fy-600)]",
																			children: o.orderCode
																		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
																			className: "flex items-center gap-1 text-[11px] text-[var(--fy-fg-m)]",
																			children: [
																				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { size: 11 }),
																				" ",
																				fmtTime(o.createdAt),
																				" ",
																				o.area ? `· ${o.area}` : ""
																			]
																		})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																			className: "price text-base font-extrabold",
																			children: ["฿", o.total]
																		})]
																	}),
																	/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
																		className: "mt-2 space-y-0.5 text-xs",
																		children: o.items.map((it, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
																			className: "flex justify-between gap-2",
																			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																				className: "truncate",
																				children: [
																					it.name,
																					" ",
																					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																						className: "text-[var(--fy-fg-m)]",
																						children: ["×", it.qty]
																					})
																				]
																			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																				className: "shrink-0 text-[var(--fy-fg-m)]",
																				children: ["฿", it.price * it.qty]
																			})]
																		}, `${it.id}-${idx}`))
																	}),
																	(o.status === "received" || o.status === "delivering") && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "mt-3 flex items-center gap-1.5 border-t border-[var(--fy-border)] pt-2.5",
																		children: [
																			o.status === "received" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																				type: "button",
																				className: "fy-pill-btn flex-1 !min-h-10 !text-xs",
																				disabled: isBusy,
																				onClick: () => void setOrderStatus(o.orderCode, "delivering"),
																				id: `order-ship-${o.orderCode}`,
																				children: [isBusy ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
																					size: 13,
																					className: "animate-spin"
																				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bike, { size: 14 }), "ออกส่งแล้ว"]
																			}),
																			o.status === "delivering" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
																				type: "button",
																				className: "fy-pill-btn flex-1 !min-h-10 !text-xs",
																				disabled: isBusy,
																				onClick: () => void setOrderStatus(o.orderCode, "delivered"),
																				id: `order-done-${o.orderCode}`,
																				children: [isBusy ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
																					size: 13,
																					className: "animate-spin"
																				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { size: 14 }), "ส่งถึงแล้ว"]
																			}),
																			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
																				type: "button",
																				className: "fy-ghost-btn !min-h-10 !px-2.5",
																				disabled: isBusy,
																				onClick: () => void setOrderStatus(o.orderCode, "cancelled"),
																				"aria-label": "ยกเลิกออเดอร์",
																				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleX, { size: 14 })
																			})
																		]
																	})
																]
															}, o.orderCode);
														})
													})]
												}, col.id);
											})
										})]
									}),
									activeView === "menu" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StaffMenuPanel, {
										token,
										onError,
										setToast
									}),
									activeView === "settings" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid gap-4 sm:grid-cols-2",
										id: "staff-settings-panel",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
											className: "fy-card p-4",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Palette, { size: 14 }), " สีธีมแดชบอร์ด"]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "mt-3 flex flex-wrap gap-2",
													children: ACCENTS.map((a) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => setAccent(a.hex),
														className: `flex min-h-11 items-center gap-2 rounded-full border px-3 text-xs font-bold ${accent === a.hex ? "border-[var(--fy-700)] bg-[var(--fy-soft)]" : "border-[var(--fy-border)]"}`,
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "size-4 rounded-full",
															style: { background: a.hex }
														}), a.name]
													}, a.hex))
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "mt-4 flex gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => setTheme("dark"),
														className: theme === "dark" ? "fy-pill-btn flex-1" : "fy-ghost-btn flex-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Moon, { size: 14 }), " โหมดมืด"]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => setTheme("light"),
														className: theme === "light" ? "fy-pill-btn flex-1" : "fy-ghost-btn flex-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sun, { size: 14 }), " โหมดสว่าง"]
													})]
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
											className: "fy-card p-4",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserRound, { size: 14 }), " ข้อมูลพนักงานกะนี้"]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "mt-3 grid gap-1.5 text-xs text-[var(--fy-fg-m)]",
												children: ["ชื่อพนักงาน (บันทึกในประวัติปั๊มแต้มและออเดอร์)", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "text",
													value: staffName,
													maxLength: 40,
													onChange: (e) => onStaffNameChange(e.target.value),
													placeholder: "เช่น บอส, แบงค์...",
													className: "min-h-11 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)]"
												})]
											})]
										})]
									})
								]
							}, activeView)
						})
					]
				})]
			})
		})]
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
		className: `wrap py-6 pb-20 ${session ? "max-w-6xl" : "max-w-lg"}`,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex items-center justify-between gap-2",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
					to: "/",
					className: "inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-ink",
					id: "staff-back",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { size: 16 }), " หน้าร้าน"]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "kicker mt-3 flex items-center gap-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { size: 14 }), " Staff & Owner Console"]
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
			}) : session ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Console, {
					session,
					onLogout: logout,
					onExpired: () => {
						logout();
						setToast({
							msg: "หมดเวลาใช้งาน ใส่ PIN ใหม่",
							error: true
						});
					},
					setToast
				})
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
function Console({ session, onLogout, onExpired, setToast }) {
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
	const stampConsole = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mx-auto grid max-w-lg gap-4",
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
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(JaguarOwnerDashboard, {
		token: session.token,
		staffName,
		onStaffNameChange: (name) => {
			setStaffName(name);
			sessionStorage.setItem(NAME_KEY, name);
		},
		onLogout,
		onError: fail,
		setToast,
		onPickMember: (memberCode) => {
			setTab("stamp");
			lookup(memberCode);
		},
		stampConsole,
		activeView: tab,
		onViewChange: setTab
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
