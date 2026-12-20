import { describe, expect, it } from "vitest";
import type { Order } from "@/data/order";
import { customerLink, phoneDigits, statusMessage } from "@/services/customerMessage";

const order = (status: string, method = "retirada") =>
  ({ id: "u", numero: 7, status, pickupDate: "2026-12-24", customer: { firstName: "Ana", phone: "(13) 99999-0000", method } }) as unknown as Order;

describe("aviso do status ao cliente", () => {
  it("usa o DDI 55 quando o telefone vem só com DDD", () => {
    expect(phoneDigits("(13) 99999-0000")).toBe("5513999990000");
    expect(phoneDigits("+55 13 99999-0000")).toBe("5513999990000");
  });
  it("monta a mensagem de cada status", () => {
    expect(statusMessage(order("em_preparo"))).toContain("pedido #7 está em preparo");
    expect(statusMessage(order("pronto"))).toContain("retirada");
    expect(statusMessage(order("pronto", "entrega"))).toContain("entrega");
    expect(statusMessage(order("cancelado"))).toContain("cancelado");
  });
  it("o link abre a conversa do cliente com a mensagem", () => {
    const link = customerLink(order("em_preparo"));
    expect(link.startsWith("https://wa.me/5513999990000?text=")).toBe(true);
    expect(decodeURIComponent(link)).toContain("Ana");
  });
});
