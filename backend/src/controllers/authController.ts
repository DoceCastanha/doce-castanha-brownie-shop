import type { Request, Response } from 'express';
import type { AuthService, Usuario } from '../services/authService';
import type { RateLimiter } from '../middlewares/rateLimit';
import { normalizarEmail } from '../utils/email';
import { HttpError } from '../utils/errors';

export interface AuthControllerDeps {
  auth: AuthService;
  /** Conta só os logins que falharam (por IP). */
  limiteLogin: RateLimiter;
}

export function createAuthController(d: AuthControllerDeps) {
  return {
    /** POST /api/auth/login  { email, senha } -> 200 { token, email, papel } | 401 */
    login(req: Request, res: Response): void {
      const body = (req.body ?? {}) as { email?: unknown; senha?: unknown };
      const email = normalizarEmail(body.email);
      const ip = req.ip ?? 'desconhecido';
      if (!email || typeof body.senha !== 'string' || !body.senha) throw new HttpError(400, 'Informe o e-mail e a senha.');

      // Confere sempre os dois e responde igual em qualquer falha (não revela qual estava errado).
      const senhaOk = d.auth.senhaConfere(body.senha);
      if (!senhaOk || !d.auth.podeEntrar(email)) {
        d.limiteLogin.registrar(ip);
        throw new HttpError(401, 'E-mail ou senha incorretos.');
      }
      d.limiteLogin.limpar(ip);
      res.json({ token: d.auth.emitirToken(email), email, papel: 'admin' });
    },

    /** GET /api/auth/me (exige token) -> { email, papel } */
    me(_req: Request, res: Response): void {
      const u = res.locals.usuario as Usuario;
      res.json({ email: u.email, papel: u.papel });
    },
  };
}
