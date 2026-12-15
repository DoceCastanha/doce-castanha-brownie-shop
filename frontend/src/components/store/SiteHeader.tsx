import { Link } from "@tanstack/react-router";
import { Menu, ShoppingBag, X } from "lucide-react";
import { useState } from "react";
import { Lights } from "@/components/brand/Christmas";
import { Logo } from "@/components/brand/Logo";
import { useCart } from "@/store/cart";

const NAV = [
  { to: "/", label: "Início", hash: "" },
  { to: "/", label: "Produtos", hash: "produtos" },
  { to: "/", label: "Contato", hash: "contato" },
] as const;

export function SiteHeader() {
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b-2 border-primary bg-background">
      <Lights className="-mb-3" />
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
        <Link to="/" aria-label="Doce Castanha — início"><Logo className="h-14 sm:h-[4.5rem]" /></Link>
        <nav className="hidden items-center gap-8 md:flex" aria-label="Principal">
          {NAV.map((n) => (
            <Link key={n.label} to={n.to} {...(n.hash ? { hash: n.hash } : {})} className="font-display text-sm uppercase text-primary underline-offset-8 hover:underline">{n.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link to="/pedido/$id" params={{ id: "meus" }} className="text-sm font-bold text-primary underline">Meus pedidos</Link>
          <Link to="/carrinho" aria-label={`Carrinho com ${count} itens`} className="relative grid h-11 w-11 place-items-center border-2 border-primary bg-white text-primary shadow-block transition-transform hover:-translate-y-0.5">
            <ShoppingBag className="h-5 w-5" />
            <span data-testid="cart-count" className="absolute -right-2.5 -top-2.5 grid h-6 min-w-6 place-items-center rounded-full border-2 border-primary bg-secondary px-1 text-xs font-bold text-secondary-foreground">{count}</span>
          </Link>
          <button type="button" className="grid h-11 w-11 place-items-center text-primary md:hidden" aria-label="Abrir menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t-2 border-primary bg-primary md:hidden" aria-label="Menu móvel">
          {NAV.map((n) => (
            <Link key={n.label} to={n.to} {...(n.hash ? { hash: n.hash } : {})} onClick={() => setOpen(false)} className="block border-b border-sidebar-border px-6 py-4 font-display text-2xl uppercase text-primary-foreground">{n.label}</Link>
          ))}
        </nav>
      )}
    </header>
  );
}
