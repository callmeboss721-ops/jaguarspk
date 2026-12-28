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
import { pushDataLayer, toGtmItem } from "@/lib/gtm";
import { getStorefrontBootstrap, type HotSeller, type MenuOverride } from "@/lib/ops-api";
import {
  DEFAULT_STOREFRONT_VISIBILITY,
  isPublicProductAllowed,
  normalizeStorefrontVisibility,
  type StorefrontVisibilityConfig,
} from "@/lib/storefront-visibility";
import { isBackofficePath } from "@/lib/domain-mode";
import type { PublicStock } from "@/lib/stock-api";
import { playSfx } from "@/lib/sfx";
import { fireActionFx } from "@/lib/action-fx";

/**
 * Cart state (device-local). Stamp cards live on the server — see
 * `@/lib/loyalty-api` — so customers can't edit their own points.
 */
const KEY = "jaguar-spk-shop-v1";

export type CartLine = { id: string; qty: number };
export type LiveMenuItem = MenuItem & {
  inStock: boolean;
  isCustom?: boolean;
  isDeleted?: boolean;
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

const MODERN_BOTTLE_IMAGES: Record<string, string> = {
  red: "/brand/products_modern/kratom-red-1l.webp",
  silver: "/brand/products_modern/kratom-silver-1l.webp",
  kai: "/brand/products_modern/kratom-kai-1l.webp",
};

const RETIRED_SKU_IDS = new Set(["ice-cup", "roll-kit"]);

function mergeMenuWithDeleted(
  overrides: MenuOverride[],
  stock: PublicStock,
  hot: HotSeller[],
): { active: LiveMenuItem[]; deleted: LiveMenuItem[] } {
  const byId = new Map(overrides.filter((o) => !RETIRED_SKU_IDS.has(o.id)).map((o) => [o.id, o]));
  const hotById = new Map(hot.map((h) => [h.id, h]));
  const active: LiveMenuItem[] = [];
  const deleted: LiveMenuItem[] = [];

  for (const item of MENU) {
    const ov = byId.get(item.id);
    if (!ov) {
      active.push({ ...item, inStock: true, isCustom: false, isDeleted: false });
      continue;
    }
    byId.delete(item.id);
    const nextImg =
      SMOKE_3D_IMAGES[item.id] && (!ov.image || ov.image.startsWith("/brand/menu/smoke-"))
        ? SMOKE_3D_IMAGES[item.id]
        : MODERN_BOTTLE_IMAGES[item.id] && (!ov.image || ov.image.startsWith("/brand/menu/kratom-"))
          ? MODERN_BOTTLE_IMAGES[item.id]
          : ov.image;
    const merged: LiveMenuItem = {
      ...ov,
      image: nextImg,
      isCustom: false,
      isDeleted: Boolean(ov.isDeleted),
    };
    if (merged.isDeleted) {
      deleted.push({ ...merged, inStock: false });
    } else {
      active.push(merged);
    }
  }

  for (const extra of byId.values()) {
    const merged: LiveMenuItem = {
      ...extra,
      isCustom: true,
      isDeleted: Boolean(extra.isDeleted),
    };
    if (merged.isDeleted) {
      deleted.push({ ...merged, inStock: false });
    } else {
      active.push(merged);
    }
  }

  const enrich = (m: LiveMenuItem): LiveMenuItem => {
    const st = stock[m.id];
    const h = hotById.get(m.id);
    return {
      ...m,
      ...(st && !m.isDeleted ? { stockQty: st.qty, stockLow: st.low, inStock: m.inStock && st.qty > 0 } : {}),
      ...(h && !m.isDeleted ? { hotRank: h.rank, soldCount: h.sold } : {}),
    };
  };

  return {
    active: active.map(enrich),
    deleted,
  };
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
  deletedMenu: LiveMenuItem[];
  visibility: StorefrontVisibilityConfig;
  findLiveProduct: (id: string) => (Priced & { image?: string; cat?: string }) | undefined;
  refreshMenu: () => void;
  /** 0ms optimistic menu state mutators so UI responds instantaneously before server ACK. */
  optimisticUpsertMenu: (ov: MenuOverride, stockQty?: number | null) => void;
  optimisticDeleteMenu: (id: string, permanent?: boolean) => void;
  optimisticRestoreMenu: (id: string) => void;
  optimisticResetMenu: (id: string) => void;
  optimisticSetVisibility: (next: StorefrontVisibilityConfig) => void;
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
  const publicComplianceEnabled = !isBackofficePath(pathname);
  const [state, setState] = useState<ShopState>(EMPTY);
  const [ready, setReady] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [pulseTick, setPulseTick] = useState(0);
  const [overrides, setOverrides] = useState<MenuOverride[]>([]);
  const [visibility, setVisibility] = useState<StorefrontVisibilityConfig>(DEFAULT_STOREFRONT_VISIBILITY);

  const [stock, setStock] = useState<PublicStock>({});
  const [hot, setHot] = useState<HotSeller[]>([
    { id: "red", sold: 0, rank: 1 },
    { id: "superboof", sold: 0, rank: 2 },
    { id: "kai", sold: 0, rank: 3 },
  ]);

  const menuFetchedRef = useRef(false);

  const optimisticSetVisibility = useCallback((next: StorefrontVisibilityConfig) => {
    setVisibility(normalizeStorefrontVisibility(next));
  }, []);

  const refreshMenu = useCallback(() => {
    menuFetchedRef.current = true;
    getStorefrontBootstrap()
      .then((res) => {
        setOverrides(res.overrides);
        setStock(res.stock);
        setHot(res.hot);
        if (res.visibility) {
          setVisibility(normalizeStorefrontVisibility(res.visibility));
        }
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

  const { active: menu, deleted: deletedMenu } = useMemo(
    () => mergeMenuWithDeleted(overrides, stock, hot),
    [overrides, stock, hot],
  );
  const compliantMenu = useMemo(
    () => (publicComplianceEnabled ? menu.filter(isPublicProductAllowed) : menu),
    [menu, publicComplianceEnabled],
  );

  const optimisticUpsertMenu = useCallback((ov: MenuOverride, stockQty?: number | null) => {
    setOverrides((prev) => {
      const idx = prev.findIndex((p) => p.id === ov.id);
      const clean: MenuOverride = { ...ov, isDeleted: false };
      if (idx === -1) return [...prev, clean];
      const next = [...prev];
      next[idx] = clean;
      return next;
    });
    if (stockQty !== undefined && stockQty !== null && Number.isFinite(stockQty)) {
      setStock((prev) => ({
        ...prev,
        [ov.id]: { qty: Math.max(0, Math.floor(stockQty)), low: prev[ov.id]?.low ?? 5 },
      }));
    } else if (ov.inStock) {
      setStock((prev) => {
        const cur = prev[ov.id];
        if (!cur) return { ...prev, [ov.id]: { qty: 20, low: 5 } };
        if (cur.qty <= 0) return { ...prev, [ov.id]: { ...cur, qty: 20 } };
        return prev;
      });
    }
  }, []);

  const optimisticDeleteMenu = useCallback((id: string, permanent = false) => {
    const baseItem = MENU.find((m) => m.id === id);
    setOverrides((prev) => {
      if (permanent && !baseItem) {
        return prev.filter((p) => p.id !== id);
      }
      const existing = prev.find((p) => p.id === id);
      const seed = existing ?? baseItem;
      if (!seed) return prev;
      const tomb: MenuOverride = {
        id: seed.id,
        name: seed.name,
        tag: seed.tag,
        price: seed.price,
        cat: seed.cat,
        image: seed.image,
        note: seed.note,
        inStock: false,
        isDeleted: true,
      };
      const idx = prev.findIndex((p) => p.id === id);
      if (idx === -1) return [...prev, tomb];
      const next = [...prev];
      next[idx] = tomb;
      return next;
    });
    // Also remove deleted SKU from local cart if present
    setState((prev) => ({
      ...prev,
      cart: prev.cart.filter((line) => line.id !== id),
    }));
  }, []);

  const optimisticRestoreMenu = useCallback((id: string) => {
    setOverrides((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isDeleted: false, inStock: true } : p)),
    );
    setStock((prev) => {
      const cur = prev[id];
      if (!cur || cur.qty <= 0) return { ...prev, [id]: { qty: 20, low: cur?.low ?? 5 } };
      return prev;
    });
  }, []);

  const optimisticResetMenu = useCallback((id: string) => {
    setOverrides((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const findLiveProduct = useCallback(
    (id: string): (Priced & { image?: string; cat?: string; name?: string }) | undefined => {
      const product =
        id === COMBO.id
          ? { ...COMBO, cat: "combo", image: "/assets/icons/products_modern/ic-combo-150.png" }
          : id === COMBO_TRIO.id
            ? { ...COMBO_TRIO, cat: "combo", image: "/assets/icons/products_modern/ic-kratom-red-1l.png" }
            : id === COMBO_DUO.id
              ? { ...COMBO_DUO, cat: "combo", image: "/assets/icons/products_modern/ic-combo-150.png" }
              : menu.find((item) => item.id === id);
      if (publicComplianceEnabled && product && !isPublicProductAllowed(product)) return undefined;
      return product;
    },
    [menu, publicComplianceEnabled],
  );

  const findLiveProductRef = useRef(findLiveProduct);
  findLiveProductRef.current = findLiveProduct;

  const cartRef = useRef(state.cart);
  cartRef.current = state.cart;
  const visibleCart = useMemo(
    () => (publicComplianceEnabled ? state.cart.filter((line) => findLiveProduct(line.id)) : state.cart),
    [state.cart, findLiveProduct, publicComplianceEnabled],
  );

  const qty = useCallback(
    (id: string) => visibleCart.find((line) => line.id === id)?.qty ?? 0,
    [visibleCart],
  );

  const add = useCallback((id: string) => {
    const product = findLiveProductRef.current(id);
    if (!product) return;
    const currentQty = cartRef.current.find((line) => line.id === id)?.qty ?? 0;
    if (currentQty >= 99) return;
    playSfx("icePop");
    fireActionFx("addToCart", { label: `+1 ${product.name}` });
    setPulseTick((t) => t + 1);
    pushDataLayer("add_to_cart", {
      currency: "THB",
      value: product.price,
      items: [toGtmItem(product, 1)],
    });
    setState((prev) => {
      const hit = prev.cart.find((line) => line.id === id);
      const cart = hit
        ? prev.cart.map((line) => (line.id === id ? { ...line, qty: Math.min(99, line.qty + 1) } : line))
        : [...prev.cart, { id, qty: 1 }];
      return { ...prev, cart };
    });
  }, []);

  const remove = useCallback((id: string) => {
    const product = findLiveProductRef.current(id);
    const currentQty = cartRef.current.find((line) => line.id === id)?.qty ?? 0;
    playSfx("remove");
    if (product && currentQty >= 1) {
      pushDataLayer("remove_from_cart", {
        currency: "THB",
        value: product.price,
        items: [toGtmItem(product, 1)],
      });
    }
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
      visibleCart.reduce((sum, line) => {
        const product = findLiveProduct(line.id);
        return sum + (product ? product.price * line.qty : 0);
      }, 0),
    [visibleCart, findLiveProduct],
  );

  const prevCartOpenRef = useRef(false);
  useEffect(() => {
    if (cartOpen && !prevCartOpenRef.current && !pathname.startsWith("/staff")) {
      const cartItems = visibleCart.flatMap((line) => {
        const product = findLiveProduct(line.id);
        return product ? [toGtmItem(product, line.qty)] : [];
      });
      pushDataLayer("begin_checkout", {
        currency: "THB",
        value: total,
        items: cartItems,
      });
    }
    prevCartOpenRef.current = cartOpen;
  }, [cartOpen, pathname, visibleCart, total, findLiveProduct]);

  const count = useMemo(
    () => visibleCart.reduce((sum, line) => sum + line.qty, 0),
    [visibleCart],
  );

  const menuApi = useMemo<ShopMenuApi>(
    () => ({
      ready,
      menu: compliantMenu,
      deletedMenu,
      visibility,
      findLiveProduct,
      refreshMenu,
      optimisticUpsertMenu,
      optimisticDeleteMenu,
      optimisticRestoreMenu,
      optimisticResetMenu,
      optimisticSetVisibility,
    }),
    [
      ready,
      compliantMenu,
      deletedMenu,
      visibility,
      findLiveProduct,
      refreshMenu,
      optimisticUpsertMenu,
      optimisticDeleteMenu,
      optimisticRestoreMenu,
      optimisticResetMenu,
      optimisticSetVisibility,
    ],
  );

  const cartApi = useMemo<ShopCartApi>(
    () => ({ cart: visibleCart, total, count, qty, setCartOpen, add, remove, clear }),
    [visibleCart, total, count, qty, add, remove, clear],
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
