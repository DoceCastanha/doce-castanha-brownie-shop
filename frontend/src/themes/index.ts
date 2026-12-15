// Temas da loja. Cada tema é só um conjunto de tokens CSS em src/styles.css ([data-theme="<value>"]).
// Para adicionar um tema: inclua aqui e crie o bloco de tokens correspondente.
export const THEMES = [
  { value: "padrao", label: "Padrão — Doce Castanha" },
  { value: "natal", label: "Natal" },
] as const;
export type ThemeValue = (typeof THEMES)[number]["value"];
export const isTheme = (v: unknown): v is ThemeValue => THEMES.some((t) => t.value === v);

/** Detalhes decorativos por tema (textos e, futuramente, imagens de banner). Fotos de produtos nunca mudam. */
export const THEME_DECOR: Record<ThemeValue, { badge: string; heroImage?: string; marquee?: string[] }> = {
  padrao: { badge: "100% artesanal" },
  natal: { badge: "Boas festas", marquee: ["Feliz Natal", "Brownies de Natal", "Muito chocolate", "Feito à mão", "Presente que derrete", "Viva fora da receita"] },
};
