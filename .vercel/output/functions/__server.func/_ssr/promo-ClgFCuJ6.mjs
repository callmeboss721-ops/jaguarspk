import { o as __toESM } from "../_runtime.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as require_jsx_runtime } from "../_libs/radix-ui__react-context+react.mjs";
import { X as Check, rt as ArrowRight, s as Truck } from "../_libs/lucide-react.mjs";
import { a as shipCopy, d as MENU, o as useShop, s as COMBO } from "./router-Brz-6nc1.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/promo-ClgFCuJ6.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var BOTTLES = MENU.filter((m) => m.cat === "bottle");
var SUPERBOOF = MENU.find((m) => m.id === "superboof");
function useAdded() {
	const [added, setAdded] = (0, import_react.useState)(null);
	const flash = (id) => {
		setAdded(id);
		window.setTimeout(() => setAdded((cur) => cur === id ? null : cur), 1600);
	};
	return {
		added,
		flash
	};
}
function PromoPage() {
	const shop = useShop();
	const { added, flash } = useAdded();
	const [bottle, setBottle] = (0, import_react.useState)(BOTTLES[0].id);
	const fill = Math.min(100, shop.total / 150 * 100);
	const freeShip = shop.total >= 150;
	const pick = BOTTLES.find((b) => b.id === bottle);
	const addMany = (id, n, key) => {
		for (let i = 0; i < n; i++) shop.add(id);
		flash(key);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "pb-20",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
			className: "promo-hero",
			"aria-labelledby": "promo-title",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("picture", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("source", {
				media: "(min-width: 768px)",
				srcSet: "/brand/promo/banner-wide.webp"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
				src: "/brand/promo/banner-mobile.webp",
				alt: "มาสคอตเสือจากัวร์ถือขวดน้ำกระท่อมและกระปุกดอก หน้ากำแพงกราฟฟิตี้",
				className: "promo-hero-img",
				width: 640,
				height: 602,
				fetchPriority: "high"
			})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "promo-hero-copy wrap",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
						src: "/brand/ui/tag-drop-2026.webp",
						alt: "Drop 2026",
						className: "promo-hero-tag",
						width: 320,
						height: 64
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h1", {
						id: "promo-title",
						className: "street-title mt-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "hl",
								children: "โปรเด็ด"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("br", {}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "gold",
								children: "คืนนี้"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "lede mt-3 max-w-xs text-ink/85",
						children: [
							"ราคาจริง ส่งดึกถึงหน้าบ้าน ครบ ฿",
							150,
							" ส่งฟรีบางเมือง–ปากน้ำ"
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
						href: "#deals",
						className: "btn btn-primary mt-5",
						id: "promo-cta",
						children: ["ดูโปรทั้งหมด ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, { size: 18 })]
					})
				]
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "wrap",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "ship-panel mt-6",
				id: "promo-ship",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 text-sm",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, {
							size: 16,
							className: freeShip ? "text-em-hi" : "text-gold"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-medium",
							children: shipCopy(shop.total)
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "price ml-auto text-gold",
							children: ["฿", shop.total]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "meter mt-2.5",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: { width: `${fill}%` } })
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				id: "deals",
				className: "section wall wall-menu",
				"aria-labelledby": "deals-title",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "eyebrow",
						children: "Tonight's deals"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						id: "deals-title",
						className: "h-section mt-2",
						children: "เลือกโปรได้เลย"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "deal-grid mt-5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
								className: "deal deal-gold",
								id: "deal-combo",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: "/brand/ui/tag-combo-150.webp",
										alt: "Combo 150฿",
										className: "deal-patch",
										width: 280,
										height: 60
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "deal-media duo",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: "/brand/menu-v2/kratom-red.webp",
											alt: "",
											loading: "lazy",
											width: 768,
											height: 768
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: "/brand/menu-v2/cannabis-superboof.webp",
											alt: "",
											loading: "lazy",
											width: 768,
											height: 768
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "deal-body",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
												className: "deal-title",
												children: ["ชุดคอมโบ ฿", COMBO.price]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "deal-note",
												children: "น้ำสมุนไพร + ดอก เลือกสูตรได้ตามใจ ทักแชทบอกหลังสั่ง ส่งฟรีทันที"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "deal-foot",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "price deal-price",
													children: ["฿", COMBO.price]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													className: "btn btn-gold deal-btn",
													onClick: () => {
														shop.add(COMBO.id);
														flash("combo");
													},
													id: "deal-combo-add",
													children: [added === "combo" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { size: 18 }) : null, added === "combo" ? "ใส่แล้ว!" : "ใส่ตะกร้า"]
												})]
											})
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
								className: "deal",
								id: "deal-superboof",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: "/brand/ui/tag-best-seller.webp",
										alt: "Best Seller",
										className: "deal-patch",
										width: 220,
										height: 60
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "deal-media",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: SUPERBOOF.image,
											alt: SUPERBOOF.name,
											loading: "lazy",
											width: 768,
											height: 768
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "deal-body",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
												className: "deal-title",
												children: "ซุปเปอร์บูฟ 3 กรัม ร้อยเดียว"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "deal-note",
												children: [
													SUPERBOOF.note,
													" · ราคาเดียว ฿",
													SUPERBOOF.price
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "deal-foot",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "price deal-price",
													children: ["฿", SUPERBOOF.price]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													className: "btn btn-primary deal-btn",
													onClick: () => addMany(SUPERBOOF.id, 1, "superboof"),
													id: "deal-superboof-add",
													children: [added === "superboof" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { size: 18 }) : null, added === "superboof" ? "ใส่แล้ว!" : "ใส่ตะกร้า"]
												})]
											})
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
								className: "deal",
								id: "deal-trio",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: "/brand/ui/tag-drop-2026.webp",
										alt: "",
										className: "deal-patch",
										width: 320,
										height: 64
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "deal-media trio",
										children: [
											0,
											1,
											2
										].map((i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: pick.image,
											alt: "",
											loading: "lazy",
											width: 768,
											height: 768
										}, i))
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "deal-body",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
												className: "deal-title",
												children: "3 ขวด ส่งฟรี"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "deal-note",
												children: [
													"ครบ ฿",
													pick.price * 3,
													" ถึงหลอดส่งฟรีพอดี เลือกสูตร:"
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "chip-row mt-2",
												role: "radiogroup",
												"aria-label": "เลือกสูตร",
												children: BOTTLES.map((b) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													role: "radio",
													"aria-checked": bottle === b.id,
													className: "chip",
													onClick: () => setBottle(b.id),
													id: `deal-trio-${b.id}`,
													children: b.name.replace(" 1L", "")
												}, b.id))
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "deal-foot",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "price deal-price",
													children: ["฿", pick.price * 3]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													className: "btn btn-primary deal-btn",
													onClick: () => addMany(pick.id, 3, "trio"),
													id: "deal-trio-add",
													children: [added === "trio" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { size: 18 }) : null, added === "trio" ? "ใส่แล้ว!" : "ใส่ 3 ขวด"]
												})]
											})
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
								className: "deal deal-ticket",
								id: "deal-stamp",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "deal-media ticket",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: "/brand/ui/ic-stamp-coin.webp",
										alt: "เหรียญแต้มสะสม",
										loading: "lazy",
										width: 192,
										height: 192
									})
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "deal-body",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
											className: "deal-title",
											children: [
												"สะสม ",
												10,
												" แถม 1"
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "deal-note",
											children: "ทุก ฿100 = 1 แต้ม เก็บในบัญชีสมาชิก ใช้ได้ทุกเครื่อง ให้พนักงานปั๊มตอนรับของ"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "deal-foot",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "price deal-price",
												children: "ฟรี"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
												to: "/card",
												className: "btn btn-ghost deal-btn",
												id: "deal-stamp-card",
												children: ["เปิดบัตร ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, { size: 16 })]
											})]
										})
									]
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "mt-6 flex justify-center",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "btn btn-gold btn-checkout",
							onClick: () => shop.setCartOpen(true),
							id: "promo-open-cart",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: "/brand/ui/ic-bag.webp",
									alt: "",
									className: "size-7 object-contain"
								}),
								"ดูตะกร้า · ฿",
								shop.total
							]
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-5 text-center text-xs text-muted",
						children: "สินค้ากัญชาจำหน่ายเฉพาะผู้มีอายุ 20 ปีขึ้นไป · ห้ามสูบในที่สาธารณะ"
					})
				]
			})]
		})]
	});
}
//#endregion
export { PromoPage as component };
