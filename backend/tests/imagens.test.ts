import { test } from 'node:test';
import assert from 'node:assert/strict';
import { subirApp } from './helpers';
import { detectarImagem } from '../src/services/imagens';

test('detecta o tipo pelo conteúdo e recusa o resto', () => {
  const pad = Buffer.alloc(16);
  assert.equal(detectarImagem(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), pad]))?.ext, 'jpg');
  assert.equal(detectarImagem(Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBP'), pad]))?.ext, 'webp');
  assert.equal(detectarImagem(Buffer.from('<svg onload=alert(1)></svg>   ')), null);
});

test('rota de envio exige login e, sem Supabase, responde 503 em vez de falhar', async () => {
  const app = await subirApp();
  try {
    const envia = (token?: string) =>
      fetch(`${app.url}/api/admin/imagens`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: Buffer.from([0xff, 0xd8, 0xff, ...Array(16).fill(0)]) });
    assert.equal((await envia()).status, 401);
    assert.equal((await envia(await app.login())).status, 503);
  } finally {
    await app.fechar();
  }
});
