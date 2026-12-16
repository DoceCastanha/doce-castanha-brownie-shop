import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate';
import type { AuthService } from '../services/authService';
import { rest, supabaseAtivo } from '../services/supabase';
import { UUID } from '../services/pedidos';
import type { CatalogoService } from '../services/catalogo';
import { asyncHandler } from '../utils/asyncHandler';
import { HttpError } from '../utils/errors';

/** Ajuste manual de estoque: `{ stock: 10 }` define; `{ delta: -1 }` soma/subtrai (atômico, convive com pedidos). */
export function createEstoqueRouter(auth: AuthService, catalogo: CatalogoService): Router {
  const r = Router();
  r.put('/admin/estoque/:id', authenticate(auth, 'admin'), asyncHandler(async (req, res) => {
    if (!supabaseAtivo()) throw new HttpError(503, 'Estoque indisponível: configure o Supabase.');
    const { stock, delta } = req.body ?? {};
    const inteiro = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && Math.abs(n) <= 1_000_000;
    const id = String(req.params.id);
    if (!UUID.test(id) || (stock === undefined) === (delta === undefined) || (stock !== undefined && (!inteiro(stock) || stock < 0)) || (delta !== undefined && !inteiro(delta))) {
      throw new HttpError(400, 'Informe um estoque inteiro (0 ou mais) ou uma variação.');
    }
    const produto = await rest<Record<string, unknown> | null>('rpc/ajustar_estoque', 'POST', { p_id: id, p_stock: stock ?? null, p_delta: delta ?? null });
    if (!produto) throw new HttpError(404, 'Produto não encontrado.');
    void catalogo.publicar().catch((e: Error) => console.error('[catalogo] após estoque:', e.message));
    res.json(produto);
  }));
  return r;
}
