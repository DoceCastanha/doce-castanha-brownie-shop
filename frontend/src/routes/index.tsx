import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Instagram, Mail, MessageCircle, Search } from "lucide-react";
import { useMemo } from "react";
import { brandButton } from "@/components/brand/BrandButton";
import { STORE_CONFIG } from "@/config/store";
import { CandyCane, SantaHat, Snowflake, Tree } from "@/components/brand/Christmas";
import { CheckerStrip, Marquee } from "@/components/brand/Checker";
import { Mascot } from "@/components/brand/Logo";
import { ProductCard } from "@/components/store/ProductCard";
import { StoreLayout } from "@/components/store/StoreLayout";
import { CATEGORIES, PHOTOS } from "@/data/products";
import { cn } from "@/lib/utils";
import { useProducts } from "@/store/products";
import { useStoreSettings } from "@/store/settings";
import { THEME_DECOR } from "@/themes";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { q?: string; cat?: string } => {
    const out: { q?: string; cat?: string } = {};
    if (typeof search["q"] === "string" && search["q"]) out.q = search["q"];
    if (typeof search["cat"] === "string" && search["cat"]) out.cat = search["cat"];
    return out;
  },
  head: () => ({
    meta: [
      { title: "Doce Castanha — Brownies Artesanais" },
      { name: "description", content: "Brownies artesanais feitos à mão. Clássicos, recheados, especiais e kits." },
      { property: "og:title", content: "Doce Castanha — Brownies Artesanais" },
      { property: "og:description", content: "Brownies artesanais feitos à mão, com muito chocolate." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const { q = "", cat } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { products, ready } = useProducts();
  const decor = THEME_DECOR[useStoreSettings().theme];

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products.filter(
      (p) => (!cat || (p.categories as string[]).includes(cat)) && (!term || p.name.toLowerCase().includes(term) || p.description.toLowerCase().includes(term)),
    );
  }, [products, q, cat]);

  const setSearch = (next: { q?: string | undefined; cat?: string | undefined }) =>
    navigate({
      to: ".",
      search: (prev) => {
        const merged: { q?: string; cat?: string } = {};
        const q2 = "q" in next ? next.q : prev.q;
        const c2 = "cat" in next ? next.cat : prev.cat;
        if (q2) merged.q = q2;
        if (c2) merged.cat = c2;
        return merged;
      },
      replace: true,
      resetScroll: false,
    });

  return (
    <StoreLayout>
      {/* Banner */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-24 lg:pt-16">
          <div className="relative z-10">
            <span className="inline-block -rotate-2 bg-secondary px-3 py-1 font-display text-sm uppercase text-secondary-foreground">Feitos pra quem vive do próprio jeito</span>
            <div className="mt-5 text-[clamp(3rem,9vw,7.5rem)] uppercase text-primary">
              <h1>Brownie <span>+</span></h1>
                <h1 className="text-secondary whitespace-nowrap text-[clamp(2.5rem,8vw,6.5rem)]">
                  Chocolate =</h1>

<h1 className="mt-4">
  <span className="relative inline-block">

<svg
  viewBox="0 0 1000 260"
  preserveAspectRatio="none"
  className="absolute left-[-1%] top-[-33%] w-[101%] h-[170%] overflow-visible pointer-events-none z-0"
  fill="none"
  xmlns="http://www.w3.org/2000/svg"
>
  <g
    stroke="var(--scribble)"
    strokeWidth="6"
    strokeLinecap="round"
    strokeLinejoin="round"
    opacity="0.48"
  >
    <path d="M55 105 C180 25 370 12 565 23 C740 28 865 43 950 94" />

    <path d="M955 115 C940 190 740 225 500 220 C270 220 65 190 35 125" />

    <path d="M85 170 C250 245 650 245 875 170" />

    <path d="M170 80 C350 15 690 25 850 70" />

    <path d="M920 145 C895 185 850 198 810 205" />
  </g>
</svg>


    <span className="relative z-10">
      Perfeição!
    </span>
  </span>
</h1>

            </div>
            <p className="mt-6 max-w-md text-lg text-muted-foreground">Casquinha crocante, miolo macio e muito chocolate. Brownies feitos à mão, do jeito que a gente gosta de comer.</p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link to="/" hash="produtos" className={brandButton({ size: "lg" })}>Conhecer os produtos <ArrowRight className="h-5 w-5" /></Link>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-lg">
            <SantaHat className="absolute -left-7 -top-10 z-10 h-24 w-20 -rotate-6" />
            <Tree className="absolute -bottom-14 -right-4 z-10 h-20 w-20 rotate-6" />
            <div className="checker absolute -right-6 -top-6 h-40 w-40 sm:h-56 sm:w-56" aria-hidden />
            <div className="relative rotate-2 border-2 border-primary bg-white p-3 shadow-block-brown">
              <img src={decor.heroImage ?? PHOTOS.pack} alt="Brownies Doce Castanha embalados" fetchPriority="high" className="aspect-[4/5] w-full object-cover" />
            </div>
            <div className="absolute -bottom-10 -left-6 w-40 -rotate-6 border-2 border-primary bg-background p-2 shadow-block sm:w-52">
              <Mascot className="animate-ride w-full" />
            </div>
            <div className="absolute -right-3 bottom-16 grid h-24 w-24 rotate-12 place-items-center rounded-full border-2 border-primary bg-secondary text-center font-display text-xs uppercase leading-tight text-secondary-foreground">{decor.badge}</div>
          </div>
        </div>
      </section>

      <Marquee words={decor.marquee ?? ["Brownies artesanais", "Muito chocolate", "Feito à mão", "Viva fora da receita", "Escolha o seu próximo vício"]} />

      {/* Produtos */}
      <section id="produtos" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="flex items-center gap-2 font-display text-sm uppercase text-secondary"><CandyCane className="h-7 w-5" /><Snowflake className="h-6 w-6" /> O cardápio</p>
            <h2 className="mt-2 text-5xl flex flex-col uppercase text-primary sm:text-6xl max-w-[855px]"><span>Escolha o seu</span><span className="mt-2">próximo vício</span></h2>
          </div>
          <label className="flex h-12 w-full items-center gap-2 border-2 border-primary bg-white px-3 lg:w-80">
            <Search className="h-5 w-5 shrink-0 text-primary" />
            <span className="sr-only">Buscar produtos</span>
            <input value={q} onChange={(e) => setSearch({ q: e.target.value || undefined })} placeholder="Buscar brownie..." className="min-w-0 flex-1 bg-transparent text-primary outline-hidden placeholder:text-muted-foreground" />
          </label>
        </div>

        <div className="mt-8 flex flex-wrap gap-3" role="group" aria-label="Categorias">
          {[{ value: undefined, label: "Todos" }, ...CATEGORIES].map((c) => {
            const active = cat === c.value;
            return (
              <button key={c.label} type="button" aria-pressed={active} onClick={() => setSearch({ cat: c.value })}
                className={cn("border-2 border-primary px-4 py-2 font-display text-sm uppercase transition-colors", active ? "bg-primary text-primary-foreground" : "bg-background text-primary hover:bg-muted")}>
                {c.label}
              </button>
            );
          })}
        </div>

        {!ready ? (
          <p className="mt-12 text-center text-muted-foreground">Carregando o cardápio…</p>
        ) : filtered.length === 0 ? (
          <div className="mt-12 flex flex-col items-center border-2 border-dashed border-primary p-10 text-center">
            <Mascot version="404" className="h-28 w-28" />
            <p className="mt-4 font-display text-2xl uppercase text-primary">Nenhum brownie encontrado</p>
            <button type="button" onClick={() => setSearch({ q: undefined, cat: undefined })} className={cn(brandButton({ variant: "cream", size: "sm" }), "mt-5")}>Limpar filtros</button>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-8 pb-8 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
          </div>
        )}
      </section>

      {/* Como fazemos */}
      <section className="bg-secondary text-secondary-foreground">
        <h2 className="mx-auto max-w-7xl px-4 pt-14 text-4xl uppercase sm:px-6 sm:text-5xl">Viva fora da receita.</h2>
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-3">
          {[
            ["01", "Chocolate de verdade", "Nada de cobertura fracionada. Só chocolate meio amargo de qualidade."],
            ["02", "Textura no ponto", "Casquinha crocante por fora e miolo macio por dentro, em cada pedaço."],
            ["03", "Feito à mão", "Cada brownie é preparado com cuidado e embalado individualmente com o nosso selo."],
          ].map(([n, t, d]) => (
            <div key={n} className="border-l-4 border-background pl-5">
              <span className="font-display text-5xl opacity-60">{n}</span>
              <h3 className="mt-2 text-2xl uppercase">{t}</h3>
              <p className="mt-2 text-sm opacity-90">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Contato */}
      <section id="contato" className="scroll-mt-24 relative overflow-hidden">
        <CheckerStrip small />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[auto_1fr] lg:py-24">
          <Mascot className="mx-auto h-56 w-56 -rotate-6 lg:h-72 lg:w-72" />
          <div>
            <h2 className="text-5xl uppercase text-primary sm:text-6xl">Bora trocar<br />uma ideia?</h2>
            <p className="mt-4 max-w-xl text-lg text-muted-foreground">Encomendas para eventos, kits para presentear ou só pra contar qual sabor você mais gostou. Fala com a gente.</p>
            <div className="mt-8 flex flex-wrap gap-4">
              <a href={`https://instagram.com/${STORE_CONFIG.instagram}`} target="_blank" rel="noopener noreferrer" className={brandButton()}><Instagram className="h-5 w-5" /> @{STORE_CONFIG.instagram}</a>
              <a href={`https://wa.me/${STORE_CONFIG.whatsappNumber}`} target="_blank" rel="noopener noreferrer" className={brandButton({ variant: "brown" })}><MessageCircle className="h-5 w-5" /> WhatsApp</a>
              <a href={`mailto:${STORE_CONFIG.email}`} className={brandButton({ variant: "cream" })}><Mail className="h-5 w-5" /> E-mail</a>
            </div>
          </div>
        </div>
      </section>
    </StoreLayout>
  );
}
