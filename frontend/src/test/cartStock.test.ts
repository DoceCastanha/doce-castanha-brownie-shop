import { describe, expect, it } from "vitest";
import type { CartItem } from "@/data/types";
import { limitToStock } from "@/store/cart";

const stock = (m: Record<string, number | null>) => (id: string) => m[id] ?? null;

describe("carrinho x estoque", () => {
  it("opções do mesmo produto dividem o estoque", () => {
    const items: CartItem[] = [{ productId: "a", optionId: "o1", quantity: 2 }, { productId: "a", optionId: "o2", quantity: 2 }];
    expect(limitToStock(items, stock({ a: 3 })).map((i) => i.quantity)).toEqual([2, 1]);
  });
  it("sem estoque definido não limita; zerado remove a linha", () => {
    const items: CartItem[] = [{ productId: "a", quantity: 50 }, { productId: "b", quantity: 1 }];
    expect(limitToStock(items, stock({ a: null }))).toBe(items);
    expect(limitToStock(items, stock({ b: 0 })).map((i) => i.productId)).toEqual(["a"]);
  });
});
