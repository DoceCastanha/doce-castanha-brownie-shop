import { Router } from 'express';
import type { AuthService } from '../services/authService';
import type { Collection } from '../services/storage';
import type { AnyResource } from '../resources/define';
import { authenticate } from '../middlewares/authenticate';
import { createRateLimiter } from '../middlewares/rateLimit';
import { createAuthController } from '../controllers/authController';
import { createCrudController } from '../controllers/crudController';
import { asyncHandler } from '../utils/asyncHandler';

export interface RouterDeps {
  auth: AuthService;
  /** Uma coleção por recurso, indexada por `recurso.nome`. */
  colecoes: Record<string, Collection<any>>;
  resources: AnyResource[];
}

/**
 * Monta /api.
 *  - /api/auth/*           login por senha (login) e /me
 *  - /api/<recurso>        leitura pública (quando `leitura: 'publica'`)
 *  - /api/admin/<recurso>  CRUD completo, exige JWT de administrador
 */
export function createApiRouter(deps: RouterDeps): Router {
  const api = Router();
  const limiteLogin = createRateLimiter({ max: 10, windowMs: 15 * 60_000, mensagem: 'Muitas tentativas de login. Aguarde alguns minutos e tente de novo.' });
  const authCtl = createAuthController({ auth: deps.auth, limiteLogin });

  api.post('/auth/login', limiteLogin.middleware, asyncHandler(async (req, res) => authCtl.login(req, res)));
  api.get('/auth/me', authenticate(deps.auth), authCtl.me);

  // O authenticate vem ANTES de qualquer handler: sem token nada é lido nem gravado.
  const admin = Router();
  admin.use(authenticate(deps.auth, 'admin'));

  for (const r of deps.resources) {
    const colecao = deps.colecoes[r.nome];
    const crud = createCrudController(colecao, r);
    r.rotasExtras?.({ publico: api, admin, colecao }); // antes das rotas com :id, para não serem engolidas por elas
    if (r.leitura === 'publica') {
      api.get(`/${r.nome}`, asyncHandler(crud.listar));
      api.get(`/${r.nome}/:id`, asyncHandler(crud.buscar));
    }
    admin.get(`/${r.nome}`, asyncHandler(crud.listar));
    admin.get(`/${r.nome}/:id`, asyncHandler(crud.buscar));
    admin.post(`/${r.nome}`, asyncHandler(crud.criar));
    admin.put(`/${r.nome}/:id`, asyncHandler(crud.atualizar));
    admin.delete(`/${r.nome}/:id`, asyncHandler(crud.excluir));
  }
  api.use('/admin', admin);

  return api;
}
