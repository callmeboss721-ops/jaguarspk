import { o as __toESM } from "../_runtime.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { b as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as require_jsx_runtime } from "../_libs/radix-ui__react-context+react.mjs";
import { c as staffLookup, i as parseMemberCode, o as staffApply, r as getStaffMode, s as staffLogin, t as KINDS } from "./loyalty-api-_dAoGrgH.mjs";
import { C as Gift, D as CameraOff, E as Camera, c as Stamp, k as ArrowLeft, l as ShieldCheck, m as Minus, r as UserRound, u as Search, v as LogOut, w as Delete, x as LoaderCircle } from "../_libs/lucide-react.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/staff-BXs9zILb.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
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
				children: "ปั๊มแต้มให้ลูกค้า"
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
	const [staffName, setStaffName] = (0, import_react.useState)("");
	const [code, setCode] = (0, import_react.useState)("");
	const [member, setMember] = (0, import_react.useState)(null);
	const [busy, setBusy] = (0, import_react.useState)(null);
	const [scanning, setScanning] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		setStaffName(sessionStorage.getItem(NAME_KEY) ?? "");
	}, []);
	const fail = (e) => {
		const m = msgOf(e);
		if (isExpired(m)) onExpired();
		else setToast({
			msg: m,
			error: true
		});
	};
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
		className: "mt-6 grid gap-4",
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
