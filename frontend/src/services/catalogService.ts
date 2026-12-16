import { STORE_CONFIG } from "@/config/store";
import type { Product } from "@/data/types";
import { isTheme, type ThemeValue } from "@/themes";

export interface Catalog { loja: { isOpen: boolean; theme: ThemeValue }; produtos: Product[] }

function sources(): [string, Record<string, string>][] {
  const { catalogRepo: repo, catalogBranch: ref, catalogPath: path, apiUrl } = STORE_CONFIG;
  if (!repo) return [[`${apiUrl}/api/catalogo`, {}]];
  return [
    // API do GitHub: dados recentes, mas limitada a 60 leituras/hora por IP.
    [`https://api.github.com/repos/${repo}/contents/${path}?ref=${ref}`, { Accept: "application/vnd.github.raw+json" }],
    // Reserva via CDN (pode atrasar alguns minutos).
    [`https://raw.githubusercontent.com/${repo}/${ref}/${path}`, {}],
  ];
}

export async function fetchCatalog(): Promise<Catalog> {
  for (const [url, headers] of sources()) {
    try {
      const res = await fetch(url, { headers, cache: "no-cache", signal: AbortSignal.timeout(8000) });
      if (!res.ok) continue;
      const c = (await res.json()) as Catalog;
      return {
        loja: { isOpen: c.loja.isOpen === true, theme: isTheme(c.loja.theme) ? c.loja.theme : "padrao" },
        produtos: c.produtos
          .filter((p) => p.status !== "rascunho" && !(p.categories ?? []).includes("embalagem"))
          .map((p) => ({ ...p, categories: p.categories ?? [], options: p.options ?? [] })),
      };
    } catch { /* tenta a próxima fonte */ }
  }
  throw new Error("Catálogo indisponível");
}
