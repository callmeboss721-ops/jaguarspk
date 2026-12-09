import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouterState } from "@tanstack/react-router";
import { COMBO, COMBO_DUO, COMBO_TRIO, FREE_SHIP, MENU, type MenuItem, type Priced } from "@/lib/catalog";
import { getStorefrontBootstrap, type HotSeller, type MenuOverride } from "@/lib/ops-api";
import type { PublicStock } from "@/lib/stock-api";
import { playSfx } from "@/lib/sfx";

/**
 * Cart state (device-local). Stamp cards live on the server — see
 * `@/lib/loyalty-api` — so customers can't edit their own points.
 */
const KEY = "jaguar-spk-shop-v1";

export type CartLine = { id: string; qty: number };
export type LiveMenuItem = MenuItem & {
  inStock: boolean;
  isCustom?: boolean;
  /** Remaining units when stock is tracked, otherwise undefined. */
  stockQty?: number;
  stockLow?: number;
  /** 1-based rank among top-selling items (1 = #1 Best Seller). */
  hotRank?: number;
  soldCount?: number;
};

type ShopState = { cart: CartLine[] };

const EMPTY: ShopState = { cart: [] };

const SMOKE_3D_IMAGES: Record<string, string> = {
  "vess-red": "/icons/3d/smk-vess-red.webp",
  "vess-green": "/icons/3d/smk-vess-green.webp",
  kruengthip: "/icons/3d/smk-krongthip.webp",
  "texas-blue": "/icons/3d/smk-texas-blue.webp",
};

const RETIRED_SKU_IDS = new Set(["ice-cup", "roll-kit"]);

function mergeMenu(overrides: MenuOverride[], stock: PublicStock, hot: HotSeller[]): LiveMenuItem[] {
  const byId = new Map(overrides.filter((o) => !RETIRED_SKU_IDS.has(o.id)).map((o) => [o.id, o]));
  const hotById = new Map(hot.map((h) => [h.id, h]));
  const base: LiveMenuItem[] = MENU.map((item) => {
    const ov = byId.get(item.id);
    if (!ov) return { ...item, inStock: true };
    byId.delete(item.id);
    const nextImg =
      SMOKE_3D_IMAGES[item.id] && (!ov.image || ov.image.startsWith("/brand/menu/smoke-"))
        ? SMOKE_3D_IMAGES[item.id]
        : ov.image;
    return { ...ov, image: nextImg, isCustom: false };
  });
  for (const extra of byId.values()) {
    base.push({ ...extra, isCustom: true });
  }
  return base.map((m) => {
    const st = stock[m.id];
    const h = hotById.get(m.id);
    return {
      ...m,
      ...(st ? { stockQty: st.qty, stockLow: st.low, inStock: m.inStock && st.qty > 0 } : {}),
      ...(h ? { hotRank: h.rank, soldCount: h.sold } : {}),
    };
  });
}

function sanitize(raw: unknown): ShopState {
  const data = raw && typeof raw === "object" ? (raw as Partial<ShopState>) : {};
  const cart = Array.isArray(data.cart)
    ? data.cart.flatMap((line) => {
        if (!line || typeof line !== "object") return [];
        const id = "id" in line && typeof line.id === "string" ? line.id.trim() : "";
        const qty = "qty" in line && typeof line.qty === "number" ? Math.floor(line.qty) : 0;
        if (!id || qty < 1) return [];
        return [{ id, qty: Math.min(99, qty) }];
      })
    : [];
  return { cart };
}

export type ShopMenuApi = {
  ready: boolean;
  menu: LiveMenuItem[];
  findLiveProduct: (id: string) => (Priced & { image?: string }) | undefined;
  refreshMenu: () => void;
};

export type ShopCartApi = {
  cart: CartLine[];
  total: number;
  count: number;
  qty: (id: string) => number;
  setCartOpen: (open: boolean) => void;
  add: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
};

export type ShopUiApi = {
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  pulseTick: number;
};

export type ShopApi = ShopMenuApi & ShopCartApi & ShopUiApi;

const ShopMenuContext = createContext<ShopMenuApi | null>(null);
const ShopCartContext = createContext<ShopCartApi | null>(null);
const ShopUiContext = createContext<ShopUiApi | null>(null);

