import { SnowCap } from "@/components/brand/Christmas";
import { Link } from "@tanstack/react-router";
import { categoryLabel, formatPrice, isSoldOut } from "@/data/products";
import type { Product } from "@/data/types";
import { cn } from "@/lib/utils";

export function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const tilt = index % 3 === 1 ? "lg:translate-y-8" : "";
  return (
    <Link to="/produto/$id" params={{ id: product.id }} className={cn("group block border-2 border-primary bg-white shadow-block transition-transform hover:-translate-y-1", tilt)}>
      <div className="relative aspect-[4/5] overflow-hidden border-b-2 border-primary bg-muted">
        <img src={product.image} alt={product.name} loading="lazy" className={cn("h-full w-full object-cover transition-transform duration-500 group-hover:scale-105", isSoldOut(product) && "grayscale")} />
        <SnowCap className="absolute inset-x-0 top-0" />
        <span className="absolute left-3 top-3 bg-background px-2 py-1 text-[11px] font-bold uppercase tracking-widest text-primary">{product.categories.map(categoryLabel).join(" · ")}</span>
        {isSoldOut(product) && (
          <span className="absolute right-[-36px] top-5 rotate-45 bg-secondary px-10 py-1 font-display text-xs uppercase text-secondary-foreground">Esgotado</span>
        )}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 p-4">
        <h3 className="min-w-0 text-lg uppercase text-primary">{product.name}</h3>
        <span className="shrink-0 bg-primary px-2 py-1 font-display text-sm text-primary-foreground">{formatPrice(product.price)}</span>
      </div>
    </Link>
  );
}
