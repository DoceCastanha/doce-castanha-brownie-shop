import type { Produto } from '../resources/produtos';
import { StorageError } from '../utils/errors';
import type { Collection } from './storage';

export const supabaseFaltando = () => ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'].filter((v) => !process.env[v]?.trim());
export const supabaseAtivo = () => supabaseFaltando().length === 0;

/** Chamada à Data API (PostgREST) com a chave secreta. Só o backend usa. */
export async function rest<T>(caminho: string, metodo = 'GET', corpo?: unknown, prefer = 'return=representation'): Promise<T> {
  const key = process.env.SUPABASE_SECRET_KEY ?? '';
  const res = await fetch(`${(process.env.SUPABASE_URL ?? '').replace(/\/+$/, '')}/rest/v1/${caminho}`, {
    method: metodo,
    headers: {
      apikey: key,
      ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }),
      'Content-Type': 'application/json',
      Prefer: prefer,
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(15_000),
  }).catch((e: Error) => {
    throw new StorageError(`Supabase inacessível: ${e.message}`);
  });
  if (!res.ok) throw new StorageError(`Supabase ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const texto = await res.text();
  return (texto ? JSON.parse(texto) : null) as T;
}

const COLUNAS = 'select=id,name,description,price,categories,image,gallery,status,options,stock';

/** Mesmo contrato da Collection em JSON, para o CRUD genérico não mudar. */
export function produtosNoSupabase(): Collection<Produto> {
  const um = async (id: string) => (await rest<Produto[]>(`produtos?id=eq.${encodeURIComponent(id)}&${COLUNAS}`))[0] ?? null;
  return {
    descricao: 'Supabase (produtos)',
    list: () => rest<Produto[]>(`produtos?${COLUNAS}&order=criado_em,id`),
    get: um,
    create: async (input) => (await rest<Produto[]>(`produtos?${COLUNAS}`, 'POST', input))[0]!,
    update: async (id, patch) => {
      const before = await um(id);
      if (!before) return null;
      const [after] = await rest<Produto[]>(`produtos?id=eq.${encodeURIComponent(id)}&${COLUNAS}`, 'PATCH', patch);
      return after ? { before, after } : null;
    },
    remove: async (id) => (await rest<Produto[]>(`produtos?id=eq.${encodeURIComponent(id)}&${COLUNAS}`, 'DELETE'))[0] ?? null,
  };
}
