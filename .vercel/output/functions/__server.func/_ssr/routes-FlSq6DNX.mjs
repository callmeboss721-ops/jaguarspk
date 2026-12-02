import { i as __toESM } from "../_runtime.mjs";
import { J as require_react, S as require_jsx_runtime, b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as COMBO, c as MAPS_URL, d as lineMessage, f as lineOrderUrl, i as useShop, l as MENU, n as QUICK, o as LINE_ID, r as shipCopy, s as LINE_URL, u as findProduct } from "./router-CE4t3Kxt.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-FlSq6DNX.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function Home() {
	const shop = useShop();
	const [cat, setCat] = (0, import_react.useState)("all");
	const visible = MENU.filter((item) => cat === "all" || item.cat === cat);
	const lines = shop.cart.flatMap((line) => {
		const product = findProduct(line.id);
		return product ? [{
			...product,
			qty: line.qty
		}] : [];
	});
	const orderUrl = lineOrderUrl(lineMessage(lines, shop.total));
	const fill = Math.min(100, Math.round(shop.total / 150 * 100));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "pb-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "grid items-center gap-6 py-8 lg:grid-cols-2 lg:py-12",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "kicker",
						children: "JAGUAR ATELIER · ซอยบุญศิริ 6"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h1", {
						className: "mt-3 font-display text-4xl font-extrabold leading-none lg:text-6xl",
						children: [
							"สตรีทพรีเมียม",
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("br", {}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-em-hi",
								children: "เขียวมรกต"
							}),
							" 24 ชม."
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-4 max-w-md text-sm leading-relaxed text-muted",
						children: "น้ำกระท่อม 1 ลิตรและดอกสมุนไพร ส่งฟรีบางเมือง–ปากน้ำเมื่อครบ 150฿ สะสมครบ 10 แถมฟรี 1"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-5 flex flex-col gap-3 sm:flex-row",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
							to: "/",
							hash: "menu",
							className: "plate plate-em h-14 w-full sm:w-56",
							children: "เลือกเมนูเลย"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "plate plate-cream h-14 w-full sm:w-56",
							onClick: () => shop.add(COMBO.id),
							children: "ชุดคอมโบ 150฿ ส่งฟรี"
						})]
					})
				] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "pedestal",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
						src: "/brand/logo-hd-2026/jaguar_spk_logo_street_badge.png",
						alt: "ตราสัญลักษณ์ JAGUAR SPK",
						className: "float-y w-44 max-w-[58%] object-contain sm:w-56"
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "grid grid-cols-4 gap-2.5 lg:grid-cols-8",
				children: QUICK.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(QuickTile, {
					item,
					onAdd: shop.add
				}, item.label))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				id: "ship",
				className: "mt-7 rounded-card border border-em/40 bg-surface/80 p-4 backdrop-blur-md",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0 flex-1",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "font-display text-2xl font-extrabold",
									children: "หลอดส่งฟรี 150฿"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "mt-1 flex items-baseline justify-between gap-3 text-sm font-bold",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: shipCopy(shop.total) }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-display text-lg text-gold",
										children: [shop.total, "฿"]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "mt-2 h-3 overflow-hidden rounded-full bg-bg",
									"aria-hidden": true,
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "tube-fill h-full",
										style: { width: `${fill}%` }
									})
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
							href: orderUrl,
							target: "_blank",
							rel: "noopener noreferrer",
							className: "plate plate-line h-12 w-full sm:w-52",
							children: ["สั่งเข้า LINE ", LINE_ID]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-display text-lg font-extrabold",
							children: "ชุดคอมโบ 150฿"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted",
							children: "กดครั้งเดียว หลอดส่งฟรีเต็มทันที"
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "plate plate-cream h-12 w-40 text-sm",
							onClick: () => shop.add(COMBO.id),
							children: "ใส่คอมโบ"
						})]
					}),
					lines.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
						className: "mt-4 space-y-2",
						children: [lines.map((line) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
							className: "flex items-center justify-between gap-3 text-sm",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								line.name,
								" × ",
								line.qty
							] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex items-center gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-display font-extrabold text-gold",
									children: [line.price * line.qty, "฿"]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									className: "font-bold text-muted",
									onClick: () => shop.remove(line.id),
									children: "ลด"
								})]
							})]
						}, line.id)), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "text-xs font-bold text-muted",
							onClick: shop.clear,
							children: "ล้างตะกร้า"
						}) })]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-4 text-sm text-muted",
						children: "ตะกร้าว่าง · เลือกจาก 8 เมนูหรือใส่ชุดคอมโบ"
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				id: "menu",
				className: "mt-8",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-end justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "font-display text-3xl font-extrabold",
							children: "เมนู 8 รายการ"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-wrap gap-2",
							role: "tablist",
							"aria-label": "กรองเมนู",
							children: [
								["all", "ทั้งหมด"],
								["bottle", "น้ำใบ 1L"],
								["flower", "ดอกสมุนไพร"]
							].map(([id, label]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								role: "tab",
								"aria-selected": cat === id,
								className: `h-10 rounded-full border px-4 text-sm font-bold ${cat === id ? "border-em bg-em text-ink" : "border-line bg-surface text-muted"}`,
								onClick: () => setCat(id),
								children: label
							}, id))
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-2 text-xs text-muted",
						children: "เมนูดอกสมุนไพรสำหรับผู้ที่มีอายุ 20 ปีขึ้นไป"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4",
						children: visible.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
							className: "rounded-card border border-line bg-surface/85 p-2.5 backdrop-blur-md",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: item.image,
									alt: item.name,
									className: "aspect-square w-full rounded-2xl object-cover"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-2 text-xs font-extrabold text-em-hi",
									children: item.tag
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-display text-lg font-extrabold leading-tight",
									children: item.name
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "mt-2 flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "font-display text-xl font-extrabold text-gold",
										children: [item.price, "฿"]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										className: "h-11 rounded-xl border border-em bg-em/15 px-3 text-sm font-extrabold text-ink",
										onClick: () => shop.add(item.id),
										children: "+ เพิ่ม"
									})]
								})
							]
						}, item.id))
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-8 grid gap-3 sm:grid-cols-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
					to: "/card",
					className: "rounded-card border border-line bg-surface/80 p-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/brand/v4/png/512/kratom-leaf.png",
							alt: "",
							className: "size-16 object-contain"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "mt-2 font-display text-2xl font-extrabold",
							children: "บัตรกระท่อม"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted",
							children: "เหรียญอุ้งเท้า · คูปองฟรี 1 · QR พื้นขาว"
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
					to: "/cannabis-card",
					className: "rounded-card border border-line bg-surface/80 p-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/brand/v4/png/512/cannabis-pass.png",
							alt: "",
							className: "size-16 object-contain"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "mt-2 font-display text-2xl font-extrabold",
							children: "บัตรกัญชา"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted",
							children: "สะสมดอกสมุนไพร · สแกนกลางคืนได้เลย"
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("footer", {
				className: "mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line py-6 text-sm text-muted",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "97/56 ซอยบุญศิริ 6 สมุทรปราการ · เปิด 24 ชม." }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "flex gap-4 font-bold",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
						href: MAPS_URL,
						target: "_blank",
						rel: "noopener noreferrer",
						className: "text-gold",
						children: "แผนที่"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
						href: LINE_URL,
						target: "_blank",
						rel: "noopener noreferrer",
						className: "text-em-hi",
						children: ["LINE ", LINE_ID]
					})]
				})]
			})
		]
	});
}
function QuickTile({ item, onAdd }) {
	const inner = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
		src: item.icon,
		alt: "",
		className: "mx-auto size-12 object-contain"
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "mt-1 block text-xs font-bold leading-tight text-ink",
		children: item.label
	})] });
	if (item.href === "line") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
		href: LINE_URL,
		target: "_blank",
		rel: "noopener noreferrer",
		className: "ico-tile",
		children: inner
	});
	if (item.href === "maps") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
		href: MAPS_URL,
		target: "_blank",
		rel: "noopener noreferrer",
		className: "ico-tile",
		children: inner
	});
	if ("add" in item) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		className: "ico-tile",
		onClick: () => onAdd(item.add),
		children: inner
	});
	if (item.href === "/card") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
		to: "/card",
		className: "ico-tile",
		children: inner
	});
	if (item.href === "/cannabis-card") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
		to: "/cannabis-card",
		className: "ico-tile",
		children: inner
	});
	const hash = item.href.startsWith("/#") ? item.href.slice(2) : "menu";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
		to: "/",
		hash,
		className: "ico-tile",
		children: inner
	});
}
//#endregion
export { Home as component };
