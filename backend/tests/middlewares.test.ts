import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';
import { authenticate } from '../src/middlewares/authenticate';
import { errorHandler, notFound } from '../src/middlewares/errorHandler';
import { createRateLimiter } from '../src/middlewares/rateLimit';
import { requestLogger } from '../src/middlewares/requestLogger';
import { createAuthService } from '../src/services/authService';
import { HttpError, MailError, StorageError } from '../src/utils/errors';
import { ADMIN, SEGREDO, SENHA, fakeRes } from './helpers';

const auth = createAuthService({ jwtSecret: SEGREDO, expiresIn: '1h', adminEmails: [ADMIN], adminPassword: SENHA });
const req = (extra: object = {}) => ({ headers: {}, ip: '1.1.1.1', ...extra }) as unknown as Request;

test('authenticate: sem token, mal formado ou inválido → 401; válido → segue e guarda o usuário', () => {
  const mw = authenticate(auth);
  for (const h of [undefined, '', 'Bearer', 'Basic abc', 'Bearer a.b.c', auth.emitirToken(ADMIN)]) {
    const res = fakeRes(); let seguiu = false;
    mw(req({ headers: h === undefined ? {} : { authorization: h } }), res as unknown as Response, () => { seguiu = true; });
    assert.equal(seguiu, false, String(h));
    assert.equal(res.statusCode, 401);
    assert.equal(res.headers['www-authenticate'], 'Bearer');
  }
  const res = fakeRes(); let seguiu = false;
  mw(req({ headers: { authorization: `Bearer ${auth.emitirToken(ADMIN)}` } }), res as unknown as Response, () => { seguiu = true; });
  assert.ok(seguiu);
  assert.deepEqual(res.locals.usuario, { email: ADMIN, papel: 'admin' });
});

test('errorHandler: HttpError mantém status/detalhes; erros internos viram 500 genérico e vão para o log', () => {
  const logs: string[] = [];
  const h = errorHandler({ log: (m) => logs.push(m) });
  const r1 = fakeRes(); h(new HttpError(400, 'Ruim', [{ campo: 'a' }]), req(), r1 as unknown as Response, () => {});
  assert.deepEqual([r1.statusCode, r1.body], [400, { erro: 'Ruim', detalhes: [{ campo: 'a' }] }]);

  for (const err of [new StorageError('segredo do github'), new MailError('chave re_123'), new Error('boom')]) {
    const r = fakeRes(); h(err, req(), r as unknown as Response, () => {});
    assert.deepEqual([r.statusCode, r.body], [500, { erro: 'Erro interno do servidor.' }]);
  }
  assert.equal(logs.length, 3);
  assert.ok(logs[0].startsWith('[storage]') && logs[1].startsWith('[mail]'));

  const r413 = fakeRes(); h({ type: 'entity.too.large' }, req(), r413 as unknown as Response, () => {});
  const r400 = fakeRes(); h({ type: 'entity.parse.failed' }, req(), r400 as unknown as Response, () => {});
  assert.deepEqual([r413.statusCode, r400.statusCode], [413, 400]);
  const rn = fakeRes(); notFound(req(), rn as unknown as Response);
  assert.equal(rn.statusCode, 404);
});

test('rateLimit: bloqueia ao atingir o máximo, informa Retry-After, libera após a janela e com limpar()', () => {
  const t = { agora: 0 };
  const l = createRateLimiter({ max: 2, windowMs: 1000, mensagem: 'calma', now: () => t.agora });
  const tenta = () => { const res = fakeRes(); let ok = false; l.middleware(req(), res as unknown as Response, () => { ok = true; }); return { ok, res }; };
  assert.ok(tenta().ok);
  l.registrar('1.1.1.1'); l.registrar('1.1.1.1');
  const b = tenta();
  assert.equal(b.ok, false);
  assert.equal(b.res.statusCode, 429);
  assert.deepEqual(b.res.body, { erro: 'calma' });
  assert.equal(b.res.headers['retry-after'], '1');
  t.agora = 1001;
  assert.ok(tenta().ok);
  l.registrar('1.1.1.1'); l.registrar('1.1.1.1');
  l.limpar('1.1.1.1');
  assert.ok(tenta().ok);
});

test('requestLogger: registra método, caminho, status e duração — sem corpo nem cabeçalhos', () => {
  const linhas: string[] = [];
  const handlers: Record<string, () => void> = {};
  const res = { statusCode: 201, on: (e: string, f: () => void) => { handlers[e] = f; } } as unknown as Response;
  requestLogger((l) => linhas.push(l))(req({ method: 'POST', path: '/api/x', headers: { authorization: 'Bearer segredo' }, body: { senha: 1 } }), res, () => {});
  handlers.finish();
  assert.match(linhas[0], /^POST \/api\/x 201 \d+ms$/);
});
