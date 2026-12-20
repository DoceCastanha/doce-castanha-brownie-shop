import path from 'node:path';
import { normalizarEmail } from '../utils/email';

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

export interface GithubConfig {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  /** Pasta do repositório onde ficam os .json (ex.: "data"). */
  dir: string;
  cacheTtlMs: number;
}

export interface Config {
  nodeEnv: 'development' | 'production' | 'test';
  port: number;
  appName: string;
  corsOrigins: string[];
  logRequests: boolean;
  auth: {
    jwtSecret: string;
    jwtExpiresIn: string;
    adminEmails: string[];
    adminPassword: string;
  };
  storage: { driver: 'github' | 'file'; dataDir: string; github: GithubConfig | null };
}

// Valores copiados do .env.example não podem ir para produção por engano.
const PLACEHOLDER = /^(troque|change[-_ ]?me|exemplo|example)/i;

/**
 * Lê e valida as variáveis de ambiente. Função pura (recebe o objeto de ambiente), o que facilita testar.
 * Os valores secretos nunca aparecem nas mensagens de erro.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const problems: string[] = [];
  const get = (key: string) => (env[key] ?? '').trim();
  const inteiro = (key: string, padrao: number, min: number, max: number): number => {
    const raw = get(key);
    const n = raw === '' ? padrao : Number(raw);
    if (!Number.isInteger(n) || n < min || n > max) {
      problems.push(`${key} deve ser um número inteiro entre ${min} e ${max}.`);
      return padrao;
    }
    return n;
  };

  const rawEnv = get('NODE_ENV') || 'development';
  const nodeEnv: Config['nodeEnv'] = rawEnv === 'production' || rawEnv === 'test' ? rawEnv : 'development';
  const prod = nodeEnv === 'production';

  const port = inteiro('PORT', 3001, 1, 65535);
  const appName = get('APP_NAME') || 'Minha API';

  // CORS
  const corsRaw = get('CORS_ORIGINS') || (prod ? '' : 'http://localhost:3000');
  const corsOrigins: string[] = [];
  if (!corsRaw) {
    problems.push('CORS_ORIGINS é obrigatória em produção (domínio do frontend, ex.: https://seusite.com.br).');
  } else {
    for (const item of corsRaw.split(',').map((s) => s.trim()).filter(Boolean)) {
      try {
        const u = new URL(item);
        if (!/^https?:$/.test(u.protocol) || item === '*') throw new Error();
        corsOrigins.push(u.origin);
      } catch {
        problems.push(`CORS_ORIGINS contém uma origem inválida: "${item}". Use o formato https://dominio.com (sem caminho e sem "*").`);
      }
    }
  }

  // JWT
  const jwtSecret = get('JWT_SECRET');
  if (!jwtSecret) problems.push('JWT_SECRET é obrigatório (segredo de assinatura do token).');
  else if (jwtSecret.length < 32) problems.push('JWT_SECRET deve ter pelo menos 32 caracteres.');
  else if (PLACEHOLDER.test(jwtSecret)) problems.push('JWT_SECRET ainda está com o valor de exemplo do .env.example. Gere um valor aleatório.');
  const jwtExpiresIn = get('JWT_EXPIRES_IN') || '8h';
  if (!/^\d+[smhd]$/.test(jwtExpiresIn)) problems.push('JWT_EXPIRES_IN inválido. Use número + s, m, h ou d (ex.: 30m, 8h, 1d).');

  // E-mails autorizados
  const adminEmails: string[] = [];
  for (const item of get('AUTH_ADMIN_EMAILS').split(',').map((s) => s.trim()).filter(Boolean)) {
    const e = normalizarEmail(item);
    if (e) adminEmails.push(e);
    else problems.push(`AUTH_ADMIN_EMAILS contém um e-mail inválido: "${item}".`);
  }
  if (adminEmails.length === 0 && !problems.some((p) => p.startsWith('AUTH_ADMIN_EMAILS'))) {
    problems.push('AUTH_ADMIN_EMAILS é obrigatória: informe ao menos um e-mail autorizado a entrar (separe vários por vírgula).');
  }
  // Senha do painel (guardada só em variável de ambiente)
  const adminPassword = get('ADMIN_PASSWORD');
  if (!adminPassword) problems.push('ADMIN_PASSWORD é obrigatória: defina a senha de acesso ao painel.');
  else if (adminPassword.length < 8) problems.push('ADMIN_PASSWORD precisa ter ao menos 8 caracteres.');
  else if (PLACEHOLDER.test(adminPassword)) problems.push('ADMIN_PASSWORD ainda está com o valor de exemplo.');

  // Persistência
  const token = get('GITHUB_TOKEN');
  const storageRaw = get('STORAGE_DRIVER') || (token ? 'github' : 'file');
  let storageDriver: 'github' | 'file' = 'file';
  if (storageRaw === 'github' || storageRaw === 'file') storageDriver = storageRaw;
  else problems.push('STORAGE_DRIVER deve ser "github" ou "file".');
  if (prod && storageDriver === 'file') problems.push('Em produção os dados ficam no GitHub: defina GITHUB_TOKEN e GITHUB_REPO (o driver "file" perde dados em hospedagens de disco efêmero).');
  const dataDir = path.resolve(get('DATA_DIR') || './data');

  let github: GithubConfig | null = null;
  if (storageDriver === 'github') {
    const repoRaw = get('GITHUB_REPO');
    const m = /^([\w.-]+)\/([\w.-]+)$/.exec(repoRaw);
    if (!token) problems.push('GITHUB_TOKEN é obrigatório quando STORAGE_DRIVER=github.');
    else if (PLACEHOLDER.test(token)) problems.push('GITHUB_TOKEN ainda está com o valor de exemplo.');
    if (!m) problems.push('GITHUB_REPO é obrigatório no formato dono/repositorio (ex.: minha-org/dados-do-app).');
    const dir = get('GITHUB_DATA_DIR') || 'data';
    if (dir.startsWith('/') || dir.split('/').includes('..')) problems.push('GITHUB_DATA_DIR deve ser um caminho relativo dentro do repositório, sem "..".');
    const branch = get('GITHUB_BRANCH') || 'main';
    if (!/^[\w./-]+$/.test(branch) || branch.includes('..')) problems.push('GITHUB_BRANCH inválido.');
    const cacheTtlMs = inteiro('GITHUB_CACHE_TTL_MS', 15000, 0, 3_600_000);
    if (token && m) github = { token, owner: m[1], repo: m[2], branch, dir: dir.replace(/\/+$/, ''), cacheTtlMs };
  }

  const logRaw = get('LOG_REQUESTS').toLowerCase();
  const logRequests = logRaw ? logRaw === 'true' : nodeEnv !== 'test';

  if (problems.length) throw new ConfigError('Configuração inválida:\n' + problems.map((p) => ` - ${p}`).join('\n'));

  return {
    nodeEnv, port, appName, corsOrigins, logRequests,
    auth: { jwtSecret, jwtExpiresIn, adminEmails, adminPassword },
      storage: { driver: storageDriver, dataDir, github },
  };
}
