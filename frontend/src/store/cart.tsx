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
  /** Quantas unidades ainda cabem no carrinho (as opções de um produto dividem o mesmo estoque). */
  remaining: (productId: string) => number;
  clear: () => void;
}
const CartContext = createContext<Ctx | null>(null);

export function addToItems(items: CartItem[], id: string, qty: number, optionId?: string): CartItem[] {
  const same = (i: CartItem) => i.productId === id && i.optionId === optionId;
  if (items.some(same)) return items.map((i) => (same(i) ? { ...i, quantity: i.quantity + qty } : i));
  return [...items, { productId: id, ...(optionId ? { optionId } : {}), quantity: qty }];
}

/** Corta o carrinho no estoque de cada produto (null = sem limite). Linhas que ficam em 0 saem. */
export function limitToStock(items: CartItem[], stockOf: (id: string) => number | null): CartItem[] {
  const used = new Map<string, number>();
  let changed = false;
  const next = items.flatMap((i) => {
    const s = stockOf(i.productId);
    if (s === null) return [i];
    const taken = used.get(i.productId) ?? 0;
    const quantity = Math.min(i.quantity, Math.max(0, s - taken));
    used.set(i.productId, taken + quantity);
    if (quantity !== i.quantity) changed = true;
    return quantity > 0 ? [{ ...i, quantity }] : [];
  });
  return changed ? next : items;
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

  const stockOf = (id: string) => products.find((p) => p.id === id)?.stock ?? null;
  // O estoque pode mudar enquanto o cliente navega (catálogo atualizado): ajusta o que já está no carrinho.
  useEffect(() => {
    if (loaded) setItems((cur) => limitToStock(cur, stockOf));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, loaded]);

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
    add: (id, qty, optionId) => isOpen && setItems((p) => limitToStock(addToItems(p, id, qty, optionId), stockOf)),
    setQty: (key, qty) =>
      setItems((p) => limitToStock(qty <= 0 ? p.filter((i) => lineKey(i.productId, i.optionId) !== key) : p.map((i) => (lineKey(i.productId, i.optionId) === key ? { ...i, quantity: qty } : i)), stockOf)),
    remove: (key) => setItems((p) => p.filter((i) => lineKey(i.productId, i.optionId) !== key)),
    clear: () => setItems([]),
    remaining: (id) => {
      const s = stockOf(id);
      return s === null ? Infinity : Math.max(0, s - items.filter((i) => i.productId === id).reduce((n, i) => n + i.quantity, 0));
    },
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart fora do CartProvider");
  return c;
}
