import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp, createServices } from '../src/app';
import { loadConfig, type Config } from '../src/config/env';
import { defineResource, type AnyResource } from '../src/resources/define';
import { asyncHandler } from '../src/utils/asyncHandler';
import type { Collection } from '../src/services/storage';

export const SEGREDO = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres';
export const ADMIN = 'admin@exemplo.com';
export const SENHA = 'senha-de-teste-123';

export async function tempDir(): Promise<{ dir: string; limpar: () => Promise<void> }> {
  const dir = await mkdtemp(path.join(tmpdir(), 'api-teste-'));
  return { dir, limpar: () => rm(dir, { recursive: true, force: true }) };
}

export function envDeTeste(dir: string, extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'test',
    JWT_SECRET: SEGREDO,
    AUTH_ADMIN_EMAILS: ADMIN,
    ADMIN_PASSWORD: SENHA,
    CORS_ORIGINS: 'http://localhost:3000',
    STORAGE_DRIVER: 'file',
    DATA_DIR: dir,
    ...extra,
  };
}

export const configDeTeste = (dir: string, extra: Record<string, string> = {}): Config => loadConfig(envDeTeste(dir, extra));

/** Resposta falsa com a interface mínima do Express, para testar middlewares e controllers sem servidor. */
export function fakeRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    headersSent: false,
    locals: {} as Record<string, unknown>,
    status(c: number) { res.statusCode = c; return res; },
    json(b: unknown) { res.body = b; return res; },
    set(k: string, v: string) { res.headers[k.toLowerCase()] = v; return res; },
    end() { return res; },
  };
  return res;
}

/**
 * GitHub falso: implementa só o que o githubStore usa (repo, branch, GET/PUT em /contents) com o mesmo
 * comportamento de `sha` (409 quando desatualizado, 422 quando falta/sobra). Permite simular edição externa.
 */
export function criarGithubFalso(o: { token?: string; owner?: string; repo?: string; branch?: string; semPush?: boolean; grande?: boolean } = {}) {
  const token = o.token ?? 'github_pat_teste';
  const owner = o.owner ?? 'dono';
  const repo = o.repo ?? 'dados';
  const branch = o.branch ?? 'main';
  const arquivos = new Map<string, { texto: string; sha: string }>();
  const chamadas: { metodo: string; caminho: string; accept: string | null }[] = [];
  const commits: string[] = [];
  let n = 0;
  const novoSha = (t: string) => createHash('sha1').update(`${t}#${++n}`).digest('hex');
  const resp = (status: number, corpo: unknown, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json', ...headers } });

  const fetchFalso = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input));
    const metodo = init?.method ?? 'GET';
    const h = new Headers(init?.headers);
    chamadas.push({ metodo, caminho: url.pathname, accept: h.get('accept') });
    if (h.get('authorization') !== `Bearer ${token}`) return resp(401, { message: 'Bad credentials' });

    const base = `/repos/${owner}/${repo}`;
    if (url.pathname === base) return resp(200, { permissions: { push: !o.semPush } });
    if (url.pathname === `${base}/branches/${branch}`) return resp(200, { name: branch });
    if (!url.pathname.startsWith(`${base}/contents/`)) return resp(404, { message: 'Not Found' });

    const caminho = decodeURIComponent(url.pathname.slice(`${base}/contents/`.length));
    const atual = arquivos.get(caminho);

    if (metodo === 'GET') {
      if (!atual) return resp(404, { message: 'Not Found' });
      if (h.get('accept')?.includes('raw')) return new Response(atual.texto, { status: 200 });
      if (o.grande) return resp(200, { sha: atual.sha, encoding: 'none', content: '', size: 2_000_000 });
      const b64 = Buffer.from(atual.texto, 'utf8').toString('base64').replace(/(.{60})/g, '$1\n');
      return resp(200, { sha: atual.sha, encoding: 'base64', content: b64, size: atual.texto.length });
    }

    if (metodo === 'PUT') {
      const corpo = JSON.parse(String(init?.body)) as { message: string; content: string; sha?: string; branch: string };
      if (atual && !corpo.sha) return resp(422, { message: '"sha" wasn\'t supplied.' });
      if (atual && corpo.sha !== atual.sha) return resp(409, { message: `${caminho} does not match ${corpo.sha}` });
      if (!atual && corpo.sha) return resp(422, { message: 'sha supplied but file does not exist' });
      const texto = Buffer.from(corpo.content, 'base64').toString('utf8');
      const sha = novoSha(texto);
      arquivos.set(caminho, { texto, sha });
      commits.push(corpo.message);
      return resp(atual ? 200 : 201, { content: { sha }, commit: { message: corpo.message } });
    }
    return resp(405, { message: 'Method not allowed' });
  }) as typeof fetch;

  return {
    fetch: fetchFalso,
    token, owner, repo, branch,
    arquivos, chamadas, commits,
    texto: (caminho: string) => arquivos.get(caminho)?.texto,
    /** Simula alguém editando o arquivo direto no GitHub. */
    editarExternamente(caminho: string, texto: string) {
      arquivos.set(caminho, { texto, sha: novoSha(texto) });
    },
  };
}

