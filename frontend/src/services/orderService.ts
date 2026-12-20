import { STORE_CONFIG } from "@/config/store";
import { cityLabel, deliveryFee } from "@/data/delivery";
import { fmtDate, PAYMENT_LABELS, type Order, type OrderForm, type OrderItem } from "@/data/order";
import { formatPrice } from "@/data/products";

/** Pedidos: registrados pela API (Supabase). O WhatsApp é opcional. */
export function buildOrder(id: string, customer: OrderForm, items: OrderItem[], createdAt: string): Order {
  const subtotal = items.reduce((s, i) => s + i.total, 0);
  const fee = deliveryFee(customer.method, customer.city);
  return { id, createdAt, customer, items, subtotal, deliveryFee: fee, total: subtotal + (fee ?? 0), notified: false };
}

export function formatAddress(c: OrderForm): string {
  const city = c.city === "outra" ? c.otherCity : cityLabel(c.city);
  return [`${c.street}, ${c.number}`, c.complement, c.district, city, `CEP ${c.cep}`].filter(Boolean).join(", ");
}

export function feeLabel(fee: number | null): string {
  return fee === null ? "A combinar" : fee === 0 ? "Grátis" : formatPrice(fee);
}

/** Mensagem enviada automaticamente à responsável. */
export function buildOwnerMessage(o: Order): string {
  const c = o.customer;
  const lines = [
    `*NOVO PEDIDO — DOCE CASTANHA* (#${o.numero ?? o.id})`,
    "",
    `*Cliente:* ${c.firstName} ${c.lastName}`,
    `*Contato:* ${c.phone}`,
    "",
    "*Produtos:*",
    ...o.items.map((i) => `- ${i.quantity}x ${i.name} — ${formatPrice(i.total)}`),
    "",
    `*Entrega/Retirada:* ${c.method === "entrega" ? "Entrega" : "Retirada"}`,
  ];
  if (c.method === "entrega") {
    lines.push("", `*Endereço:* ${formatAddress(c)}`);
    if (c.reference) lines.push(`*Referência:* ${c.reference}`);
  }
  if (o.pickupDate) lines.push("", `*Data de retirada:* ${fmtDate(o.pickupDate)}`);
  let pay = PAYMENT_LABELS[c.payment];
  if (c.payment === "dinheiro") pay += c.needsChange ? ` (troco para ${formatPrice(Number(c.changeFor.replace(",", ".")))})` : " (sem troco)";
  lines.push(
    "",
    `*Pagamento:* ${pay}`,
    "",
    `*Subtotal:* ${formatPrice(o.subtotal)}`,
    `*Entrega:* ${feeLabel(o.deliveryFee)}`,
    `*Total:* ${formatPrice(o.total)}${o.deliveryFee === null ? " + frete a combinar" : ""}`,
  );
  if (c.notes) lines.push("", `*Observações:* ${c.notes}`);
  return lines.join("\n");
}

const waLink = (text: string) => `https://wa.me/${STORE_CONFIG.whatsappNumber}?text=${encodeURIComponent(text)}`;

/** Conversa já preenchida com o pedido completo. */
export const orderLink = (o: Order) => waLink(buildOwnerMessage(o));

export const changeDateLink = (o: Order) => waLink(`Olá! Quero alterar a data de retirada do meu pedido #${o.numero ?? o.id}.`);

export const cancelLink = (o: Order) => waLink(`Olá! Quero cancelar o meu pedido #${o.numero ?? o.id}.`);

/** Reforço do pedido + pedido de acompanhamento. */
export const trackingLink = (orderId: string) =>
  waLink(`Olá! Quero reforçar o meu pedido #${orderId} e acompanhar o andamento por aqui.`);

export class OrderError extends Error {}

// Chaves dos pedidos deste aparelho, em cookie (é o que dá acesso ao acompanhamento).
const COOKIE = "dc_pedidos";
export const savedKeys = (): string[] => document.cookie.match(/(?:^|; )dc_pedidos=([^;]*)/)?.[1]?.split(".").filter(Boolean) ?? [];
const saveKey = (k: string) => {
  const keys = [k, ...savedKeys().filter((x) => x !== k)].slice(0, 10);
  document.cookie = `${COOKIE}=${keys.join(".")}; Max-Age=${90 * 86400}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
};

async function post<T>(path: string, body: unknown): Promise<T> {
  // Tempo alto: o plano gratuito do Render demora a acordar.
  const res = await fetch(`${STORE_CONFIG.apiUrl}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(75_000) });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new OrderError(json?.erro ?? "Não conseguimos falar com a loja. Tente novamente.");
  return json as T;
}

export const fetchMyOrders = () => post<Order[]>("/api/pedidos/acompanhar", { chaves: savedKeys() });

const PENDING = "dc:pending-order";
/** A mesma chave é reutilizada até dar certo, então tentar de novo não duplica o pedido. */
export async function submitOrder(customer: OrderForm, items: OrderItem[]): Promise<Order> {
  const total = buildOrder("", customer, items, "").total;
  const sign = JSON.stringify([customer, items]);
  const prev = JSON.parse(localStorage.getItem(PENDING) ?? "null") as { sign: string; chave: string } | null;
  const chave = prev?.sign === sign ? prev.chave : crypto.randomUUID();
  localStorage.setItem(PENDING, JSON.stringify({ sign, chave }));
  saveKey(chave);
  const order = await post<Order>("/api/pedidos", { chave, cliente: customer, itens: items.map(({ productId, optionId, quantity }) => ({ productId, optionId, quantity })), totalVisto: Math.round(total * 100) / 100, dataRetirada: customer.method === "retirada" ? customer.pickupDate : null });
  localStorage.removeItem(PENDING);
  return order;
}
