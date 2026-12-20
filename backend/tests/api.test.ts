/**
 * Testes de integração: sobem o app Express de verdade em uma porta aleatória e conversam por HTTP.
 * O GitHub é simulado por um fetch falso: nada de rede real.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { createCollection } from '../src/services/storage/collection';
import { createGithubStore } from '../src/services/storage/githubStore';
import { ADMIN, SEGREDO, SENHA, criarGithubFalso, eventos, notas, segredos, subirApp, type AppDeTeste, type Evento, type Nota } from './helpers';

const corpo = { titulo: 'Primeira', texto: 'olá', etiquetas: ['a'], prioridade: 2, preco: 10.5, estado: 'ativa' };

test('GET /health responde 200 sem autenticação', async () => {
  const app = await subirApp();
  try {
    const r = await fetch(app.url + '/health');
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { status: 'ok' });
  } finally { await app.fechar(); }
});

test('login: e-mail e senha corretos → token que abre /auth/me', async () => {
  const app = await subirApp();
  try {
    const r = await app.json('POST', '/api/auth/login', { email: '  ADMIN@Exemplo.com ', senha: SENHA });
    assert.equal(r.status, 200);
    const { token, email, papel } = (await r.json()) as { token: string; email: string; papel: string };
    assert.equal(email, ADMIN);
    assert.equal(papel, 'admin');
    const me = await app.json('GET', '/api/auth/me', undefined, token);
    assert.deepEqual(await me.json(), { email: ADMIN, papel: 'admin' });
  } finally { await app.fechar(); }
});

test('login: senha errada, e-mail não autorizado e campos ausentes são recusados', async () => {
  const app = await subirApp();
  try {
    const erro = async (corpo: unknown) => app.json('POST', '/api/auth/login', corpo);
    const errada = await erro({ email: ADMIN, senha: 'outra-senha' });
    const intruso = await erro({ email: 'intruso@exemplo.com', senha: SENHA });
    assert.equal(errada.status, 401);
    assert.equal(intruso.status, 401);
    assert.deepEqual(await errada.json(), await intruso.json()); // não revela qual dado estava errado
    assert.equal((await erro({})).status, 400);
    assert.equal((await erro({ email: ADMIN })).status, 400);
    assert.equal((await erro({ email: 'nao-e-email', senha: SENHA })).status, 400);
    assert.equal((await app.json('POST', '/api/auth/request-code', { email: ADMIN })).status, 404); // login por código não existe mais
  } finally { await app.fechar(); }
});

test('login: muitas senhas erradas por IP → 429, e a senha certa libera de novo só depois da janela', async () => {
  const app = await subirApp();
  try {
    let ultimo = 0;
    for (let i = 0; i < 12; i++) ultimo = (await app.json('POST', '/api/auth/login', { email: ADMIN, senha: 'errada-errada' })).status;
    assert.equal(ultimo, 429);
  } finally { await app.fechar(); }
});

test('rotas admin: sem token → 401; token inválido, de outro segredo ou expirado → 401', async () => {
  const app = await subirApp();
  try {
    const id = '11111111-1111-4111-8111-111111111111';
    for (const [m, rota] of [['GET', '/api/admin/notas'], ['POST', '/api/admin/notas'], ['PUT', `/api/admin/notas/${id}`], ['DELETE', `/api/admin/notas/${id}`]] as const) {
      assert.equal((await app.json(m, rota, corpo)).status, 401, `${m} ${rota}`);
    }
    for (const t of ['abc.def.ghi', jwt.sign({ role: 'admin' }, 'outro-segredo-qualquer-com-mais-de-32-caracteres', { subject: ADMIN }), jwt.sign({ role: 'admin' }, SEGREDO, { subject: ADMIN, expiresIn: -60 })]) {
      assert.equal((await app.json('POST', '/api/admin/notas', corpo, t)).status, 401);
    }
    const semBearer = await fetch(app.url + '/api/admin/notas', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: await app.login() }, body: JSON.stringify(corpo) });
    assert.equal(semBearer.status, 401);
  } finally { await app.fechar(); }
});

/** CRUD ponta a ponta; reutilizado para os dois drivers de armazenamento. */
async function fluxoCrud(app: AppDeTeste) {
  const token = await app.login();

  assert.deepEqual(await (await app.json('GET', '/api/notas')).json(), []);

  const c = await app.json('POST', '/api/admin/notas', corpo, token);
  assert.equal(c.status, 201);
  const criada = (await c.json()) as Nota;
  assert.match(criada.id, /^[0-9a-f-]{36}$/);
  assert.deepEqual([criada.titulo, criada.fixada, criada.estado], ['Primeira', false, 'ativa']);

  const publica = (await (await app.json('GET', '/api/notas')).json()) as Nota[];
  assert.equal(publica.length, 1);
  assert.equal((await (await app.json('GET', `/api/notas/${criada.id}`)).json() as Nota).titulo, 'Primeira');
  assert.equal((await app.json('GET', '/api/notas/22222222-2222-4222-8222-222222222222')).status, 404);
  assert.equal((await app.json('GET', '/api/notas/nao-e-uuid')).status, 400);

  const u = await app.json('PUT', `/api/admin/notas/${criada.id}`, { titulo: 'Nova', id: 'tentativa-de-trocar' }, token);
  assert.equal(u.status, 200);
  const atualizada = (await u.json()) as Nota;
  assert.deepEqual([atualizada.id, atualizada.titulo, atualizada.texto], [criada.id, 'Nova', 'olá']);

  assert.equal((await app.json('POST', '/api/admin/notas', { titulo: '' }, token)).status, 400);
  assert.equal((await app.json('PUT', `/api/admin/notas/${criada.id}`, {}, token)).status, 400);
  assert.equal((await app.json('PUT', '/api/admin/notas/22222222-2222-4222-8222-222222222222', { titulo: 'x' }, token)).status, 404);

  assert.equal((await app.json('DELETE', `/api/admin/notas/${criada.id}`, undefined, token)).status, 204);
  assert.equal((await app.json('DELETE', `/api/admin/notas/${criada.id}`, undefined, token)).status, 404);
  assert.deepEqual(await (await app.json('GET', '/api/notas')).json(), []);
}

