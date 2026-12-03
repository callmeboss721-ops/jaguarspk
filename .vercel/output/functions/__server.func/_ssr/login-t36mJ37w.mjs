import { o as __toESM } from "../_runtime.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { b as Link, x as useNavigate } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as require_jsx_runtime } from "../_libs/radix-ui__react-context+react.mjs";
import { r as signIn, t as authClient } from "./client-DWZQ9vLV.mjs";
import { t as GROK_PROVIDERS } from "./server-BBJGO8tO.mjs";
import { I as Lock, L as LoaderCircle, N as Mail, a as User, it as ArrowLeft } from "../_libs/lucide-react.mjs";
import { i as useCurrentUserState, n as Route$3 } from "./router-CKsvQkid.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/login-t36mJ37w.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
/** Same key the auth client reads; the preview iframe can't keep cookies, so keep the bearer. */
var BEARER_KEY = "grok-auth.bearer-token";
var ERRORS = {
	INVALID_EMAIL_OR_PASSWORD: "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
	USER_ALREADY_EXISTS: "อีเมลนี้สมัครแล้ว — เข้าสู่ระบบแทน",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "อีเมลนี้สมัครแล้ว — เข้าสู่ระบบแทน",
	PASSWORD_TOO_SHORT: "รหัสผ่านอย่างน้อย 8 ตัวอักษร",
	INVALID_EMAIL: "รูปแบบอีเมลไม่ถูกต้อง"
};
function Login() {
	const { next } = Route$3.useSearch();
	const dest = next ?? "/card";
	const navigate = useNavigate();
	const { user, isPending } = useCurrentUserState();
	const [mode, setMode] = (0, import_react.useState)("signin");
	const [name, setName] = (0, import_react.useState)("");
	const [email, setEmail] = (0, import_react.useState)("");
	const [password, setPassword] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(null);
	const [error, setError] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		if (!isPending && user) navigate({ to: dest });
	}, [
		isPending,
		user,
		dest,
		navigate
	]);
	const keepBearer = { onSuccess: (ctx) => {
		const token = ctx.response.headers.get("set-auth-token");
		if (token) try {
			sessionStorage.setItem(BEARER_KEY, token);
		} catch {}
	} };
	const submit = async (e) => {
		e.preventDefault();
		setError(null);
		setBusy("email");
		const res = mode === "signup" ? await authClient.signUp.email({
			name: name.trim() || email.split("@")[0],
			email: email.trim(),
			password
		}, keepBearer) : await authClient.signIn.email({
			email: email.trim(),
			password
		}, keepBearer);
		if (res.error) {
			setError(ERRORS[res.error.code ?? ""] ?? res.error.message ?? "เข้าสู่ระบบไม่สำเร็จ");
			setBusy(null);
			return;
		}
		await authClient.getSession().catch(() => null);
		setBusy(null);
		navigate({ to: dest });
	};
	const social = async (providerId) => {
		setError(null);
		setBusy(providerId);
		try {
			await signIn(providerId, {
				callbackURL: dest,
				errorCallbackURL: "/login"
			});
		} catch (e) {
			setError(e instanceof Error ? e.message : "เข้าสู่ระบบไม่สำเร็จ");
		} finally {
			setBusy(null);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "wrap max-w-md py-8",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
			to: "/",
			className: "inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-ink",
			id: "login-back",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { size: 16 }), " กลับหน้าแรก"]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "gate-card relative mx-auto mt-14 w-full",
			style: { animation: "none" },
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: "/brand/street/mascot-shout.webp",
					alt: "",
					className: "mx-auto -mt-20 h-32 w-auto object-contain drop-shadow-[0_10px_14px_rgb(0_0_0/0.7)]"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "kicker mt-3",
					children: "Jaguar Club"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "mt-1 font-display text-2xl font-extrabold italic",
					children: mode === "signin" ? "เข้าสู่ระบบสมาชิก" : "สมัครสมาชิกฟรี"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "lede mt-1 text-sm",
					children: "สะสมแต้มบนบัตร ใช้ได้ทุกเครื่อง ครบ 10 แถม 1"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "mt-6 grid gap-2.5",
						children: GROK_PROVIDERS.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "btn btn-ghost w-full",
							disabled: busy !== null,
							onClick: () => void social(p.providerId),
							id: `login-${p.idp}`,
							children: [
								busy === p.providerId ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
									size: 18,
									className: "animate-spin"
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProviderMark, { idp: p.idp }),
								"ดำเนินการต่อด้วย ",
								p.label
							]
						}, p.providerId))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "my-5 flex items-center gap-3 text-xs text-muted",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "h-px flex-1 bg-line" }),
							" หรือใช้อีเมล ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "h-px flex-1 bg-line" })
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						className: "grid gap-2.5 text-left",
						onSubmit: (e) => void submit(e),
						children: [
							mode === "signup" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
								icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { size: 16 }),
								label: "ชื่อเล่น",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									id: "login-name",
									value: name,
									onChange: (e) => setName(e.target.value),
									autoComplete: "nickname",
									maxLength: 40,
									placeholder: "เช่น ต้น"
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
								icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { size: 16 }),
								label: "อีเมล",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									id: "login-email",
									type: "email",
									required: true,
									value: email,
									onChange: (e) => setEmail(e.target.value),
									autoComplete: "email",
									placeholder: "you@email.com"
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
								icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { size: 16 }),
								label: "รหัสผ่าน",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									id: "login-password",
									type: "password",
									required: true,
									minLength: 8,
									value: password,
									onChange: (e) => setPassword(e.target.value),
									autoComplete: mode === "signup" ? "new-password" : "current-password",
									placeholder: "อย่างน้อย 8 ตัวอักษร"
								})
							}),
							error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "rounded-xl bg-bg/60 p-2.5 text-sm text-gold ring-1 ring-line",
								role: "alert",
								id: "login-error",
								children: error
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								className: "btn btn-primary mt-2 w-full",
								disabled: busy !== null,
								id: "login-submit",
								children: [busy === "email" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
									size: 18,
									className: "animate-spin"
								}), mode === "signin" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "mt-4 min-h-11 text-sm text-em-hi hover:underline",
						onClick: () => {
							setMode(mode === "signin" ? "signup" : "signin");
							setError(null);
						},
						id: "login-toggle",
						children: mode === "signin" ? "ยังไม่มีบัญชี? สมัครสมาชิกฟรี" : "มีบัญชีแล้ว? เข้าสู่ระบบ"
					})
				] })
			]
		})]
	});
}
function Field({ icon, label, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
		className: "field",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "sr-only",
				children: label
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-muted",
				children: icon
			}),
			children
		]
	});
}
function ProviderMark({ idp }) {
	if (idp === "google") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "grid size-6 place-items-center rounded-full bg-ink font-display text-sm font-extrabold text-bg",
		children: "G"
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "grid size-6 place-items-center rounded-full bg-ink font-display text-sm font-extrabold text-bg",
		children: "X"
	});
}
//#endregion
export { Login as component };