export function ShopProvider({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [state, setState] = useState<ShopState>(EMPTY);
  const [ready, setReady] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [pulseTick, setPulseTick] = useState(0);
  const [overrides, setOverrides] = useState<MenuOverride[]>([]);

  const [stock, setStock] = useState<PublicStock>({});
  const [hot, setHot] = useState<HotSeller[]>([
    { id: "red", sold: 0, rank: 1 },
    { id: "superboof", sold: 0, rank: 2 },
    { id: "kai", sold: 0, rank: 3 },
  ]);

  const menuFetchedRef = useRef(false);

  const refreshMenu = useCallback(() => {
    menuFetchedRef.current = true;
    getStorefrontBootstrap()
      .then((res) => {
        setOverrides(res.overrides);
        setStock(res.stock);
        setHot(res.hot);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      setState(raw ? sanitize(JSON.parse(raw) as unknown) : EMPTY);
    } catch {
      setState(EMPTY);
    }
    setReady(true);
  }, []);

  // Automatically fetch live menu/stock/hot-sellers once when visiting menu/promo/staff routes
  // or whenever the cart has items / is opened (keeps /staff POS, Executive & StaffMenuPanel in sync).
  useEffect(() => {
    if (!ready || menuFetchedRef.current) return;
    const needsMenu =
      pathname === "/" ||
      pathname === "/promo" ||
      pathname === "/staff" ||
      pathname.startsWith("/staff/") ||
      state.cart.length > 0 ||
      cartOpen;
    if (needsMenu) {
      refreshMenu();
    }
  }, [ready, pathname, state.cart.length, cartOpen, refreshMenu]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* ignore private browsing / storage quota errors */
    }
  }, [ready, state]);

  const menu = useMemo(() => mergeMenu(overrides, stock, hot), [overrides, stock, hot]);

  const findLiveProduct = useCallback(
    (id: string): (Priced & { image?: string }) | undefined => {
      if (id === COMBO.id) return { ...COMBO, image: "/brand/menu-v2/kratom-red.webp" };
      if (id === COMBO_TRIO.id) return { ...COMBO_TRIO, image: "/brand/menu-v2/kratom-red.webp" };
      if (id === COMBO_DUO.id) return { ...COMBO_DUO, image: "/brand/pos/pos-cat-combo.webp" };
      return menu.find((item) => item.id === id);
    },
    [menu],
  );

  const findLiveProductRef = useRef(findLiveProduct);
  findLiveProductRef.current = findLiveProduct;

  const qty = useCallback(
    (id: string) => state.cart.find((line) => line.id === id)?.qty ?? 0,
    [state.cart],
  );

  const add = useCallback((id: string) => {
    if (!findLiveProductRef.current(id)) return;
    playSfx("icePop");
    setPulseTick((t) => t + 1);
    setState((prev) => {
      const hit = prev.cart.find((line) => line.id === id);
      const cart = hit
        ? prev.cart.map((line) => (line.id === id ? { ...line, qty: Math.min(99, line.qty + 1) } : line))
        : [...prev.cart, { id, qty: 1 }];
      return { ...prev, cart };
    });
  }, []);

  const remove = useCallback((id: string) => {
    playSfx("remove");
    setState((prev) => ({
      ...prev,
      cart: prev.cart.flatMap((line) => {
        if (line.id !== id) return [line];
        return line.qty > 1 ? [{ ...line, qty: line.qty - 1 }] : [];
      }),
    }));
  }, []);

  const clear = useCallback(() => {
    setState((prev) => ({ ...prev, cart: [] }));
  }, []);

  const total = useMemo(
    () =>
      state.cart.reduce((sum, line) => {
        const product = findLiveProduct(line.id);
        return sum + (product ? product.price * line.qty : 0);
      }, 0),
    [state.cart, findLiveProduct],
  );

  const count = useMemo(
    () => state.cart.reduce((sum, line) => sum + line.qty, 0),
    [state.cart],
  );

  const menuApi = useMemo<ShopMenuApi>(
    () => ({ ready, menu, findLiveProduct, refreshMenu }),
    [ready, menu, findLiveProduct, refreshMenu],
  );

  const cartApi = useMemo<ShopCartApi>(
    () => ({ cart: state.cart, total, count, qty, setCartOpen, add, remove, clear }),
    [state.cart, total, count, qty, add, remove, clear],
  );

  const uiApi = useMemo<ShopUiApi>(
    () => ({ cartOpen, setCartOpen, pulseTick }),
    [cartOpen, pulseTick],
  );

  return (
    <ShopMenuContext.Provider value={menuApi}>
      <ShopCartContext.Provider value={cartApi}>
        <ShopUiContext.Provider value={uiApi}>{children}</ShopUiContext.Provider>
      </ShopCartContext.Provider>
    </ShopMenuContext.Provider>
  );
}

export function useShopMenu(): ShopMenuApi {
  const ctx = useContext(ShopMenuContext);
  if (!ctx) throw new Error("useShopMenu must be used inside ShopProvider");
  return ctx;
}

export function useShopCart(): ShopCartApi {
  const ctx = useContext(ShopCartContext);
  if (!ctx) throw new Error("useShopCart must be used inside ShopProvider");
  return ctx;
}

export function useShopUi(): ShopUiApi {
  const ctx = useContext(ShopUiContext);
  if (!ctx) throw new Error("useShopUi must be used inside ShopProvider");
  return ctx;
}

export function useShop(): ShopApi {
  const menuCtx = useShopMenu();
  const cartCtx = useShopCart();
  const uiCtx = useShopUi();
  return useMemo<ShopApi>(
    () => ({ ...menuCtx, ...cartCtx, ...uiCtx }),
    [menuCtx, cartCtx, uiCtx],
  );
}

export function shipCopy(total: number) {
  if (total >= FREE_SHIP) return "ครบหลอดแล้ว · ส่งฟรีบางเมือง–ปากน้ำ";
  if (total <= 0) return "เลือกสินค้าครบ 150฿ ส่งฟรีบางเมือง–ปากน้ำ";
  return `ขาดอีก ${FREE_SHIP - total}฿ ถึงหลอดส่งฟรี`;
}
