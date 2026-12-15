import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { CartItem, Product, ProductOption } from "@/data/types";
import { useProducts } from "./products";
import { useStoreSettings } from "./settings";

const KEY = "dc:cart:v1";

export interface CartLine { key: string; product: Product; option?: ProductOption | undefined; name: string; unitPrice: number; quantity: number; total: number }
export const lineKey = (id: string, optionId?: string) => `${id}:${optionId ?? ""}`;
interface Ctx {
  lines: CartLine[];
  count: number;
  subtotal: number;
  add: (id: string, qty: number, optionId?: string) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
}
const CartContext = createContext<Ctx | null>(null);

export function addToItems(items: CartItem[], id: string, qty: number, optionId?: string): CartItem[] {
  const same = (i: CartItem) => i.productId === id && i.optionId === optionId;
  if (items.some(same)) return items.map((i) => (same(i) ? { ...i, quantity: i.quantity + qty } : i));
  return [...items, { productId: id, ...(optionId ? { optionId } : {}), quantity: qty }];
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { products } = useProducts();
  const { isOpen } = useStoreSettings();
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setItems(JSON.parse(raw) as CartItem[]);
    } catch { /* ignore */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(KEY, JSON.stringify(items));
  }, [items, loaded]);

  const lines = useMemo(
    () =>
      items.flatMap((i) => {
        const product = products.find((p) => p.id === i.productId);
        if (!product) return [];
        const option = product.options.find((o) => o.id === i.optionId);
        if (product.options.length > 0 && !option) return []; // opção removida pela loja
        const unitPrice = product.price + (option?.extraPrice ?? 0);
        return [{ key: lineKey(i.productId, i.optionId), product, option, name: option ? `${product.name} — ${option.name}` : product.name, unitPrice, quantity: i.quantity, total: unitPrice * i.quantity }];
      }),
    [items, products],
  );

  const value: Ctx = {
    lines,
    count: lines.reduce((s, l) => s + l.quantity, 0),
    subtotal: lines.reduce((s, l) => s + l.total, 0),
    add: (id, qty, optionId) => isOpen && setItems((p) => addToItems(p, id, qty, optionId)),
    setQty: (key, qty) =>
      setItems((p) => (qty <= 0 ? p.filter((i) => lineKey(i.productId, i.optionId) !== key) : p.map((i) => (lineKey(i.productId, i.optionId) === key ? { ...i, quantity: qty } : i)))),
    remove: (key) => setItems((p) => p.filter((i) => lineKey(i.productId, i.optionId) !== key)),
    clear: () => setItems([]),
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart fora do CartProvider");
  return c;
}
