import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { createAuthService } from '../src/services/authService';
import { ADMIN, SEGREDO, SENHA } from './helpers';

const novo = (expiresIn = '8h', emails: string[] = [ADMIN]) => createAuthService({ jwtSecret: SEGREDO, expiresIn, adminEmails: emails, adminPassword: SENHA });

test('auth: só e-mails da lista podem entrar (sem diferenciar maiúsculas na configuração)', () => {
  const a = novo('8h', ['Admin@Exemplo.com']);
  assert.equal(a.podeEntrar('admin@exemplo.com'), true);
  assert.equal(a.podeEntrar('outro@exemplo.com'), false);
});

test('auth: token emitido identifica o usuário e expira', () => {
  const a = novo('30m');
  const token = a.emitirToken(ADMIN);
  assert.deepEqual(a.verificarToken(token), { email: ADMIN, papel: 'admin' });
  const p = jwt.decode(token) as { sub: string; role: string; exp: number; iat: number };
  assert.equal(p.sub, ADMIN);
  assert.equal(p.exp - p.iat, 30 * 60);
});

test('auth: token expirado é recusado', async () => {
  const a = novo('1s');
  const token = a.emitirToken(ADMIN);
  assert.ok(a.verificarToken(token));
  await new Promise((r) => setTimeout(r, 1600));
  assert.equal(a.verificarToken(token), null);
});

test('auth: adulterado, outro segredo, outro algoritmo, sem assinatura ou sem role/sub é recusado', () => {
  const a = novo();
  const [h, p, s] = a.emitirToken(ADMIN).split('.');
  assert.equal(a.verificarToken(`${h}.${p}.${s.slice(0, -2)}xx`), null);
  assert.equal(a.verificarToken(jwt.sign({ role: 'admin' }, 'outro-segredo-qualquer-com-32-caracteres!!', { subject: ADMIN })), null);
  assert.equal(a.verificarToken(jwt.sign({ role: 'admin' }, SEGREDO, { algorithm: 'HS512', subject: ADMIN })), null);
  assert.equal(a.verificarToken(jwt.sign({ role: 'visitante' }, SEGREDO, { subject: ADMIN })), null);
  assert.equal(a.verificarToken(jwt.sign({ role: 'admin' }, SEGREDO)), null); // sem sub
  const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(`{"role":"admin","sub":"${ADMIN}"}`).toString('base64url')}.`;
  assert.equal(a.verificarToken(none), null);
  for (const lixo of ['', 'abc', 'a.b.c', 'Bearer x']) assert.equal(a.verificarToken(lixo), null);
});

test('auth: remover o e-mail da lista revoga tokens já emitidos', () => {
  const token = novo().emitirToken(ADMIN);
  assert.equal(novo('8h', ['outro@exemplo.com']).verificarToken(token), null);
});

test('senha: só a ADMIN_PASSWORD confere', () => {
  const a = novo();
  assert.equal(a.senhaConfere(SENHA), true);
  assert.equal(a.senhaConfere(SENHA + 'x'), false);
  assert.equal(a.senhaConfere(''), false);
});
