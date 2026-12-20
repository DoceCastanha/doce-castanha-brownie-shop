import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigError, loadConfig } from '../src/config/env';
import { SEGREDO, envDeTeste } from './helpers';

const base = envDeTeste('/tmp/x');
const falha = (env: NodeJS.ProcessEnv): string => {
  try { loadConfig(env); } catch (e) { assert.ok(e instanceof ConfigError); return e.message; }
  assert.fail('deveria ter falhado');
};

test('config: ambiente mínimo válido e valores padrão', () => {
  const c = loadConfig({ ...base, AUTH_ADMIN_EMAILS: ' Admin@Exemplo.com , outro@exemplo.com ' });
  assert.deepEqual(c.auth.adminEmails, ['admin@exemplo.com', 'outro@exemplo.com']);
  assert.equal(c.auth.jwtExpiresIn, '8h');
  assert.equal(c.storage.driver, 'file');
});

test('config: JWT_SECRET obrigatório, longo, não-exemplo; e nunca aparece na mensagem de erro', () => {
  assert.match(falha({ ...base, JWT_SECRET: '' }), /JWT_SECRET é obrigatório/);
  assert.match(falha({ ...base, JWT_SECRET: 'curto' }), /pelo menos 32/);
  assert.match(falha({ ...base, JWT_SECRET: 'troque-este-segredo-por-um-valor-aleatorio-longo' }), /valor de exemplo/);
  assert.ok(!falha({ ...base, JWT_SECRET: 'curto' }).includes('curto'));
});

test('config: AUTH_ADMIN_EMAILS é obrigatória e validada', () => {
  assert.match(falha({ ...base, AUTH_ADMIN_EMAILS: '' }), /AUTH_ADMIN_EMAILS é obrigatória/);
  assert.match(falha({ ...base, AUTH_ADMIN_EMAILS: 'ok@exemplo.com, naoeemail' }), /e-mail inválido: "naoeemail"/);
});

test('config: ADMIN_PASSWORD é obrigatória, mínima e não pode ser o exemplo', () => {
  assert.match(falha({ ...base, ADMIN_PASSWORD: '' }), /ADMIN_PASSWORD é obrigatória/);
  assert.match(falha({ ...base, ADMIN_PASSWORD: 'curta' }), /ao menos 8 caracteres/);
  assert.match(falha({ ...base, ADMIN_PASSWORD: 'troque-esta-senha' }), /valor de exemplo/);
  assert.match(falha({ ...base, JWT_EXPIRES_IN: 'abc' }), /JWT_EXPIRES_IN/);
});

test('config: driver GitHub exige token e repositório no formato dono/repo', () => {
  assert.match(falha({ ...base, STORAGE_DRIVER: 'github' }), /GITHUB_TOKEN é obrigatório/);
  assert.match(falha({ ...base, STORAGE_DRIVER: 'github', GITHUB_TOKEN: 'github_pat_x' }), /GITHUB_REPO é obrigatório/);
  assert.match(falha({ ...base, STORAGE_DRIVER: '', GITHUB_TOKEN: 'github_pat_x', GITHUB_REPO: 'sem-barra' }), /GITHUB_REPO/);
  assert.match(falha({ ...base, STORAGE_DRIVER: '', GITHUB_TOKEN: 'github_pat_x', GITHUB_REPO: 'a/b', GITHUB_DATA_DIR: '../fora' }), /GITHUB_DATA_DIR/);
  const c = loadConfig({ ...base, STORAGE_DRIVER: '', GITHUB_TOKEN: 'github_pat_x', GITHUB_REPO: 'dono/dados', GITHUB_DATA_DIR: 'data/' });
  assert.equal(c.storage.driver, 'github'); // o token liga o driver sozinho
  assert.deepEqual(c.storage.github, { token: 'github_pat_x', owner: 'dono', repo: 'dados', branch: 'main', dir: 'data', cacheTtlMs: 15000 });
});

test('config: produção exige GitHub e CORS', () => {
  const prod = { ...base, NODE_ENV: 'production', CORS_ORIGINS: '' };
  const msg = falha(prod);
  assert.match(msg, /CORS_ORIGINS é obrigatória em produção/);
  assert.match(msg, /GITHUB_TOKEN e GITHUB_REPO/);
  const ok = loadConfig({
    ...base, NODE_ENV: 'production', CORS_ORIGINS: 'https://app.exemplo.com', STORAGE_DRIVER: '',
    GITHUB_TOKEN: 'github_pat_x', GITHUB_REPO: 'dono/dados',
  });
  assert.equal(ok.nodeEnv, 'production');
  assert.equal(ok.auth.jwtSecret, SEGREDO);
});

test('config: CORS recusa "*" e origens malformadas', () => {
  assert.match(falha({ ...base, CORS_ORIGINS: '*' }), /origem inválida/);
  assert.match(falha({ ...base, CORS_ORIGINS: 'localhost:3000' }), /origem inválida/);
});
