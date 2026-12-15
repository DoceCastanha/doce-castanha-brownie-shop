import { z } from "zod";

const digits = (s: string) => s.replace(/\D/g, "");

export const orderFormSchema = z
  .object({
    firstName: z.string().trim().min(2, "Informe seu nome").max(60),
    lastName: z.string().trim().min(2, "Informe seu sobrenome").max(80),
    phone: z.string().trim().refine((v) => digits(v).length >= 10 && digits(v).length <= 11, "Informe um telefone com DDD"),
    method: z.enum(["entrega", "retirada"]),
    cep: z.string().trim().max(9),
    street: z.string().trim().max(120),
    number: z.string().trim().max(10),
    complement: z.string().trim().max(80),
    district: z.string().trim().max(80),
    city: z.string(),
    otherCity: z.string().trim().max(80),
    reference: z.string().trim().max(160),
    payment: z.enum(["pix", "dinheiro", "cartao"]),
    needsChange: z.boolean(),
    changeFor: z.string().trim().max(12),
    notes: z.string().trim().max(400),
  })
  .superRefine((d, ctx) => {
    const req = (field: keyof typeof d, msg: string) => ctx.addIssue({ code: "custom", path: [field], message: msg });
    if (d.method === "entrega") {
      if (digits(d.cep).length !== 8) req("cep", "CEP com 8 dígitos");
      if (d.street.length < 3) req("street", "Informe a rua");
      if (!d.number) req("number", "Informe o número");
      if (d.district.length < 2) req("district", "Informe o bairro");
      if (!d.city) req("city", "Selecione a cidade");
      if (d.city === "outra" && d.otherCity.length < 2) req("otherCity", "Informe a cidade");
    }
    if (d.payment === "dinheiro" && d.needsChange) {
      const n = Number(d.changeFor.replace(",", "."));
      if (!Number.isFinite(n) || n <= 0) req("changeFor", "Informe o valor para troco");
    }
  });

export type OrderForm = z.infer<typeof orderFormSchema>;

export const EMPTY_ORDER_FORM: OrderForm = {
  firstName: "", lastName: "", phone: "", method: "entrega", cep: "", street: "", number: "", complement: "",
  district: "", city: "", otherCity: "", reference: "", payment: "pix", needsChange: false, changeFor: "", notes: "",
};

export interface OrderItem { productId: string;
  optionId?: string | undefined; name: string; unitPrice: number; quantity: number; total: number }

export interface Order {
  id: string;
  createdAt: string;
  customer: OrderForm;
  items: OrderItem[];
  subtotal: number;
  /** null = frete a combinar */
  deliveryFee: number | null;
  total: number;
  notified: boolean;
  numero?: number;
  status?: string;
  history?: { status: string; em: string }[];
  chave?: string;
}

export const PAYMENT_LABELS: Record<OrderForm["payment"], string> = { pix: "Pix", dinheiro: "Dinheiro", cartao: "Cartão" };
