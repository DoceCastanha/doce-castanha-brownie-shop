import { describe, expect, it } from "vitest";
import { isSoldOut } from "@/data/products";
import { addToItems } from "@/store/cart";

const opt = (status: "disponivel" | "esgotado") => ({ id: status, name: "x", extraPrice: 0, description: "", images: [], status });

describe("opções de produto", () => {
  it("mesmo produto com opções diferentes vira linhas diferentes", () => {
    const a = addToItems([], "p", 1, "o1");
    const b = addToItems(a, "p", 2, "o2");
    expect(b).toHaveLength(2);
    expect(addToItems(b, "p", 1, "o1")[0]?.quantity).toBe(2);
  });
  it("produto só esgota se todas as opções esgotarem", () => {
    expect(isSoldOut({ status: "disponivel", options: [opt("esgotado"), opt("disponivel")] })).toBe(false);
    expect(isSoldOut({ status: "disponivel", options: [opt("esgotado")] })).toBe(true);
    expect(isSoldOut({ status: "esgotado", options: [] })).toBe(true);
  });
});
