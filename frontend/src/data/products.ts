import type { Category, Product } from "./types";
import embalagens from "../assets/embalagem.jpg";

// Fotos temporárias (Unsplash) — substituir pelos assets oficiais da marca.
const u = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1000&q=80`;
export const PHOTOS = {
  a: u("1606313564200-e75d5e30476c"),
  b: u("1564355808539-22fda35bed7e"),
  c: u("1515037893149-de7f840978e2"),
  d: u("1612203985729-70726954388c"),
  e: u("1611329857570-f02f340e7378"),
  f: u("1624353365286-3f8d62daad51"),
  g: u("1583743089695-4b816a340f82"),
  pack: embalagens,
};

export const CATEGORIES: { value: Category; label: string }[] = [
  { value: "classicos", label: "Clássicos" },
  { value: "recheados", label: "Recheados" },
  { value: "especiais", label: "Especiais" },
  { value: "kits", label: "Kits" },
];

/** Esgotado: o produto todo ou todas as suas opções. */
export const isSoldOut = (p: { status: string; stock?: number | null | undefined; options: { status: string }[] }) =>
  p.status === "esgotado" || p.stock === 0 || (p.options.length > 0 && p.options.every((o) => o.status !== "disponivel"));

/** Com "Embalagem", que só existe no painel (nunca na loja). */
export const ALL_CATEGORIES: { value: Category; label: string }[] = [...CATEGORIES, { value: "embalagem", label: "Embalagem" }];
export const categoryLabel = (c: Category) => ALL_CATEGORIES.find((x) => x.value === c)?.label ?? c;


export const formatPrice = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
