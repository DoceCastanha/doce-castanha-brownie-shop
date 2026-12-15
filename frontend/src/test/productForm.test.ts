import { describe, expect, it } from "vitest";
import { productFormSchema } from "@/data/productForm";

const ok = { name: "Brownie", description: "Um brownie bem gostoso", price: "12,90", categories: ["classicos", "recheados"], image: "https://x/y.jpg", status: "disponivel" };
describe("formulário de produto", () => {
  it("aceita produto válido", () => expect(productFormSchema.safeParse(ok).success).toBe(true));
  it("recusa preço negativo, zero ou inválido", () => {
    for (const price of ["-5", "0", "abc", ""]) expect(productFormSchema.safeParse({ ...ok, price }).success).toBe(false);
  });
  it("exige ao menos uma categoria", () => expect(productFormSchema.safeParse({ ...ok, categories: [] }).success).toBe(false));
  it("exige nome e imagem", () => {
    expect(productFormSchema.safeParse({ ...ok, name: "" }).success).toBe(false);
    expect(productFormSchema.safeParse({ ...ok, image: "" }).success).toBe(false);
  });
});
