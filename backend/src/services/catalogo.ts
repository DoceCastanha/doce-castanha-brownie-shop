import type { Config } from '../config/env';
import { normalizar, type Produto } from '../resources/produtos';
import { ConflictError } from '../utils/errors';
import { createStoreFor, type Collection } from './storage';

export interface Loja { isOpen: boolean; theme: string }
interface Catalogo { loja: Loja; produtos: Omit<Produto, 'stock'>[] }

/**
 * loja.json: estado da loja. catalogo.json: o que o site público lê direto do GitHub
 * (estado da loja + produtos SEM rascunhos), regerado a cada gravação.
 */
export function createCatalogo(config: Config['storage'], produtos?: Collection<Produto>) {
  const padrao: Loja = { isOpen: false, theme: 'padrao' };
  const loja = createStoreFor<Loja>(config, 'loja', padrao);
  const catalogo = createStoreFor<Catalogo>(config, 'catalogo', { loja: padrao, produtos: [] });
  let fila: Promise<unknown> = Promise.resolve();
  const emFila = <R>(fn: () => Promise<R>): Promise<R> => {
    const r = fila.then(fn);
    fila = r.catch(() => undefined);
    return r;
  };

  const montar = async (): Promise<Catalogo> => ({
    loja: (await loja.read()).data,
    // Público: sem rascunhos, sem embalagens e sem a quantidade em estoque.
    produtos: ((await produtos?.list()) ?? [])
      .map(normalizar)
      .filter((p) => p.status !== 'rascunho' && !p.categories.includes('embalagem'))
      .map(({ stock: _estoque, ...p }) => p),
  });

  const publicar = () =>
    emFila(async () => {
      for (let tentativa = 1; ; tentativa++) {
        const atual = await catalogo.read({ fresco: tentativa > 1 });
        const novo = await montar();
        if (atual.version && JSON.stringify(atual.data) === JSON.stringify(novo)) return;
        try {
          await catalogo.write(novo, atual.version, 'catalogo: publicar');
          return;
        } catch (e) {
          if (!(e instanceof ConflictError) || tentativa >= 4) throw e;
        }
      }
    });

  return {
    montar,
    publicar,
    lerLoja: async () => (await loja.read()).data,
    async salvarLoja(patch: Partial<Loja>): Promise<Loja> {
      const nova = await emFila(async () => {
        const { data, version } = await loja.read({ fresco: true });
        const proxima = { ...data, ...patch };
        await loja.write(proxima, version, 'loja: atualizar');
        return proxima;
      });
      await publicar();
      return nova;
    },
  };
}

export type CatalogoService = ReturnType<typeof createCatalogo>;

/** Republica o catálogo depois de cada gravação de produto. */
export function publicarAoGravar<T extends { id: string }>(base: Collection<T>, publicar: () => Promise<void>): Collection<T> {
  // O produto já foi salvo: falhar aqui faria o painel repetir o cadastro e duplicar.
  const depois = async <R>(r: R) => {
    await publicar().catch((e) => console.error('[catalogo] falha ao publicar:', (e as Error).message));
    return r;
  };
  return {
    ...base,
    create: async (input) => depois(await base.create(input)),
    update: async (id, patch) => depois(await base.update(id, patch)),
    remove: async (id) => depois(await base.remove(id)),
  };
}