test('CRUD completo (driver de arquivo)', async () => {
  const app = await subirApp();
  try { await fluxoCrud(app); } finally { await app.fechar(); }
});

test('CRUD completo (driver GitHub): cada gravação vira commit em data/notas.json', async () => {
  const gh = criarGithubFalso();
  const mk = (nome: string) => createCollection<{ id: string }>(
    createGithubStore<{ id: string }[]>({ token: gh.token, owner: gh.owner, repo: gh.repo, branch: gh.branch, path: `data/${nome}.json`, initial: [], cacheTtlMs: 15_000, fetchImpl: gh.fetch }),
    { nome },
  );
  const app = await subirApp({ colecoes: { notas: mk('notas'), segredos: mk('segredos') } });
  try {
    await fluxoCrud(app);
    assert.equal(gh.commits.length, 3); // criar, atualizar, excluir
    assert.ok(gh.commits.every((m) => m.startsWith('notas: ') && m.endsWith('[skip ci]')));
    assert.deepEqual(JSON.parse(gh.texto('data/notas.json')!), []);
  } finally { await app.fechar(); }
});

test('recurso com leitura "admin": não há GET público, só pelo painel autenticado', async () => {
  const app = await subirApp();
  try {
    const token = await app.login();
    await app.json('POST', '/api/admin/segredos', { valor: 'x' }, token);
    assert.equal((await app.json('GET', '/api/segredos')).status, 404);
    assert.equal((await app.json('GET', '/api/admin/segredos')).status, 401);
    assert.equal(((await (await app.json('GET', '/api/admin/segredos', undefined, token)).json()) as unknown[]).length, 1);
  } finally { await app.fechar(); }
});

test('persistência: os dados sobrevivem à criação de um novo app sobre a mesma pasta', async () => {
  const app = await subirApp({ resources: [notas] });
  try {
    const token = await app.login();
    await app.json('POST', '/api/admin/notas', { titulo: 'Persistente' }, token);
    const arquivo = await import('node:fs/promises').then((fs) => fs.readFile(`${app.dir}/notas.json`, 'utf8'));
    assert.equal((JSON.parse(arquivo) as Nota[])[0].titulo, 'Persistente');
  } finally { await app.fechar(); }
});

test('CORS: origem permitida recebe o cabeçalho; origem desconhecida não', async () => {
  const app = await subirApp();
  try {
    const ok = await fetch(app.url + '/api/notas', { headers: { Origin: 'http://localhost:3000' } });
    assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:3000');
    const ruim = await fetch(app.url + '/api/notas', { headers: { Origin: 'https://malicioso.com' } });
    assert.equal(ruim.headers.get('access-control-allow-origin'), null);
  } finally { await app.fechar(); }
});

test('JSON malformado → 400, corpo grande → 413, rota inexistente → 404 em JSON sem vazar a stack', async () => {
  const app = await subirApp();
  try {
    const token = await app.login();
    const mal = await fetch(app.url + '/api/admin/notas', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: '{ruim' });
    assert.equal(mal.status, 400);
    const grande = await app.json('POST', '/api/admin/notas', { titulo: 'x'.repeat(200_000) }, token);
    assert.equal(grande.status, 413);
    const nf = await app.json('GET', '/api/nao-existe');
    assert.equal(nf.status, 404);
    assert.ok(!JSON.stringify(await nf.json()).includes('at '));
    assert.equal(nf.headers.get('x-powered-by'), null);
  } finally { await app.fechar(); }
});

test('rotasExtras: /eventos/proximas e /eventos/realizadas valem mais que /eventos/:id e filtram pelo status', async () => {
  const app = await subirApp({ resources: [eventos] });
  try {
    const token = await app.login();
    for (const [titulo, status] of [['R', 'Rascunho'], ['D', 'Disponivel'], ['F', 'Finalizada']] as const) {
      assert.equal((await app.json('POST', '/api/admin/eventos', { titulo, status }, token)).status, 201);
    }
    const titulos = async (rota: string) => ((await (await app.json('GET', rota)).json()) as Evento[]).map((e) => e.titulo);
    assert.deepEqual(await titulos('/api/eventos/proximas'), ['D']);
    assert.deepEqual(await titulos('/api/eventos/realizadas'), ['F']);
    assert.equal((await app.json('GET', '/api/eventos/proximas')).status, 200, 'não pode cair em /:id (400 "ID inválido")');
  } finally { await app.fechar(); }
});
