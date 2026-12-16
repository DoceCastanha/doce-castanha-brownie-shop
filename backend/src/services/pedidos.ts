import { normalizar, type Produto } from '../resources/produtos';
import { HttpError } from '../utils/errors';

/** Manter igual a src/data/delivery.ts do site. */
const TAXAS: Record<string, number | null> = { santos: 8, 'sao-vicente': 10, cubatao: 14, 'praia-grande': 15, outra: null };
const CAMPOS = { firstName: 60, lastName: 80, phone: 20, cep: 9, street: 120, number: 10, complement: 80, district: 80, city: 30, otherCity: 80, reference: 160, changeFor: 12, notes: 400 };
/** Data de hoje (+dias) no fuso de São Paulo, como AAAA-MM-DD. */
const dataBR = (dias: number) => new Date(Date.now() + dias * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
export const dataValida = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ruim = (msg: string, status = 400) => new HttpError(status, msg);

/** Valida o cliente e calcula os valores com os preços do banco (nunca os do navegador). */
export function montarPedido(corpo: any, catalogo: Produto[]) {
  const produtos = catalogo.map(normalizar);
  const c = corpo?.cliente ?? {};
  const customer: Record<string, unknown> = {};
  for (const [campo, max] of Object.entries(CAMPOS)) {
    const v = typeof c[campo] === 'string' ? c[campo].trim() : '';
    if (v.length > max) throw ruim(`Campo muito longo: ${campo}`);
    customer[campo] = v;
  }
  if (!['entrega', 'retirada'].includes(c.method) || !['pix', 'dinheiro', 'cartao'].includes(c.payment)) throw ruim('Entrega ou pagamento inválido.');
  Object.assign(customer, { method: c.method, payment: c.payment, needsChange: c.needsChange === true });
  const fone = String(customer.phone).replace(/\D/g, '');
  if (String(customer.firstName).length < 2 || String(customer.lastName).length < 2 || fone.length < 10 || fone.length > 11) throw ruim('Informe nome, sobrenome e telefone com DDD.');
  if (c.method === 'entrega' && (!customer.street || !customer.number || !customer.district || !(String(customer.city) in TAXAS))) throw ruim('Endereço incompleto.');

  const hoje = dataBR(0);
  let dataRetirada: string | null = null;
  if (c.method === 'retirada') {
    const d = String(corpo?.dataRetirada ?? '');
    if (!dataValida(d) || d < hoje) throw ruim('Escolha uma data de retirada a partir de hoje.');
    if (d > dataBR(90)) throw ruim('Escolha uma data de retirada nos próximos 90 dias.');
    dataRetirada = d;
  }

  const itens: any[] = Array.isArray(corpo.itens) ? corpo.itens : [];
  if (!itens.length || itens.length > 30) throw ruim('Carrinho inválido.');
  const items = itens.map((i) => {
    const p = produtos.find((x) => x.id === i?.productId);
    if (!p || p.status !== 'disponivel' || p.categories.includes('embalagem')) throw ruim('Um item do carrinho não está mais disponível.', 409);
    if (!Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 99) throw ruim('Quantidade inválida.');
    const op = p.options.find((x) => x.id === i.optionId);
    if (p.options.length && !op) throw ruim(`Escolha uma opção de “${p.name}”.`, 409);
    if (op && op.status !== 'disponivel') throw ruim(`A opção “${op.name}” de “${p.name}” não está mais disponível.`, 409);
    const unitPrice = Math.round((p.price + (op?.extraPrice ?? 0)) * 100) / 100;
    return { productId: p.id, optionId: op?.id, name: op ? `${p.name} — ${op.name}` : p.name, unitPrice, quantity: i.quantity as number, total: Math.round(unitPrice * i.quantity * 100) / 100 };
  });
  // Estoque: soma por produto (opções diferentes consomem o mesmo estoque). A baixa real é atômica no banco.
  const consumo = [...new Set(items.map((i) => i.productId))].map((id) => {
    const p = produtos.find((x) => x.id === id)!;
    const quantity = items.filter((i) => i.productId === id).reduce((s, i) => s + i.quantity, 0);
    if (p.stock !== null && quantity > p.stock) throw ruim(p.stock === 0 ? `“${p.name}” está esgotado.` : `Só temos ${p.stock} unidade(s) de “${p.name}”.`, 409);
    return { id, name: p.name, quantity };
  });
  const subtotal = Math.round(items.reduce((s, i) => s + i.total, 0) * 100) / 100;
  const deliveryFee = c.method === 'retirada' ? 0 : TAXAS[String(customer.city)] ?? null;
  const total = Math.round((subtotal + (deliveryFee ?? 0)) * 100) / 100;
  if (typeof corpo.totalVisto === 'number' && Math.abs(corpo.totalVisto - total) > 0.001) throw ruim('Os preços mudaram. Revise o resumo e finalize de novo.', 409);
  return { customer, items, subtotal, deliveryFee, total, consumo, dataRetirada };
}
