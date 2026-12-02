import { o as __toESM } from "../_runtime.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { n as getMyCard } from "./loyalty-api-_dAoGrgH.mjs";
import { r as useCurrentUserState } from "./router-DUtaqk8n.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/use-my-card-B_1CexAh.js
var import_react = /* @__PURE__ */ __toESM(require_react());
/**
* The signed-in customer's server-side stamp card.
* `pollMs` keeps it live (e.g. while the QR is on screen and staff is stamping).
*/
function useMyCard(pollMs) {
	const { user, isPending } = useCurrentUserState();
	const [card, setCard] = (0, import_react.useState)(null);
	const [error, setError] = (0, import_react.useState)(null);
	const [fetching, setFetching] = (0, import_react.useState)(false);
	const userId = user?.id ?? null;
	const alive = (0, import_react.useRef)(true);
	const [mounted, setMounted] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => setMounted(true), []);
	const refresh = (0, import_react.useCallback)(async () => {
		if (!userId) return;
		try {
			const next = await getMyCard();
			if (alive.current) {
				setCard(next);
				setError(null);
			}
		} catch (e) {
			if (alive.current) setError(e instanceof Error ? e.message : "โหลดบัตรไม่สำเร็จ");
		}
	}, [userId]);
	(0, import_react.useEffect)(() => {
		alive.current = true;
		if (!userId) {
			setCard(null);
			return;
		}
		setFetching(true);
		refresh().finally(() => alive.current && setFetching(false));
		const onFocus = () => void refresh();
		window.addEventListener("focus", onFocus);
		return () => {
			alive.current = false;
			window.removeEventListener("focus", onFocus);
		};
	}, [userId, refresh]);
	(0, import_react.useEffect)(() => {
		if (!pollMs || !userId) return;
		const id = window.setInterval(() => void refresh(), pollMs);
		return () => window.clearInterval(id);
	}, [
		pollMs,
		userId,
		refresh
	]);
	return {
		loading: !mounted || isPending || !!userId && !card && fetching,
		signedOut: mounted && !isPending && !userId,
		card,
		error,
		refresh
	};
}
//#endregion
export { useMyCard as t };
