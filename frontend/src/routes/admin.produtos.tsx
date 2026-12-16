import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ProductFormDialog } from "@/components/admin/ProductFormDialog";
import { brandButton } from "@/components/brand/BrandButton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { categoryLabel, formatPrice } from "@/data/products";
import { parsePrice, type ProductFormValues } from "@/data/productForm";
import type { Product } from "@/data/types";
import { cn } from "@/lib/utils";
import type { ProductOption } from "@/data/types";
import { useAdminProducts } from "@/store/admin-products";

export const Route = createFileRoute("/admin/produtos")({
  validateSearch: (s: Record<string, unknown>): { novo?: boolean } => (s["novo"] === true || s["novo"] === "true" ? { novo: true } : {}),
  head: () => ({ meta: [{ title: "Produtos — Painel Doce Castanha" }, { name: "description", content: "Gerencie o catálogo." }, { property: "og:title", content: "Produtos — Painel" }, { property: "og:description", content: "Gerencie o catálogo." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AdminProducts,
});

function AdminProducts() {
  const { novo } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { products, error, create, update, remove } = useAdminProducts();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Product | null>(null);

  useEffect(() => {
    if (novo) { setEditing(null); setFormOpen(true); void navigate({ to: ".", search: {}, replace: true }); }
  }, [novo, navigate]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? products.filter((p) => p.name.toLowerCase().includes(t) || p.categories.some((c) => categoryLabel(c).toLowerCase().includes(t))) : products;
  }, [products, q]);

  const save = async (v: ProductFormValues, options: ProductOption[]) => {
    const input = { name: v.name, description: v.description, price: parsePrice(v.price), categories: v.categories, image: v.image, status: v.status, options: v.categories.includes("embalagem") ? [] : options };
    try {
      if (editing) { await update(editing.id, input); toast.success("Produto atualizado"); }
      else { await create(input); toast.success("Produto cadastrado"); }
      setFormOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar o produto");
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try { await remove(toDelete.id); toast.success(`“${toDelete.name}” excluído`); }
    catch { toast.error("Não foi possível excluir"); }
    setToDelete(null);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div>
          <p className="font-display text-xs uppercase text-secondary">Catálogo</p>
          <h1 className="text-4xl uppercase text-primary sm:text-5xl">Produtos</h1>
        </div>
        <button type="button" className={brandButton()} onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="h-4 w-4" /> Novo produto</button>
      </div>

      <label className="flex h-11 max-w-md items-center gap-2 border-2 border-primary bg-white px-3">
        <Search className="h-4 w-4 shrink-0 text-primary" />
        <span className="sr-only">Pesquisar produtos</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar por nome ou categoria" className="min-w-0 flex-1 bg-transparent text-primary outline-hidden" />
      </label>

      {error && <p role="alert" className="border-2 border-destructive bg-white p-3 text-sm font-bold text-destructive">{error}</p>}

      {list.length === 0 ? (
        <p className="border-2 border-dashed border-primary bg-white p-8 text-center text-primary">{products.length ? "Nenhum produto encontrado." : "Nenhum produto cadastrado ainda."}</p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => (
            <li key={p.id} className="flex flex-col border-2 border-primary bg-white">
              <div className="relative h-70 border-b-2 border-primary bg-muted">
                <img src={p.image} alt={p.name} loading="lazy" className={cn("h-full w-full object-cover", p.status !== "disponivel" && "grayscale")} />
                <span className={cn("absolute left-3 top-3 px-2 py-1 font-display text-[11px] uppercase", p.status === "disponivel" ? "bg-primary text-primary-foreground" : p.status === "esgotado" ? "bg-secondary text-secondary-foreground" : "bg-white text-primary")}>{{ disponivel: "Disponível", esgotado: "Esgotado", rascunho: "Rascunho" }[p.status]}</span>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <h2 className="min-w-0 text-lg uppercase text-primary">{p.name}</h2>
                  <span className="shrink-0 font-display text-primary">{formatPrice(p.price)}</span>
                </div>
                <p className="mt-1 text-xs uppercase tracking-wide text-secondary">{p.categories.map(categoryLabel).join(" · ")}{p.options.length > 0 && ` · ${p.options.length} opções`}</p>
                <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{p.description}</p>
                <div className="mt-auto flex gap-2 pt-4">
                  <button type="button" className={brandButton({ variant: "cream", size: "sm", className: "flex-1" })} onClick={() => { setEditing(p); setFormOpen(true); }}><Pencil className="h-4 w-4" /> Editar</button>
                  <button type="button" aria-label={`Excluir ${p.name}`} className={brandButton({ variant: "brown", size: "sm" })} onClick={() => setToDelete(p)}><Trash2 className="h-4 w-4" /> Excluir</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ProductFormDialog open={formOpen} onOpenChange={setFormOpen} product={editing} onSubmit={save} />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent className="rounded-none border-2 border-primary bg-background">
          <AlertDialogTitle className="font-display text-2xl uppercase text-primary">Excluir produto?</AlertDialogTitle>
          <AlertDialogDescription>“{toDelete?.name}” será removido do catálogo da loja. Essa ação não pode ser desfeita.</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-none border-2 border-primary">Cancelar</AlertDialogCancel>
            <AlertDialogAction className="rounded-none bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => void confirmDelete()}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
