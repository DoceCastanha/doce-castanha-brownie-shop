import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate';
import { createRateLimiter } from '../middlewares/rateLimit';
import type { Produto } from '../resources/produtos';
import type { AuthService } from '../services/authService';
import type { CatalogoService } from '../services/catalogo';
import { montarPedido, UUID } from '../services/pedidos';
import type { Collection } from '../services/storage';
import { rest, supabaseAtivo, supabaseFaltando } from '../services/supabase';
import { asyncHandler } from '../utils/asyncHandler';
import { HttpError } from '../utils/errors';

interface Linha { id: string; numero: number; chave: string; dados: object; status: string; historico: unknown[]; criado_em: string }
const paraApi = (l: Linha) => ({ ...l.dados, id: l.id, numero: l.numero, createdAt: l.criado_em, status: l.status, history: l.historico, notified: false });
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
      const dados = montarPedido(req.body, (await produtos?.list()) ?? []);
      [linha] = await rest<Linha[]>('pedidos?on_conflict=chave', 'POST', { chave, dados }, 'return=representation,resolution=ignore-duplicates');
      linha ??= (await porChave([chave]))[0];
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
    if (!UUID.test(id) || !STATUS.includes(req.body?.status)) throw new HttpError(400, 'Pedido ou status inválido.');
    const [linha] = await rest<Linha[]>(`pedidos?id=eq.${id}`, 'PATCH', { status: req.body.status });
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
