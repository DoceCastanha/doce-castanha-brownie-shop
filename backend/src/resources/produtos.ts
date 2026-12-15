import { randomUUID } from 'node:crypto';
import { defineResource } from './define';

export type Categoria = 'classicos' | 'recheados' | 'especiais' | 'kits';
const CATEGORIAS: readonly string[] = ['classicos', 'recheados', 'especiais', 'kits'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface Opcao {
  id: string;
  name: string;
  extraPrice: number;
  description: string;
  images: string[];
  status: 'disponivel' | 'esgotado';
}

/** Mesmos nomes de campo do tipo `Product` do frontend (src/data/types.ts). */
export interface Produto {
  id: string;
  name: string;
  description: string;
  price: number;
  categories: Categoria[];
  image: string;
  gallery: string[];
  status: 'disponivel' | 'esgotado' | 'rascunho';
  options: Opcao[];
}

/** Registros antigos tinham `available` e `category` (uma só). */
export function normalizar(p: Produto): Produto {
  const { available, category, ...resto } = p as Produto & { available?: boolean; category?: Categoria };
  return {
    ...resto,
    categories: p.categories?.length ? p.categories : category ? [category] : [],
    options: p.options ?? [],
    status: p.status ?? (available === false ? 'esgotado' : 'disponivel'),
  };
}

function validarCategorias(v: unknown): Categoria[] {
  if (!Array.isArray(v) || !v.length || v.some((x) => typeof x !== 'string' || !CATEGORIAS.includes(x))) throw new Error('Escolha de 1 a 4 categorias válidas.');
  return [...new Set(v)] as Categoria[];
}

function validarOpcoes(v: unknown): Opcao[] {
  if (!Array.isArray(v) || v.length > 20) throw new Error('Use no máximo 20 opções.');
  return v.map((o: Record<string, unknown>) => {
    const name = String(o?.name ?? '').trim();
    const description = String(o?.description ?? '').trim();
    const extra = o?.extraPrice ?? 0;
    const images = o?.images ?? [];
    if (!name || name.length > 80) throw new Error('Toda opção precisa de nome (até 80 caracteres).');
    if (description.length > 300) throw new Error('Descrição da opção: máximo de 300 caracteres.');
    if (typeof extra !== 'number' || !(extra >= 0) || extra > 100000) throw new Error('Preço adicional inválido.');
    if (!Array.isArray(images) || images.length > 8 || images.some((x) => typeof x !== 'string' || x.length > 500 || !/^https?:\/\//.test(x))) throw new Error('Cada opção aceita até 8 imagens (links https).');
    return { id: typeof o.id === 'string' && UUID.test(o.id) ? o.id : randomUUID(), name, extraPrice: Math.round(extra * 100) / 100, description, images: images as string[], status: o.status === 'esgotado' ? 'esgotado' : 'disponivel' } as Opcao;
  });
}

export const produtos = defineResource<Produto>({
  nome: 'produtos',
  leitura: 'admin', // o público só lê o catálogo, que não tem rascunhos
  paraApi: normalizar,
  schema: {
    name: { tipo: 'texto', max: 80, obrigatorio: true },
    description: { tipo: 'texto', max: 600, obrigatorio: true },
    price: { tipo: 'numero', min: 0.01, max: 100000, obrigatorio: true },
    categories: { tipo: 'json', validar: validarCategorias, obrigatorio: true },
    image: { tipo: 'texto', max: 500, obrigatorio: true },
    gallery: { tipo: 'lista', maxItens: 5, maxTexto: 500 },
    status: { tipo: 'enum', valores: ['disponivel', 'esgotado', 'rascunho'], padrao: 'rascunho' },
    options: { tipo: 'json', validar: validarOpcoes, padrao: [] },
  },
});
