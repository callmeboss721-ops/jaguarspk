import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { COMBO, FREE_SHIP, MENU, type MenuItem, type Priced } from "@/lib/catalog";
import { getHotSellers, getMenuOverrides, type HotSeller, type MenuOverride } from "@/lib/ops-api";
import { getPublicStock, type PublicStock } from "@/lib/stock-api";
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

function mergeMenu(overrides: MenuOverride[], stock: PublicStock, hot: HotSeller[]): LiveMenuItem[] {
  const byId = new Map(overrides.map((o) => [o.id, o]));
  const hotById = new Map(hot.map((h) => [h.id, h]));
  const base: LiveMenuItem[] = MENU.map((item) => {
    const ov = byId.get(item.id);
    if (!ov) return { ...item, inStock: true };
    byId.delete(item.id);
    return { ...ov, isCustom: false };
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

type ShopApi = {
  ready: boolean;
  menu: LiveMenuItem[];
  findLiveProduct: (id: string) => (Priced & { image?: string }) | undefined;
  refreshMenu: () => void;
  cart: CartLine[];
  total: number;
  count: number;
  qty: (id: string) => number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  pulseTick: number;
  add: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
};

const ShopContext = createContext<ShopApi | null>(null);

export function ShopProvider({ children }: { children: ReactNode }) {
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

  const refreshMenu = useCallback(() => {
    getMenuOverrides()
      .then(setOverrides)
      .catch(() => {});
    getPublicStock()
      .then(setStock)
      .catch(() => {});
    getHotSellers()
      .then(setHot)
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
    refreshMenu();
  }, [refreshMenu]);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [ready, state]);

  const menu = useMemo(() => mergeMenu(overrides, stock, hot), [overrides, stock, hot]);

  const findLiveProduct = useCallback(
    (id: string): (Priced & { image?: string }) | undefined => {
      if (id === COMBO.id) return { ...COMBO, image: "/brand/menu-v2/kratom-red.webp" };
      return menu.find((item) => item.id === id);
    },
    [menu],
  );

  const api = useMemo<ShopApi>(() => {
    const total = state.cart.reduce((sum, line) => {
      const product = findLiveProduct(line.id);
      return sum + (product ? product.price * line.qty : 0);
    }, 0);
    const count = state.cart.reduce((sum, line) => sum + line.qty, 0);
    return {
      ready,
      menu,
      findLiveProduct,
      refreshMenu,
      cart: state.cart,
      total,
      count,
      qty: (id: string) => state.cart.find((line) => line.id === id)?.qty ?? 0,
      cartOpen,
      setCartOpen,
      pulseTick,
      add: (id: string) => {
        if (!findLiveProduct(id)) return;
        playSfx("icePop");
        setPulseTick((t) => t + 1);
        setState((prev) => {
          const hit = prev.cart.find((line) => line.id === id);
          const cart = hit
            ? prev.cart.map((line) => (line.id === id ? { ...line, qty: Math.min(99, line.qty + 1) } : line))
            : [...prev.cart, { id, qty: 1 }];
          return { ...prev, cart };
        });
      },
      remove: (id: string) => {
        playSfx("tap");
        setState((prev) => ({
          ...prev,
          cart: prev.cart.flatMap((line) => {
            if (line.id !== id) return [line];
            return line.qty > 1 ? [{ ...line, qty: line.qty - 1 }] : [];
          }),
        }));
      },
      clear: () => setState((prev) => ({ ...prev, cart: [] })),
    };
  }, [ready, menu, findLiveProduct, refreshMenu, state, cartOpen, pulseTick]);

  return <ShopContext.Provider value={api}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop must be used inside ShopProvider");
  return ctx;
}

export function shipCopy(total: number) {
  if (total >= FREE_SHIP) return "ครบหลอดแล้ว · ส่งฟรีบางเมือง–ปากน้ำ";
  if (total <= 0) return "เลือกสินค้าครบ 150฿ ส่งฟรีบางเมือง–ปากน้ำ";
  return `ขาดอีก ${FREE_SHIP - total}฿ ถึงหลอดส่งฟรี`;
}
