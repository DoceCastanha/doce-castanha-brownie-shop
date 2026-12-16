import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { brandButton } from "@/components/brand/BrandButton";
import type { Product } from "@/data/types";
import { chamar } from "@/lib/auth-client";
import { useAdminProducts } from "@/store/admin-products";

export const Route = createFileRoute("/admin/estoque")({ component: AdminStock });

const STATUS = { disponivel: "Disponível", esgotado: "Esgotado", rascunho: "Rascunho" } as const;
const btn = "grid h-10 w-10 place-items-center border-2 border-primary bg-white text-primary hover:bg-muted disabled:opacity-40";

function Row({ p, onChange }: { p: Product; onChange: (p: Product) => void }) {
  const [val, setVal] = useState(p.stock == null ? "" : String(p.stock));
  const [busy, setBusy] = useState(false);
  const packaging = p.categories.includes("embalagem");
  const send = async (body: { stock: number } | { delta: number }) => {
    setBusy(true);
    try {
      const u = await chamar<Product>(`/api/admin/estoque/${p.id}`, { method: "PUT", body: JSON.stringify(body) }, true);
      onChange(u);
      setVal(String(u.stock ?? ""));
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  };
  const n = Number(val);
  const low = p.stock != null && p.stock <= 5;
  return (
    <li className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-3 border-2 border-primary bg-white p-3 sm:grid-cols-[56px_minmax(0,1fr)_auto]">
      <img src={p.image} alt="" className="h-14 w-14 border-2 border-primary object-cover" />
      <div className="min-w-0">
        <p className="truncate font-display uppercase">{p.name}</p>
        <p className="text-xs">
          {packaging ? "Controle manual" : STATUS[p.status]} · <strong className={low ? "text-destructive" : ""}>{p.stock == null ? "estoque não definido" : `${p.stock} un.`}</strong>
        </p>
      </div>
      <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1">
        <button type="button" aria-label={`Tirar 1 de ${p.name}`} disabled={busy || !p.stock} className={btn} onClick={() => void send({ delta: -1 })}><Minus className="h-4 w-4" /></button>
        <button type="button" aria-label={`Somar 1 em ${p.name}`} disabled={busy} className={btn} onClick={() => void send({ delta: 1 })}><Plus className="h-4 w-4" /></button>
        <input aria-label={`Quantidade de ${p.name}`} inputMode="numeric" value={val} onChange={(e) => setVal(e.target.value.replace(/\D/g, ""))} className="h-10 w-20 border-2 border-primary bg-white px-2 text-center" />
        <button type="button" disabled={busy || val === "" || n === p.stock} className={brandButton({ size: "sm" })} onClick={() => void send({ stock: n })}>Definir</button>
      </div>
    </li>
  );
}

function AdminStock() {
  const { products, patch, error, ready } = useAdminProducts();
  const group = (packaging: boolean) => products.filter((p) => p.categories.includes("embalagem") === packaging);
  const section = (title: string, list: Product[], hint: string) => (
    <section className="space-y-3">
      <h2 className="text-xl uppercase">{title}</h2>
      <p className="text-sm text-muted-foreground">{hint}</p>
      {list.length === 0 ? <p className="text-sm">{ready ? "Nada cadastrado ainda." : "Carregando…"}</p> : <ul className="space-y-3">{list.map((p) => <Row key={p.id} p={p} onChange={patch} />)}</ul>}
    </section>
  );
  return (
    <div className="space-y-8 text-primary">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl uppercase">Estoque</h1>
        <Link to="/admin/produtos" search={{ novo: true }} className={brandButton({ variant: "cream", size: "sm" })}><Plus className="h-4 w-4" /> Cadastrar embalagem</Link>
      </div>
      {error && <p role="alert" className="font-bold text-destructive">{error}</p>}
      {section("Produtos", group(false), "Cada pedido desconta daqui. Chegou a zero, vira Esgotado; voltou a ter, volta a Disponível. “Não definido” = sem limite até você informar a quantidade.")}
      {section("Embalagens", group(true), "Uso interno: não aparecem na loja e não têm baixa automática. Ajuste à mão.")}
    </div>
  );
}