// ── Recurso de exemplo usado pelos testes da API ──────────────────────────────────────
export interface Nota {
  id: string;
  titulo: string;
  texto: string;
  fixada: boolean;
  etiquetas: string[];
  prioridade: number;
  preco: number;
  estado: 'rascunho' | 'ativa';
}

export const notas = defineResource<Nota>({
  nome: 'notas',
  leitura: 'publica',
  schema: {
    titulo: { tipo: 'texto', max: 60, obrigatorio: true },
    texto: { tipo: 'texto', max: 500 },
    fixada: { tipo: 'booleano' },
    etiquetas: { tipo: 'lista', maxItens: 3, maxTexto: 20 },
    prioridade: { tipo: 'inteiro', min: 0, max: 10 },
    preco: { tipo: 'numero', min: 0 },
    estado: { tipo: 'enum', valores: ['rascunho', 'ativa'], padrao: 'rascunho' },
  },
});

export const segredos = defineResource<{ id: string; valor: string }>({
  nome: 'segredos',
  leitura: 'admin',
  schema: { valor: { tipo: 'texto', max: 50, obrigatorio: true } },
});

/** Recurso com rotas derivadas: a seção pública vem do `status`, sem campo próprio no modelo (padrão do projeto de viagens). */
export interface Evento { id: string; titulo: string; status: 'Rascunho' | 'Disponivel' | 'Finalizada' }
export const eventos = defineResource<Evento>({
  nome: 'eventos',
  leitura: 'publica',
  schema: {
    titulo: { tipo: 'texto', max: 60, obrigatorio: true },
    status: { tipo: 'enum', valores: ['Rascunho', 'Disponivel', 'Finalizada'], padrao: 'Rascunho' },
  },
  // Rascunho nunca aparece nas rotas públicas, nem na lista genérica: por isso a leitura pública é sobrescrita aqui.
  paraApi: (e) => e,
  rotasExtras: ({ publico, colecao }) => {
    const por = (aceitos: Evento['status'][]) => asyncHandler(async (_req, res) => {
      res.json((await colecao.list()).filter((e) => aceitos.includes(e.status)));
    });
    publico.get('/eventos/proximas', por(['Disponivel']));
    publico.get('/eventos/realizadas', por(['Finalizada']));
  },
});

export interface AppDeTeste {
  url: string;
  dir: string;
  config: Config;
  json(metodo: string, rota: string, corpo?: unknown, token?: string): Promise<Response>;
  /** Faz o login por senha e devolve o JWT. */
  login(email?: string): Promise<string>;
  fechar(): Promise<void>;
}

export async function subirApp(o: { resources?: AnyResource[]; env?: Record<string, string>; colecoes?: Record<string, Collection<any>>} = {}): Promise<AppDeTeste> {
  const { dir, limpar } = await tempDir();
  const config = configDeTeste(dir, o.env);
  const resources = o.resources ?? [notas, segredos];
  const services = createServices(config, resources, { colecoes: o.colecoes });
  const server: Server = await new Promise((resolve) => {
    const s = createApp(config, services, resources).listen(0, () => resolve(s));
  });
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const json: AppDeTeste['json'] = (metodo, rota, corpo, token) =>
    fetch(url + rota, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: corpo === undefined || metodo === 'GET' || metodo === 'HEAD' ? undefined : JSON.stringify(corpo),
    });

  return {
    url, dir, config, json,
    async login(email = ADMIN) {
      const r = await json('POST', '/api/auth/login', { email, senha: SENHA });
      if (r.status !== 200) throw new Error(`login respondeu ${r.status}`);
      return ((await r.json()) as { token: string }).token;
    },
    async fechar() {
      await new Promise<void>((r) => server.close(() => r()));
      await limpar();
    },
  };
}
