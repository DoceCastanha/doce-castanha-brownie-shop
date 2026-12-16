export const ORDER_STATUSES = [
  { value: "recebido", label: "Recebido" },
  { value: "em_preparo", label: "Em preparo" },
  { value: "pronto", label: "Pronto p/ retirada/entrega" },
  { value: "concluido", label: "Concluído" },
  { value: "cancelado", label: "Cancelado" },
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number]["value"];
export const PAYMENT_STATUSES = [
  { value: "aguardando", label: "Aguardando" },
  { value: "pago_antecipado", label: "Pago antecipado" },
  { value: "pago_na_retirada", label: "Pago na retirada" },
  { value: "nao_pagou", label: "Não pagou" },
] as const;
export const paymentLabel = (s?: string) => PAYMENT_STATUSES.find((x) => x.value === s)?.label ?? "Aguardando";
export const OPEN_STATUSES: OrderStatus[] = ["recebido", "em_preparo", "pronto"];
export const statusLabel = (s: string) => ORDER_STATUSES.find((x) => x.value === s)?.label ?? s;
export const countOrders = (
  orders: { status: string }[]
) => ({
  total: orders.length,
  open: orders.filter((o) => OPEN_STATUSES.includes(o.status as OrderStatus)).length,
  done: orders.filter((o) => o.status === "concluido").length,
  canceled: orders.filter((o) => o.status === "cancelado").length,
});
