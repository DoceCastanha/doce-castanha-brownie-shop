import { useEffect, useState } from "react";
import type { Product, ProductInput } from "@/data/types";
import { recurso } from "@/lib/auth-client";

const api = recurso<Product, ProductInput>("produtos");

/** Produtos do painel, vindos da API própria (a loja ainda lê do Lovable Cloud). */
export function useAdminProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.listar()
      .then((list) => { setProducts(list); setReady(true); })
      .catch((e: Error) => setError(e.message));
  }, []);

  return {
    products,
    patch: (p: Product) => setProducts((l) => l.map((x) => (x.id === p.id ? { ...x, ...p } : x))),
    ready,
    error,
    create: async (i: ProductInput) => { const p = await api.criar(i); setProducts((l) => [...l, p]); },
    update: async (id: string, i: ProductInput) => { const p = await api.atualizar(id, i); setProducts((l) => l.map((x) => (x.id === id ? p : x))); },
    remove: async (id: string) => { await api.excluir(id); setProducts((l) => l.filter((x) => x.id !== id)); },
  };
}
