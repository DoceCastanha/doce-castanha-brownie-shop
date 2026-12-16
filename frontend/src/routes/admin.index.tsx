import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, FilePen, Package, Plus, Store, XCircle } from "lucide-react";
import { brandButton } from "@/components/brand/BrandButton";
import { StoreOpenToggle } from "@/components/admin/StoreOpenToggle";
import { CATEGORIES } from "@/data/products";
import { useAdminProducts } from "@/store/admin-products";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Visão geral — Painel Doce Castanha" }, { name: "description", content: "Resumo do catálogo." }, { property: "og:title", content: "Painel Doce Castanha" }, { property: "og:description", content: "Resumo do catálogo." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { products: all, ready, error } = useAdminProducts();
  const products = all.filter((p) => !p.categories.includes("embalagem")); // embalagem não é produto de venda
  const total = products.length;
  const count = (s: string) => products.filter((p) => p.status === s).length;
  const stats = [
    { label: "Produtos cadastrados", value: total, icon: Package, tone: "bg-white text-primary" },
    { label: "Disponíveis", value: count("disponivel"), icon: CheckCircle2, tone: "bg-primary text-primary-foreground" },
    { label: "Esgotados", value: count("esgotado"), icon: XCircle, tone: "bg-secondary text-secondary-foreground" },
    { label: "Rascunhos", value: count("rascunho"), icon: FilePen, tone: "bg-white text-primary" },
  ];
  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div>
          <p className="font-display text-xs uppercase text-secondary">Painel</p>
          <h1 className="text-4xl uppercase text-primary sm:text-5xl">Visão geral</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/admin/produtos" search={{ novo: true }} className={brandButton()}><Plus className="h-4 w-4" /> Cadastrar produto</Link>
          <Link to="/admin/produtos" className={brandButton({ variant: "cream" })}><Store className="h-4 w-4" /> Ver catálogo</Link>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={`border-2 border-primary p-5 shadow-block ${s.tone}`}>
            <s.icon className="h-6 w-6" />
            <p className="mt-4 font-display text-5xl" data-testid={`stat-${s.label}`}>{ready ? s.value : "–"}</p>
            <p className="mt-1 text-sm uppercase tracking-wide">{s.label}</p>
          </div>
        ))}
      </div>
      <StoreOpenToggle />
      {error && <p role="alert" className="border-2 border-destructive bg-white p-3 text-sm font-bold text-destructive">{error}</p>}
      <section className="border-2 border-primary bg-white p-5">
        <h2 className="text-xl uppercase text-primary">Por categoria</h2>
        <ul className="mt-4 space-y-3">
          {CATEGORIES.map((c) => {
            const n = products.filter((p) => p.categories.includes(c.value)).length;
            return (
              <li key={c.value} className="grid grid-cols-[110px_minmax(0,1fr)_32px] items-center gap-3 text-sm text-primary">
                <span>{c.label}</span>
                <span className="h-3 border border-primary bg-muted"><span className="block h-full bg-primary" style={{ width: total ? `${(n / total) * 100}%` : 0 }} /></span>
                <span className="text-right font-display">{n}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
