import { o as __toESM } from "../_runtime.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as require_jsx_runtime } from "../_libs/radix-ui__react-context+react.mjs";
import { A as Minus, D as Package, F as LogIn, M as MapPin, S as Plus, U as Clock3, j as MessageCircle, m as ShieldCheck, rt as ArrowRight } from "../_libs/lucide-react.mjs";
import { c as LINE_ID, l as LINE_URL, o as useShop, s as COMBO, u as MAPS_URL } from "./router-Brz-6nc1.mjs";
import { t as useMyCard } from "./use-my-card-D1nZHwMF.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-DgEfeZp1.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var TAPE = [
	"OPEN 24H",
	"ส่งฟรีครบ ฿150",
	"10 แถม 1",
	"MIDNIGHT DELIVERY",
	"บุญศิริ ซอย 6",
	"20+ ONLY"
];
var FILTERS = [
	{
		id: "all",
		label: "ทั้งหมด"
	},
	{
		id: "bottle",
		label: "น้ำสมุนไพร"
	},
	{
		id: "flower",
		label: "กัญชา"
	}
];
function useBangkokClock() {
	const [now, setNow] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		const fmt = new Intl.DateTimeFormat("th-TH", {
			hour: "2-digit",
			minute: "2-digit",
			hour12: false,
			timeZone: "Asia/Bangkok"
		});
		const tick = () => setNow(fmt.format(/* @__PURE__ */ new Date()));
		tick();
		const id = window.setInterval(tick, 15e3);
		return () => window.clearInterval(id);
	}, []);
	return now;
}
function Home() {
	const shop = useShop();
	const clock = useBangkokClock();
	const [filter, setFilter] = (0, import_react.useState)("all");
	const visible = shop.menu.filter((item) => filter === "all" || item.cat === filter);
	const counts = {
		all: shop.menu.length,
		bottle: shop.menu.filter((m) => m.cat === "bottle").length,
		flower: shop.menu.filter((m) => m.cat === "flower").length
	};
	const comboQty = shop.qty(COMBO.id);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
			className: "hero-street",
			"aria-labelledby": "hero-title",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "wrap hero-grid",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "hero-art",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/brand/logo-hd-2026/logo-hero.webp",
							alt: "JAGUAR SPK · Samut Prakan · บุญศิริ ซอย 6",
							className: "hero-logo",
							width: 900,
							height: 398,
							fetchPriority: "high"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/brand/street/mascot-shout.webp",
							alt: "มาสคอตเสือจากัวร์ใส่ฮู้ดดี้ตะโกนเรียก",
							className: "hero-mascot",
							width: 481,
							height: 542
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "bubble",
							children: "ดึกแค่ไหนก็ส่ง!"
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "eyebrow rise",
						children: "Midnight Delivery · Samut Prakan"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h1", {
						id: "hero-title",
						className: "street-title rise rise-1 mt-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "tilt",
								children: "ส่งดึก"
							}),
							" ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "hl",
								children: "ส่งไว"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("br", {}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "gold",
								children: "ถึงหน้าบ้าน"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "lede rise rise-2 mt-4 max-w-md text-ink/85",
						children: "น้ำกระท่อมแช่เย็น 1 ลิตร และดอกกัญชาคัดเกรด ส่งตรงจากซอยบุญศิริ 6 ทุกคืน ไม่มีวันหยุด"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rise rise-3 mt-6 flex flex-col gap-3.5 sm:flex-row",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
							to: "/",
							hash: "menu",
							className: "btn btn-primary",
							id: "hero-cta-menu",
							children: ["เลือกเมนูคืนนี้ ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, { size: 18 })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "btn btn-gold",
							onClick: () => {
								shop.add(COMBO.id);
								shop.setCartOpen(true);
							},
							id: "hero-cta-combo",
							children: [
								"คอมโบ ฿",
								COMBO.price,
								" ส่งฟรี"
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "eta rise rise-3 mt-7 max-w-sm",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-muted",
								children: "ตอนนี้ที่สมุทรปราการ"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "eta-clock mt-1",
								suppressHydrationWarning: true,
								children: clock ?? "--:--"
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "eta-sep",
								"aria-hidden": true
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "flex items-center gap-2 text-sm font-medium text-em-hi",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "live-dot",
										"aria-hidden": true
									}), " เปิดรับออเดอร์"]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-0.5 text-xs text-muted",
									children: "ไรเดอร์ถึงหน้าบ้านประมาณ 30 นาที"
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
						to: "/track",
						className: "rise rise-3 mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-gold hover:underline",
						id: "hero-track-link",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Package, { size: 15 }),
							" สั่งแล้ว? ติดตามสถานะออเดอร์ ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, { size: 14 })
						]
					})
				] })]
			})
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "tape",
			"aria-hidden": true,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "tape-track",
				children: [0, 1].map((k) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex",
					children: TAPE.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t }, t))
				}, k))
			})
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "wrap",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "trust mt-8",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "trust-num",
							children: "24 ชม."
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "trust-label",
							children: "เปิดทุกวัน"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "trust-num",
							children: ["฿", 150]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "trust-label",
							children: "ส่งฟรีบางเมือง–ปากน้ำ"
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "trust-num",
							children: "10+1"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "trust-label",
							children: "สะสมครบ แถมฟรี"
						})] })
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
					to: "/promo",
					className: "promo-strip mt-6",
					id: "home-promo",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: "/brand/ui/tag-combo-150.webp",
								alt: "",
								className: "h-5 w-auto",
								width: 280,
								height: 60
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "mt-2 font-display text-xl font-extrabold italic leading-tight",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-em-hi",
										children: "โปรเด็ด"
									}),
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[#f0cf6d]",
										children: "คืนนี้"
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "mt-0.5 text-xs text-ink/80",
								children: [
									"คอมโบ ฿",
									COMBO.price,
									" · 3 ขวดส่งฟรี · ซุปเปอร์บูฟ ฿100"
								]
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, {
						size: 22,
						className: "ml-auto shrink-0 text-gold"
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					id: "menu",
					className: "section wall wall-menu",
					"aria-labelledby": "menu-title",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "eyebrow",
							children: "Tonight's menu"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-2 flex items-end justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								id: "menu-title",
								className: "h-section",
								children: "เมนูคืนนี้"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "pb-1 text-xs text-muted",
								children: [visible.length, " รายการ"]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "seg-wrap mt-3",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "seg",
								role: "tablist",
								"aria-label": "กรองเมนู",
								children: FILTERS.map((f) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									role: "tab",
									"aria-selected": filter === f.id,
									onClick: () => setFilter(f.id),
									id: `filter-${f.id}`,
									children: [
										f.label,
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "seg-count",
											children: counts[f.id]
										})
									]
								}, f.id))
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "p-grid mt-1",
							children: visible.map((item, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProductCard, {
								item,
								index: i
							}, `${filter}-${item.id}`))
						}),
						filter !== "bottle" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-4 text-xs text-muted",
							children: "สินค้ากัญชาจำหน่ายเฉพาะผู้มีอายุ 20 ปีขึ้นไป · ห้ามสูบในที่สาธารณะ"
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
					className: "section",
					"aria-labelledby": "combo-title",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "panel combo",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "combo-media",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: "/brand/menu-v2/kratom-red.webp",
									alt: "น้ำกระท่อมสูตรแดง 1 ลิตร",
									loading: "lazy"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: "/brand/menu-v2/cannabis-superboof.webp",
									alt: "ดอกซุปเปอร์บูฟ 3 กรัม",
									loading: "lazy"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "combo-plus",
									"aria-hidden": true,
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { size: 20 })
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "relative p-5 md:p-8 md:pl-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "eyebrow",
									children: "The midnight combo"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
									id: "combo-title",
									className: "h-section mt-2",
									children: ["ชุดคอมโบ ฿", COMBO.price]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "lede mt-2",
									children: "ครบยอดส่งฟรีในกดเดียว — เลือกน้ำสมุนไพรและดอกได้ตามใจ ทักแชทบอกสูตรที่ชอบหลังสั่ง"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "mt-5 flex items-center gap-3",
									children: [comboQty > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(QtyStepper, {
										id: COMBO.id,
										qty: comboQty,
										label: COMBO.name
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										className: "btn btn-gold",
										onClick: () => shop.add(COMBO.id),
										id: "combo-add",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { size: 18 }), " ใส่ตะกร้า"]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-sm text-muted",
										children: "ส่งฟรีทันที"
									})]
								})
							]
						})]
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
					className: "section",
					"aria-labelledby": "how-title",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "panel rider",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "rider-art",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: "/brand/street/mascot-rider.webp",
								alt: "มาสคอตเสือจากัวร์ขี่มอเตอร์ไซค์ส่งของตอนกลางคืน",
								loading: "lazy",
								width: 800,
								height: 800
							})
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-5 md:p-8",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "eyebrow",
									children: "How it works"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									id: "how-title",
									className: "h-section mt-2",
									children: "สั่งง่าย 3 สเต็ป"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ol", {
									className: "mt-5 grid gap-3",
									children: [
										{
											n: "01",
											icon: "/brand/v4/png/128/kratom-bottle.png",
											t: "เลือกเมนู",
											d: "ใส่ตะกร้า ครบ ฿150 ส่งฟรี"
										},
										{
											n: "02",
											icon: "/brand/v4/png/128/line-chat.png",
											t: "ยืนยันทาง LINE",
											d: `รายการส่งเข้า ${LINE_ID} อัตโนมัติ`
										},
										{
											n: "03",
											icon: "/brand/v4/png/128/delivery-24h.png",
											t: "รับหน้าบ้าน",
											d: "แสดงบัตรประชาชน รับของ จ่ายได้เลย"
										}
									].map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
										className: "step",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: s.icon,
											alt: "",
											loading: "lazy"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "step-n",
												children: ["STEP ", s.n]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "mt-1 font-display text-lg font-semibold",
												children: s.t
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-sm text-muted",
												children: s.d
											})
										] })]
									}, s.n))
								})
							]
						})]
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClubSection, {}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("footer", {
					className: "section pb-6",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: "/brand/logo-hd-2026/logo-nav.webp",
								alt: "JAGUAR SPK",
								className: "h-16 w-auto",
								width: 512,
								height: 226,
								loading: "lazy"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-muted",
								children: "Midnight Delivery · Since 2026"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-5 grid gap-2 text-sm sm:grid-cols-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
									href: MAPS_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									className: "btn btn-ghost justify-start",
									id: "footer-map",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MapPin, {
										size: 16,
										className: "text-gold"
									}), " 97/56 ซอยบุญศิริ 6"]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
									href: LINE_URL,
									target: "_blank",
									rel: "noopener noreferrer",
									className: "btn btn-ghost justify-start",
									id: "footer-line",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, {
											size: 16,
											className: "text-em-hi"
										}),
										" LINE ",
										LINE_ID
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "btn btn-ghost justify-start",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock3, {
										size: 16,
										className: "text-gold"
									}), " เปิด 24 ชม. ทุกวัน"]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "footer-legal mt-4",
							children: "จำหน่ายเฉพาะผู้มีอายุ 20 ปีบริบูรณ์ขึ้นไป ไม่จำหน่ายแก่สตรีมีครรภ์และสตรีให้นมบุตร ห้ามสูบหรือบริโภคในที่สาธารณะ ผลิตภัณฑ์จำหน่ายตามกฎหมายที่เกี่ยวข้องของประเทศไทย ดื่มและใช้อย่างมีสติ"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "© 2026 JAGUAR SPK · สมุทรปราการ" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
								to: "/staff",
								className: "inline-flex min-h-11 items-center gap-1 underline-offset-4 hover:underline",
								id: "footer-staff",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { size: 14 }), " สำหรับพนักงาน"]
							})]
						})
					]
				})
			]
		})
	] });
}
function ClubSection() {
	const my = useMyCard();
	const points = my.card?.balances ?? {
		kratom: 0,
		cannabis: 0
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "section wall wall-club",
		"aria-labelledby": "club-title",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "eyebrow",
				children: "Jaguar Club"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-2 flex items-end justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					id: "club-title",
					className: "h-section",
					children: "บัตรสะสมแต้ม"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "pb-1 text-xs text-muted",
					id: "club-member",
					children: my.card ? `สมาชิก ${my.card.memberCode}` : my.signedOut ? "ยังไม่เป็นสมาชิก" : "····"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "lede mt-2",
				children: [
					"ทุก ฿100 = 1 แต้ม · ครบ ",
					10,
					" แต้มรับฟรี 1 ชิ้น · แต้มเก็บในบัญชี ใช้ได้ทุกเครื่อง พนักงานเป็นคนปั๊มให้ตอนรับของ"
				]
			}),
			my.signedOut && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
				to: "/login",
				search: { next: "/card" },
				className: "btn btn-primary mt-4 w-full sm:w-auto",
				id: "club-login",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogIn, { size: 18 }), " เข้าสู่ระบบเพื่อสะสมแต้ม"]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-5 grid gap-3 sm:grid-cols-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PassCard, {
					to: "/card",
					skin: "pass-kratom",
					label: "Kratom Pass",
					title: "บัตรน้ำกระท่อม",
					points: points.kratom,
					icon: "/brand/v4/png/512/kratom-leaf.png"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PassCard, {
					to: "/cannabis-card",
					skin: "pass-flower",
					label: "Cannabis Pass",
					title: "บัตรกัญชา",
					points: points.cannabis,
					icon: "/brand/v4/png/512/cannabis-pass.png"
				})]
			})
		]
	});
}
function QtyStepper({ id, qty, label }) {
	const shop = useShop();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "stepper",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				"aria-label": `ลด ${label}`,
				onClick: () => shop.remove(id),
				id: `qty-minus-${id}`,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { size: 15 })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				"aria-live": "polite",
				children: qty
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				"aria-label": `เพิ่ม ${label}`,
				onClick: () => shop.add(id),
				id: `qty-plus-${id}`,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { size: 15 })
			})
		]
	});
}
function ProductCard({ item, index }) {
	const shop = useShop();
	const [burstKey, setBurstKey] = (0, import_react.useState)(0);
	const qty = shop.qty(item.id);
	const hot = item.id === "red" || item.id === "superboof";
	const patch = item.id === "red" ? "best-seller" : item.id === "superboof" ? "drop-2026" : null;
	const handleAdd = () => {
		if (!item.inStock) return;
		setBurstKey((k) => k + 1);
		shop.add(item.id);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: `p-card ${!item.inStock ? "opacity-65" : ""}`,
		style: { animationDelay: `${index * 60}ms` },
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "p-media",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: `p-tag ${hot ? "is-hot" : ""}`,
					children: item.inStock ? item.tag : "หมดชั่วคราว"
				}),
				patch && item.inStock && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: `/brand/ui/tag-${patch}.webp`,
					alt: patch === "best-seller" ? "Best Seller" : "Drop 2026",
					className: "p-patch",
					width: patch === "best-seller" ? 220 : 320,
					height: patch === "best-seller" ? 60 : 64
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: item.image,
					alt: item.name,
					className: "p-img",
					loading: "lazy",
					width: 768,
					height: 768
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "p-body",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "p-kind",
					children: item.cat === "bottle" ? "Herbal · 1L" : "Flower"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
					className: "p-name",
					children: item.name
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "p-note",
					children: item.note
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-foot relative",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "price text-xl text-gold",
						children: ["฿", item.price]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "relative",
						children: [burstKey > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "spray-burst",
							"aria-hidden": true,
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: "sp sp-1" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: "sp sp-2" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: "sp sp-3" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: "sp sp-4" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: "sp sp-5" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: "sp sp-6" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "sp-plus",
									children: "+1"
								})
							]
						}, burstKey), !item.inStock ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "inline-flex min-h-11 items-center rounded-full bg-bg/70 px-3 text-xs font-semibold text-muted ring-1 ring-line",
							children: "หมด"
						}) : qty > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(QtyStepper, {
							id: item.id,
							qty,
							label: item.name
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "add-btn",
							"aria-label": `เพิ่ม ${item.name} ลงตะกร้า`,
							onClick: handleAdd,
							id: `add-${item.id}`,
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "sr-only",
								children: "เพิ่ม"
							})
						})]
					})]
				})
			]
		})]
	});
}
function PassCard({ to, skin, label, title, points, icon }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
		to,
		className: `pass ${skin}`,
		id: `pass-${to.slice(1)}`,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
				src: icon,
				alt: "",
				className: "pass-icon",
				loading: "lazy"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "kicker",
					children: label
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-1 font-display text-2xl font-semibold",
					children: title
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "pips",
					"aria-label": `${points} จาก 10 แต้ม`,
					children: Array.from({ length: 10 }, (_, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: i < points ? "on" : "" }, i))
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "mt-2 flex items-center gap-1 text-sm text-ink/80",
					children: [
						points,
						"/",
						10,
						" แต้ม · เปิดบัตร ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, { size: 14 })
					]
				})]
			})
		]
	});
}
//#endregion
export { Home as component };
