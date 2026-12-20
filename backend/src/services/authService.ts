import { createHash, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { normalizarEmail } from '../utils/email';

export type Papel = 'admin';
export interface Usuario {
  email: string;
  papel: Papel;
}

export interface AuthServiceOptions {
  jwtSecret: string;
  expiresIn: string;
  /** E-mails autorizados a entrar (já normalizados). Todos entram como `admin`. */
  adminEmails: readonly string[];
  /** Senha única do painel (variável ADMIN_PASSWORD). */
  adminPassword: string;
}

export function createAuthService(opts: AuthServiceOptions) {
  const autorizados = new Set(opts.adminEmails.map((e) => normalizarEmail(e)).filter((e): e is string => !!e));

  const hash = (s: string) => createHash('sha256').update(s).digest();
  const senhaEsperada = hash(opts.adminPassword);

  return {
    /** Comparação em tempo constante (compara os hashes, então o tamanho da senha não vaza). */
    senhaConfere(senha: string): boolean {
      return timingSafeEqual(hash(senha), senhaEsperada);
    },

    /** Só e-mails da lista autorizada podem entrar. */
    podeEntrar(email: string): boolean {
      return autorizados.has(email);
    },

    emitirToken(email: string): string {
      return jwt.sign({ role: 'admin' }, opts.jwtSecret, {
        algorithm: 'HS256',
        expiresIn: opts.expiresIn as jwt.SignOptions['expiresIn'],
        subject: email,
      });
    },

    /**
     * Devolve o usuário só para token HS256 válido, não expirado, assinado com o nosso segredo
     * e cujo e-mail AINDA está autorizado (remover um e-mail da lista revoga o acesso na hora).
     */
    verificarToken(token: string): Usuario | null {
      try {
        const p = jwt.verify(token, opts.jwtSecret, { algorithms: ['HS256'] });
        if (typeof p !== 'object' || p === null || p.role !== 'admin' || typeof p.sub !== 'string') return null;
        return autorizados.has(p.sub) ? { email: p.sub, papel: 'admin' } : null;
      } catch {
        return null;
      }
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
