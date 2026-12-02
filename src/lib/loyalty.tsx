import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { findProduct, FREE_SHIP } from "@/lib/catalog";

/**
 * Cart state (device-local). Stamp cards live on the server — see
 * `@/lib/loyalty-api` — so customers can't edit their own points.
 */
const KEY = "jaguar-spk-shop-v1";

export type CartLine = { id: string; qty: number };

type ShopState = { cart: CartLine[] };

const EMPTY: ShopState = { cart: [] };

function sanitize(raw: unknown): ShopState {
  const data = raw && typeof raw === "object" ? (raw as Partial<ShopState>) : {};
  const cart = Array.isArray(data.cart)
    ? data.cart.flatMap((line) => {
        if (!line || typeof line !== "object") return [];
        const id = "id" in line && typeof line.id === "string" ? line.id : "";
        const qty = "qty" in line && typeof line.qty === "number" ? Math.floor(line.qty) : 0;
        if (!findProduct(id) || qty < 1) return [];
        return [{ id, qty: Math.min(99, qty) }];
      })
    : [];
  return { cart };
}

type ShopApi = {
  ready: boolean;
  cart: CartLine[];
  total: number;
  count: number;
  qty: (id: string) => number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  add: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
};

const ShopContext = createContext<ShopApi | null>(null);

export function ShopProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ShopState>(EMPTY);
  const [ready, setReady] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      setState(raw ? sanitize(JSON.parse(raw) as unknown) : EMPTY);
    } catch {
      setState(EMPTY);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [ready, state]);

  const api = useMemo<ShopApi>(() => {
    const total = state.cart.reduce((sum, line) => {
      const product = findProduct(line.id);
      return sum + (product ? product.price * line.qty : 0);
    }, 0);
    const count = state.cart.reduce((sum, line) => sum + line.qty, 0);
    return {
      ready,
      cart: state.cart,
      total,
      count,
      qty: (id: string) => state.cart.find((line) => line.id === id)?.qty ?? 0,
      cartOpen,
      setCartOpen,
      add: (id: string) => {
        if (!findProduct(id)) return;
        setState((prev) => {
          const hit = prev.cart.find((line) => line.id === id);
          const cart = hit
            ? prev.cart.map((line) => (line.id === id ? { ...line, qty: Math.min(99, line.qty + 1) } : line))
            : [...prev.cart, { id, qty: 1 }];
          return { ...prev, cart };
        });
      },
      remove: (id: string) => {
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
  }, [ready, state, cartOpen]);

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
