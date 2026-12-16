import { test } from 'node:test';
import assert from 'node:assert/strict';
import { produtos } from '../src/resources/produtos';
import { subirApp } from './helpers';

test('produtos: CRUD completo e protegido', async () => {
  const app = await subirApp({ resources: [produtos] });
  try {
    const token = await app.login();
    const req = (metodo: string, caminho: string, corpo?: unknown, auth = true) =>
      fetch(`${app.url}${caminho}`, {
        method: metodo,
        headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${token}` } : {}) },
        body: corpo ? JSON.stringify(corpo) : undefined,
      });
    const novo = { name: 'Brownie', description: 'Muito chocolate', price: 12.9, categories: ['classicos', 'recheados'], options: [{ name: 'Nutella', extraPrice: 3, images: ['https://x/n.jpg'] }], image: 'https://x/y.jpg' };
    assert.equal((await req('POST', '/api/admin/produtos', novo, false)).status, 401);
    assert.equal((await req('POST', '/api/admin/produtos', { ...novo, price: 0 })).status, 400);
    const criado = await req('POST', '/api/admin/produtos', novo);
    assert.equal(criado.status, 201);
    const { id, options } = (await criado.json()) as { id: string; options: { id: string; extraPrice: number }[] };
    assert.equal(options[0]?.extraPrice, 3);
    assert.ok(options[0]?.id);
    assert.equal((await req('POST', '/api/admin/produtos', { ...novo, categories: ['x'] })).status, 400);
    assert.equal((await req('POST', '/api/admin/produtos', { ...novo, categories: ['embalagem', 'kits'] })).status, 400);
    const emb = await req('POST', '/api/admin/produtos', { ...novo, categories: ['embalagem'], status: 'disponivel' });
    assert.equal(emb.status, 201);
    const editado = await req('PUT', `/api/admin/produtos/${id}`, { status: 'esgotado' });
    assert.equal(((await editado.json()) as { status: string }).status, 'esgotado');
    const catalogo = async () => ((await (await req('GET', '/api/catalogo', undefined, false)).json()) as { produtos: unknown[] }).produtos.length;
    assert.equal(await catalogo(), 1); // a embalagem não aparece no catálogo público
    await req('PUT', `/api/admin/produtos/${id}`, { status: 'rascunho' });
    assert.equal(await catalogo(), 0);
    assert.equal((await req('GET', `/api/produtos/${id}`, undefined, false)).status, 404);
    assert.equal((await req('PUT', '/api/admin/loja', { isOpen: true }, false)).status, 401);
    assert.equal((await req('DELETE', `/api/admin/produtos/${id}`)).status, 204);
    assert.equal((await req('GET', `/api/admin/produtos/${id}`)).status, 404);
  } finally {
    await app.fechar();
  }
});
