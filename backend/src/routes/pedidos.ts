import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate';
import { createRateLimiter } from '../middlewares/rateLimit';
import type { Produto } from '../resources/produtos';
import type { AuthService } from '../services/authService';
import type { CatalogoService } from '../services/catalogo';
import { dataValida, montarPedido, UUID } from '../services/pedidos';
import type { Collection } from '../services/storage';
import { rest, supabaseAtivo, supabaseFaltando } from '../services/supabase';
import { asyncHandler } from '../utils/asyncHandler';
import { HttpError } from '../utils/errors';

interface Linha { data_retirada: string | null; status_pagamento: string; id: string; numero: number; chave: string; dados: object; status: string; historico: unknown[]; criado_em: string }
const paraApi = (l: Linha) => ({ ...l.dados, id: l.id, numero: l.numero, createdAt: l.criado_em, status: l.status, history: l.historico, notified: false, pickupDate: l.data_retirada, paymentStatus: l.status_pagamento });
const PAGAMENTOS = ['pago_na_retirada', 'pago_antecipado', 'aguardando', 'nao_pagou'];
interface Resp { ok: boolean; pedido?: Linha; motivo?: string; produto?: string; disponivel?: number }
const STATUS = ['recebido', 'em_preparo', 'pronto', 'concluido', 'cancelado'];

export function createPedidosRouter(auth: AuthService, catalogo: CatalogoService, produtos?: Collection<Produto>): Router {
  const r = Router();
  const admin = authenticate(auth, 'admin');
  const limite = createRateLimiter({ max: 10, windowMs: 10 * 60_000, mensagem: 'Muitos pedidos seguidos. Aguarde alguns minutos.' });
  const exigeBanco = () => {
    if (!supabaseAtivo()) throw new HttpError(503, `Pedidos indisponíveis: faltam no .env do backend: ${supabaseFaltando().join(', ')}.`);
  };
  const porChave = (chaves: string[]) => rest<Linha[]>(`pedidos?chave=in.(${chaves.join(',')})&order=criado_em.desc`);

  r.post('/pedidos', limite.middleware, asyncHandler(async (req, res) => {
    exigeBanco();
    const chave = String(req.body?.chave ?? '');
    if (!UUID.test(chave)) throw new HttpError(400, 'Chave inválida.');
    // Reenvio do mesmo pedido (resposta perdida): devolve o que já foi gravado.
    let [linha] = await porChave([chave]);
    if (!linha) {
      if (!(await catalogo.lerLoja()).isOpen) throw new HttpError(409, 'A loja não está aceitando pedidos no momento.');
      const { consumo, dataRetirada, ...dados } = montarPedido(req.body, (await produtos?.list()) ?? []);
      // Uma única transação no banco: confere estoque, dá baixa e grava o pedido (a chave impede baixa dupla).
      const r = await rest<Resp>('rpc/criar_pedido', 'POST', { p_chave: chave, p_dados: dados, p_data_retirada: dataRetirada, p_itens: consumo }).catch(async (e: Error): Promise<Resp> => {
        const existente = (await porChave([chave]))[0]; // reenvio simultâneo do mesmo pedido
        if (!existente) throw e;
        return { ok: true, pedido: existente };
      });
      if (!r.ok) throw new HttpError(409, r.motivo === 'estoque' ? `Só temos ${r.disponivel} unidade(s) de “${r.produto}”.` : `“${r.produto}” não está mais disponível.`);
      linha = r.pedido!;
      void catalogo.publicar().catch((e: Error) => console.error('[catalogo] após pedido:', e.message)); // o estoque pode ter zerado um produto
      limite.registrar(req.ip ?? 'desconhecido');
    }
    res.status(201).json(paraApi(linha!));
  }));

  r.post('/pedidos/acompanhar', asyncHandler(async (req, res) => {
    exigeBanco();
    const chaves = (Array.isArray(req.body?.chaves) ? req.body.chaves : []).filter((c: unknown) => typeof c === 'string' && UUID.test(c)).slice(0, 10);
    res.json(chaves.length ? (await porChave(chaves)).map((l) => ({ ...paraApi(l), chave: l.chave })) : []);
  }));

  r.get('/admin/pedidos', admin, asyncHandler(async (req, res) => {
    exigeBanco();
    const offset = Math.max(0, Math.trunc(Number(req.query.offset)) || 0);
    res.json((await rest<Linha[]>(`pedidos?order=criado_em.desc,id&limit=100&offset=${offset}`)).map(paraApi));
  }));

  r.put('/admin/pedidos/:id', admin, asyncHandler(async (req, res) => {
    exigeBanco();
    const id = String(req.params.id);
    const b = req.body ?? {};
    const patch: Record<string, unknown> = {};
    if (b.status !== undefined) patch.status = b.status;
    if (b.status_pagamento !== undefined) patch.status_pagamento = b.status_pagamento;
    if (b.data_retirada !== undefined) patch.data_retirada = b.data_retirada;
    const ok = UUID.test(id) && Object.keys(patch).length > 0
      && (patch.status === undefined || STATUS.includes(patch.status as string))
      && (patch.status_pagamento === undefined || PAGAMENTOS.includes(patch.status_pagamento as string))
      && (patch.data_retirada === undefined || patch.data_retirada === null || (typeof patch.data_retirada === 'string' && dataValida(patch.data_retirada)));
    if (!ok) throw new HttpError(400, 'Dados do pedido inválidos.');
    // Pedido cancelado já devolveu o estoque: reabrir descontaria de novo, então é definitivo.
    if (patch.status !== undefined && patch.status !== 'cancelado') {
      const [atual] = await rest<{ status: string }[]>(`pedidos?id=eq.${id}&select=status`);
      if (atual?.status === 'cancelado') throw new HttpError(409, 'Pedido cancelado não pode ser reaberto. Crie um novo pedido.');
    }
    const [linha] = await rest<Linha[]>(`pedidos?id=eq.${id}`, 'PATCH', patch);
    // Cancelou: o banco devolveu as unidades ao estoque, o que pode reativar produtos no catálogo público.
    if (linha && patch.status === 'cancelado') void catalogo.publicar().catch((e: Error) => console.error('[catalogo] após cancelamento:', e.message));
    if (!linha) throw new HttpError(404, 'Pedido não encontrado.');
    res.json(paraApi(linha));
  }));

  r.delete('/admin/pedidos/:id', admin, asyncHandler(async (req, res) => {
    exigeBanco();
    const id = String(req.params.id);
    if (!UUID.test(id)) throw new HttpError(400, 'Pedido inválido.');
    if (!(await rest<Linha[]>(`pedidos?id=eq.${id}`, 'DELETE'))[0]) throw new HttpError(404, 'Pedido não encontrado.');
    res.status(204).end();
  }));

  // Apaga TODO o histórico: o backend também exige a confirmação digitada.
  r.delete('/admin/pedidos', admin, asyncHandler(async (req, res) => {
    exigeBanco();
    if (req.body?.confirmacao !== 'excluir') throw new HttpError(400, 'Confirmação ausente: envie { "confirmacao": "excluir" }.');
    await rest('pedidos?id=not.is.null', 'DELETE', undefined, 'return=minimal');
    res.status(204).end();
  }));

  return r;
}
