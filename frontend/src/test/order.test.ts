import { describe, expect, it } from "vitest";
import { deliveryFee } from "@/data/delivery";
import { EMPTY_ORDER_FORM, isoDate, orderFormSchema } from "@/data/order";
import { buildOrder, buildOwnerMessage, trackingLink } from "@/services/orderService";

const items = [{ productId: "a", name: "Brownie", unitPrice: 12, quantity: 2, total: 24 }];
const base = { ...EMPTY_ORDER_FORM, firstName: "Ana", lastName: "Silva", phone: "(13) 99999-0000" };

describe("pedido", () => {
  it("frete por cidade, retirada grátis, outra a combinar", () => {
    expect(deliveryFee("entrega", "santos")).toBe(8);
    expect(deliveryFee("entrega", "praia-grande")).toBe(15);
    expect(deliveryFee("retirada", "santos")).toBe(0);
    expect(deliveryFee("entrega", "outra")).toBeNull();
  });
  it("total soma subtotal e frete", () => {
    const o = buildOrder("X1", { ...base, method: "entrega", city: "cubatao" }, items, "");
    expect(o.total).toBe(38);
  });
  it("entrega exige endereço; retirada não", () => {
    expect(orderFormSchema.safeParse({ ...base, method: "entrega" }).success).toBe(false);
    expect(orderFormSchema.safeParse({ ...base, method: "retirada", pickupDate: isoDate(1) }).success).toBe(true);
    expect(orderFormSchema.safeParse({ ...base, method: "retirada" }).success).toBe(false); // sem data de retirada
  });
  it("mensagem traz cliente, produtos e frete a combinar", () => {
    const o = buildOrder("X1", { ...base, method: "entrega", city: "outra", otherCity: "Guarujá", street: "Rua A", number: "1", district: "Centro", cep: "11000-000" }, items, "");
    const m = buildOwnerMessage(o);
    expect(m).toContain("Ana Silva");
    expect(m).toContain("2x Brownie");
    expect(m).toContain("A combinar");
    expect(m).toContain("Guarujá");
  });
  it("link de acompanhamento cita o pedido", () => {
    expect(decodeURIComponent(trackingLink("X1"))).toContain("pedido #X1");
  });
});
