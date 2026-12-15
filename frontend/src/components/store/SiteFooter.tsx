import { Link } from "@tanstack/react-router";
import { CheckerStrip } from "@/components/brand/Checker";
import { Ornament, Tree } from "@/components/brand/Christmas";
import { STORE_CONFIG } from "@/config/store";
import { Logo, Mascot } from "@/components/brand/Logo";

export function SiteFooter() {
  return (
    <footer className="relative bg-primary text-primary-foreground">
      <div aria-hidden className="natal-only absolute inset-x-0 -top-10"><div className="flex justify-around px-4">
        {[0, 1, 2, 3, 4, 5].map((i) => (i % 2 ? <Ornament key={i} className="h-10 w-8 -rotate-6" /> : <Tree key={i} className="h-10 w-9" />))}
      </div></div>
      <CheckerStrip />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.3fr_1fr_1fr]">
        <div>
          <div className="inline-block brightness-0 invert-100"><Logo className="h-20" /></div>
          <p className="mt-5 font-display text-2xl uppercase leading-tight">Viva fora da receita.</p>
          <p className="mt-3 max-w-sm text-sm opacity-90">Brownies artesanais feitos em pequenas fornadas, com chocolate de verdade, castanha e atitude. Produção independente desde a primeira fornada.</p>
        </div>
        <div>
          <h4 className="font-display text-lg uppercase">Navegue</h4>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link to="/" className="hover:underline">Início</Link></li>
            <li><Link to="/" hash="produtos" className="hover:underline">Produtos</Link></li>
            <li><Link to="/carrinho" className="hover:underline">Carrinho</Link></li>
          </ul>
        </div>
        <div className="relative">
          <h4 className="font-display text-lg uppercase">A marca</h4>
          <ul className="mt-4 space-y-2 text-sm opacity-90">
            <li>Produção artesanal sob encomenda</li>
            <li>Escolha o seu próximo vício.</li>
            <li><a href={`mailto:${STORE_CONFIG.email}`} className="hover:underline">{STORE_CONFIG.email}</a></li>
            <li><a href={`https://instagram.com/${STORE_CONFIG.instagram}`} target="_blank" rel="noopener noreferrer" className="hover:underline">@{STORE_CONFIG.instagram}</a></li>
            <li><a href={`https://wa.me/${STORE_CONFIG.whatsappNumber}`} target="_blank" rel="noopener noreferrer" className="hover:underline">WhatsApp (13) 99203-8180</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-sidebar-border px-4 py-5 text-center text-xs uppercase tracking-widest opacity-80">© {new Date().getFullYear()} Doce Castanha · brownies artesanais</div>
    </footer>
  );
}
