import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarPedido } from '../src/services/pedidos';
import type { Produto } from '../src/resources/produtos';

const p = { id: 'a', name: 'Brownie', price: 12.9, status: 'disponivel' } as Produto;
const amanha = new Date(Date.now() + 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const corpo = { cliente: { firstName: 'Ana', lastName: 'Silva', phone: '13999990000', method: 'entrega', payment: 'pix', street: 'Rua A', number: '1', district: 'Centro', city: 'santos' }, itens: [{ productId: 'a', quantity: 3 }] };

test('pedido usa preço do banco, soma a taxa e recusa item esgotado ou preço antigo', () => {
  assert.equal(montarPedido(corpo, [p]).total, 46.7);
  assert.throws(() => montarPedido(corpo, [{ ...p, status: 'esgotado' }]), /disponível/);
  assert.throws(() => montarPedido({ ...corpo, totalVisto: 10 }, [p]), /preços/);
});

test('opção soma o adicional e opção esgotada ou ausente é recusada', () => {
  const com = { ...p, options: [{ id: 'o1', name: 'Nutella', extraPrice: 3, description: '', images: [], status: 'disponivel' }, { id: 'o2', name: 'Doce de leite', extraPrice: 2, description: '', images: [], status: 'esgotado' }] } as Produto;
  const pedir = (optionId?: string) => ({ ...corpo, cliente: { ...corpo.cliente, method: 'retirada' }, dataRetirada: amanha, itens: [{ productId: 'a', optionId, quantity: 1 }] });
  assert.equal(montarPedido(pedir('o1'), [com]).items[0]?.name, 'Brownie — Nutella');
  assert.equal(montarPedido(pedir('o1'), [com]).total, 15.9);
  assert.throws(() => montarPedido(pedir('o2'), [com]), /não está mais disponível/);
  assert.throws(() => montarPedido(pedir(), [com]), /Escolha uma opção/);
});

test('estoque, embalagem e data de retirada', () => {
  const com = { ...p, stock: 2 } as Produto;
  const pedir = (quantity: number, extra = {}) => ({ ...corpo, itens: [{ productId: 'a', quantity }], ...extra });
  assert.equal(montarPedido(pedir(2), [com]).consumo[0]?.quantity, 2);
  assert.throws(() => montarPedido(pedir(3), [com]), /Só temos 2/);
  assert.throws(() => montarPedido(pedir(1), [{ ...com, stock: 0 }]), /esgotado/);
  assert.throws(() => montarPedido(pedir(1), [{ ...com, categories: ['embalagem'] } as Produto]), /disponível/);
  const retirada = { cliente: { ...corpo.cliente, method: 'retirada' } };
  assert.throws(() => montarPedido(pedir(1, retirada), [com]), /data de retirada/);
  assert.equal(montarPedido(pedir(1, { ...retirada, dataRetirada: amanha }), [com]).dataRetirada, amanha);
  assert.throws(() => montarPedido(pedir(1, { ...retirada, dataRetirada: '2020-01-01' }), [com]), /data de retirada/);
});
