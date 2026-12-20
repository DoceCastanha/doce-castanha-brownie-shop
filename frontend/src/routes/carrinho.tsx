import { createFileRoute, Link } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { brandButton } from "@/components/brand/BrandButton";
import { Mascot } from "@/components/brand/Logo";
import { QuantityControl } from "@/components/brand/QuantityControl";
import { StoreLayout } from "@/components/store/StoreLayout";
import { formatPrice } from "@/data/products";
import { cn } from "@/lib/utils";
import { useCart } from "@/store/cart";
import { useStoreSettings } from "@/store/settings";

export const Route = createFileRoute("/carrinho")({
  head: () => ({
    meta: [
      { title: "Carrinho — Doce Castanha" },
      { name: "description", content: "Revise os brownies do seu pedido." },
      { property: "og:title", content: "Carrinho — Doce Castanha" },
      { property: "og:description", content: "Revise os brownies do seu pedido." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { lines, subtotal, setQty, remove, remaining } = useCart();
  const shipping = 0;
  const { isOpen } = useStoreSettings();

  return (
    <StoreLayout>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-16">
        <h1 className="text-5xl uppercase text-primary sm:text-7xl">Seu carrinho</h1>
        {lines.length === 0 ? (
          <div className="mt-10 grid items-center gap-8 border-2 border-primary bg-white p-8 shadow-block md:grid-cols-[auto_1fr]">
            <Mascot className="mx-auto h-40 w-40" />
            <div>
              <h2 className="text-3xl uppercase text-primary">Seu carrinho está vazio</h2>
              <p className="mt-2 text-muted-foreground">Seu carrinho ainda não tem nenhum brownie. Que tal escolher um sabor pra começar?</p>
              <Link to="/" hash="produtos" className={cn(brandButton(), "mt-6")}>Ver produtos</Link>
            </div>
          </div>
        ) : (
          <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
            <ul className="divide-y-2 divide-primary border-2 border-primary bg-white">
              {lines.map(({ key, product, option, name, unitPrice, quantity, total }) => (
                <li key={key} className="grid grid-cols-[80px_minmax(0,1fr)] gap-4 p-4 sm:grid-cols-[110px_minmax(0,1fr)_auto] sm:items-center">
                  <img src={option?.images[0] ?? product.image} alt={name} className="aspect-square w-full border-2 border-primary object-cover" />
                  <div className="min-w-0">
                    <Link to="/produto/$id" params={{ id: product.id }} className="font-display text-lg uppercase text-primary hover:underline">{name}</Link>
                    <p className="text-sm text-muted-foreground">{formatPrice(unitPrice)} / un.</p>
                    <div className="mt-3 flex items-center gap-3">
                      <QuantityControl value={quantity} max={quantity + remaining(product.id)} onChange={(v) => setQty(key, v)} />
                      {product.stock != null && remaining(product.id) === 0 && <span className="text-xs font-bold text-secondary">Máximo disponível</span>}
                      <button type="button" onClick={() => remove(key)} aria-label={`Remover ${name}`} className="grid h-11 w-11 place-items-center border-2 border-transparent text-secondary hover:border-secondary">
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                  <p className="col-span-2 text-right font-display text-xl text-primary sm:col-span-1">{formatPrice(total)}</p>
                </li>
              ))}
            </ul>
            <aside className="h-fit border-2 border-primary bg-primary p-6 text-primary-foreground shadow-block-brown">
              <h2 className="text-2xl uppercase">Resumo</h2>
              <dl className="mt-6 space-y-3 text-sm">
                <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
                <div className="flex justify-between"><dt>Entrega</dt><dd>Calculada no próximo passo</dd></div>
              </dl>
              <div className="checker-sm my-5 h-3.5 opacity-60" aria-hidden />
              <div className="flex items-end justify-between"><span className="font-display uppercase">Total</span><span className="font-display text-3xl">{formatPrice(subtotal + shipping)}</span></div>
              {isOpen ? (
                <Link to="/checkout" className={cn(brandButton({ variant: "brown", size: "lg" }), "mt-6 w-full border-background")}>Prosseguir com o pedido</Link>
              ) : (
                <button type="button" disabled className={cn(brandButton({ variant: "brown", size: "lg" }), "mt-6 w-full border-background")}>Loja fechada no momento</button>
              )}
              <Link to="/" hash="produtos" className={cn(brandButton({ variant: "cream" }), "mt-4 w-full")}>Continuar comprando</Link>
            </aside>
          </div>
        )}
      </div>
    </StoreLayout>
  );
}
