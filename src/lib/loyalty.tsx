import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { COMBO, findProduct, FREE_SHIP, MENU, STAMP_GOAL } from "@/lib/catalog";

const KEY = "jaguar-spk-shop-v1";

export type CardKind = "kratom" | "cannabis";

export type CartLine = { id: string; qty: number };

type ShopState = {
  kratom: number;
  cannabis: number;
  member: string;
  cart: CartLine[];
};

const EMPTY: ShopState = { kratom: 0, cannabis: 0, member: "", cart: [] };

function clampStamp(value: unknown) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(STAMP_GOAL, Math.floor(n)));
}

function memberId() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let id = "JG-";
  for (let i = 0; i < 6; i += 1) {
    id += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return id;
}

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
  const member = typeof data.member === "string" && /^JG-[A-Z0-9]{6}$/.test(data.member)
    ? data.member
    : memberId();
  return {
    kratom: clampStamp(data.kratom),
    cannabis: clampStamp(data.cannabis),
    member,
    cart,
  };
}

type ShopApi = {
  ready: boolean;
  member: string;
  cart: CartLine[];
  total: number;
  count: number;
  stamps: Record<CardKind, number>;
  add: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
  pump: (kind: CardKind) => void;
  redeem: (kind: CardKind) => void;
};

const ShopContext = createContext<ShopApi | null>(null);

export function ShopProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ShopState>(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      setState(raw ? sanitize(JSON.parse(raw) as unknown) : sanitize({}));
    } catch {
      setState(sanitize({}));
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
      member: state.member,
      cart: state.cart,
      total,
      count,
      stamps: { kratom: state.kratom, cannabis: state.cannabis },
      add: (id: string) => {
        if (!findProduct(id)) return;
        setState((prev) => {
          const hit = prev.cart.find((line) => line.id === id);
          const cart = hit
            ? prev.cart.map((line) =>
                line.id === id ? { ...line, qty: Math.min(99, line.qty + 1) } : line,
              )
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
      pump: (kind: CardKind) => {
        setState((prev) => ({
          ...prev,
          [kind]: prev[kind] >= STAMP_GOAL ? prev[kind] : prev[kind] + 1,
        }));
      },
      redeem: (kind: CardKind) => {
        setState((prev) => (prev[kind] >= STAMP_GOAL ? { ...prev, [kind]: 0 } : prev));
      },
    };
  }, [ready, state]);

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

export function productName(id: string) {
  return findProduct(id)?.name ?? id;
}

export const QUICK = [
  { href: "/#menu", label: "น้ำสมุนไพร", icon: "/brand/v4/png/128/kratom-bottle.png" },
  { href: "/card", label: "บัตรกระท่อม", icon: "/brand/v4/png/128/kratom-leaf.png" },
  { href: "/cannabis-card", label: "บัตรกัญชา", icon: "/brand/v4/png/128/cannabis-pass.png" },
  { href: "/#ship", label: "ส่งฟรี 150฿", icon: "/brand/v4/png/128/delivery-24h.png" },
  { href: "/card", label: "ครบ 10 ฟรี 1", icon: "/brand/v4/png/128/reward-gift.png" },
  { href: "/#menu", label: "โปร 3G ร้อย", icon: "/brand/v4/png/128/spark-bonus.png", add: "superboof" },
  { href: "line", label: "ทักไลน์ร้าน", icon: "/brand/v4/png/128/line-chat.png" },
  { href: "maps", label: "ซอยบุญศิริ 6", icon: "/brand/v4/png/128/map-pin-spk.png" },
] as const;

export { COMBO, MENU };
