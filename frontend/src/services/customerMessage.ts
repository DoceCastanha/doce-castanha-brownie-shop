import { fmtDate, type Order } from "@/data/order";
import { statusLabel } from "@/data/orderStatus";

/** "(13) 99999-0000" -> "5513999990000" (o cliente digita só DDD + número). */
export const phoneDigits = (p: string) => {
  const d = p.replace(/\D/g, "");
  return d.length <= 11 ? `55${d}` : d;
};

/** Mensagem pronta para o status atual do pedido. */
export function statusMessage(o: Order): string {
  const nome = o.customer.firstName;
  const ref = `#${o.numero ?? o.id}`;
  switch (o.status) {
    case "recebido":
      return `Olá, ${nome}! Recebemos o seu pedido ${ref}. Assim que ele entrar em preparo, eu te aviso por aqui.`;
    case "em_preparo":
      return `Olá, ${nome}! O seu pedido ${ref} está em preparo! 🍫`;
    case "pronto":
      return o.customer.method === "retirada"
        ? `Olá, ${nome}! O seu pedido ${ref} está pronto para retirada${o.pickupDate ? ` (data combinada: ${fmtDate(o.pickupDate)})` : ""}! Me avise quando for buscar. 🎉`
        : `Olá, ${nome}! O seu pedido ${ref} está pronto e já vai sair para entrega! 🎉`;
    case "concluido":
      return `Olá, ${nome}! O pedido ${ref} foi concluído. Obrigada pela preferência, volte sempre! 💚`;
    case "cancelado":
      return `Olá, ${nome}! O seu pedido ${ref} foi cancelado, como combinamos. Qualquer dúvida é só chamar por aqui.`;
    default:
      return `Olá, ${nome}! Atualização do seu pedido ${ref}: ${statusLabel(o.status ?? "")}.`;
  }
}

/** Abre o WhatsApp na conversa do cliente já com a mensagem. */
export const customerLink = (o: Order) => `https://wa.me/${phoneDigits(o.customer.phone)}?text=${encodeURIComponent(statusMessage(o))}`;
