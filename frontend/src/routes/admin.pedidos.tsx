import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { MessageCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { brandButton } from "@/components/brand/BrandButton";
import type { Order } from "@/data/order";
import { fmtDate } from "@/data/order";
import { ORDER_STATUSES, PAYMENT_STATUSES, paymentLabel, statusLabel } from "@/data/orderStatus";
import { customerLink } from "@/services/customerMessage";
import { formatPrice } from "@/data/products";
import { chamar } from "@/lib/auth-client";
import { buildOwnerMessage } from "@/services/orderService";

export const Route = createFileRoute("/admin/pedidos")({ component: AdminOrders });

const page = (offset: number) => chamar<Order[]>(`/api/admin/pedidos?offset=${offset}`, {}, true);

function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);
  const [del, setDel] = useState<Order | null>(null);
  const [allStep, setAllStep] = useState<0 | 1 | 2>(0);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  // Guarda (neste aparelho) de qual status o cliente já foi avisado.
  const [notified, setNotified] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem("dc:avisado") ?? "{}") as Record<string, string>; } catch { return {}; }
  });
  const markNotified = (o: Order) => setNotified((m) => {
    const next = { ...m, [o.id]: o.status ?? "" };
    localStorage.setItem("dc:avisado", JSON.stringify(next));
    return next;
  });

  /** Atualiza os mais recentes sem perder o histórico já carregado. */
  const refresh = useCallback(() => {
    page(0).then((fresh) => {
      setOrders((old) => [...fresh, ...old.filter((o) => !fresh.some((f) => f.id === o.id))]);
      if (fresh.length === 100) setMore(true);
      setError("");
    }, (e: Error) => setError(e.message));
  }, []);
  useEffect(() => { refresh(); const t = setInterval(refresh, 15_000); return () => clearInterval(t); }, [refresh]);

  const older = async () => {
    const next = await page(orders.length);
    setOrders((old) => [...old, ...next.filter((n) => !old.some((o) => o.id === n.id))]);
    setMore(next.length === 100);
  };
  const patch = async (id: string, body: Record<string, unknown>) => {
    try {
      const updated = await chamar<Order>(`/api/admin/pedidos/${id}`, { method: "PUT", body: JSON.stringify(body) }, true);
      setOrders((l) => l.map((o) => (o.id === id ? updated : o)));
      toast.success("Pedido atualizado");
    } catch (e) { toast.error((e as Error).message); }
  };
  const change = (id: string, status: string) => patch(id, { status });

  const removeOne = async () => {
    if (!del) return;
    setBusy(true);
    try {
      await chamar(`/api/admin/pedidos/${del.id}`, { method: "DELETE" }, true);
      setOrders((l) => l.filter((o) => o.id !== del.id));
      toast.success("Pedido excluído");
      setDel(null);
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  };
  const removeAll = async () => {
    setBusy(true);
    try {
      await chamar("/api/admin/pedidos", { method: "DELETE", body: JSON.stringify({ confirmacao: "excluir" }) }, true);
      setOrders([]); setMore(false); setAllStep(0); setTyped("");
      toast.success("Histórico de pedidos excluído");
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  };

  const list = orders.filter((o) => !filter || o.status === filter);
  const sold = orders.filter((o) => o.status === "concluido").reduce((s, o) => s + o.total, 0);

  return (
    <div className="space-y-4 text-primary">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl uppercase">Pedidos</h1>
        <button type="button" disabled={orders.length === 0} className={brandButton({ variant: "cream", size: "sm" })} onClick={() => setAllStep(1)}><Trash2 className="h-4 w-4" /> Excluir todos os pedidos</button>
      </div>
      <p className="text-sm">{orders.length} carregados · vendas concluídas: <strong>{formatPrice(sold)}</strong></p>
      <select aria-label="Filtrar por status" className="border-2 border-primary bg-white p-2" value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="">Todos os status</option>
        {ORDER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
      </select>
      {error && <p role="alert" className="font-bold text-destructive">{error}</p>}
      {list.map((o) => (
        <details key={o.id} className="border-2 border-primary bg-white p-4">
          <summary className="cursor-pointer font-bold">#{o.numero} · {o.customer.firstName} {o.customer.lastName} · {formatPrice(o.total)} · {ORDER_STATUSES.find((s) => s.value === o.status)?.label} · {new Date(o.createdAt).toLocaleString("pt-BR")} · {paymentLabel(o.paymentStatus)}{o.pickupDate && ` · retirada ${fmtDate(o.pickupDate)}`}{notified[o.id] !== o.status && <strong className="text-secondary"> · avisar cliente</strong>}</summary>
          <div className="mt-3">
            <a href={customerLink(o)} target="_blank" rel="noopener noreferrer" onClick={() => markNotified(o)}
              className={brandButton({ variant: notified[o.id] === o.status ? "cream" : "brown", size: "sm" })}>
              <MessageCircle className="h-4 w-4" /> {notified[o.id] === o.status ? "Avisar de novo" : "Avisar cliente"}: {statusLabel(o.status ?? "")}
            </a>
          </div>
          <pre className="my-3 whitespace-pre-wrap font-sans text-sm">{buildOwnerMessage(o).replaceAll("*", "")}</pre>
          <div className="flex flex-wrap items-center gap-4">
          <label className="text-sm font-bold">Status{" "}
            <select className="border-2 border-primary bg-white p-2" value={o.status} onChange={(e) => void change(o.id, e.target.value)}>
              {ORDER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold">Pagamento{" "}
            <select className="border-2 border-primary bg-white p-2" value={o.paymentStatus ?? "aguardando"} onChange={(e) => void patch(o.id, { status_pagamento: e.target.value })}>
              {PAYMENT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold">Data de retirada{" "}
            <input type="date" key={o.pickupDate ?? "sem"} defaultValue={o.pickupDate ?? ""} className="border-2 border-primary bg-white p-2"
              onBlur={(e) => { const v = e.target.value || null; if (v !== (o.pickupDate ?? null)) void patch(o.id, { data_retirada: v }); }} />
          </label>
          </div>
          <button type="button" className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-destructive underline" onClick={() => setDel(o)}><Trash2 className="h-4 w-4" /> Excluir pedido</button>
        </details>
      ))}
      {more && <button type="button" className="underline" onClick={() => void older()}>Carregar mais antigos</button>}

      <Dialog open={del !== null} onOpenChange={(o) => !o && setDel(null)}>
        <DialogContent className="rounded-none border-2 border-primary bg-background shadow-block-brown sm:max-w-md">
          <DialogTitle className="font-display text-2xl uppercase text-primary">Excluir pedido?</DialogTitle>
          <DialogDescription>O pedido #{del?.numero} de {del?.customer.firstName} será apagado de forma permanente e o cliente deixará de vê-lo.</DialogDescription>
          <div className="mt-2 flex justify-end gap-3">
            <button type="button" className={brandButton({ variant: "cream" })} onClick={() => setDel(null)}>Cancelar</button>
            <button type="button" disabled={busy} className={brandButton()} onClick={() => void removeOne()}>Excluir</button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={allStep > 0} onOpenChange={(o) => { if (!o) { setAllStep(0); setTyped(""); } }}>
        <DialogContent className="rounded-none border-2 border-primary bg-background shadow-block-brown sm:max-w-md">
          {allStep === 1 ? (
            <>
              <DialogTitle className="font-display text-2xl uppercase text-primary">Excluir todo o histórico?</DialogTitle>
              <DialogDescription>Todos os pedidos serão apagados, inclusive os que ainda não foram concluídos. Essa ação não pode ser desfeita.</DialogDescription>
              <div className="mt-2 flex justify-end gap-3">
                <button type="button" className={brandButton({ variant: "cream" })} onClick={() => setAllStep(0)}>Cancelar</button>
                <button type="button" className={brandButton()} onClick={() => setAllStep(2)}>Continuar</button>
              </div>
            </>
          ) : (
            <>
              <DialogTitle className="font-display text-2xl uppercase text-primary">Confirmação final</DialogTitle>
              <DialogDescription>Para apagar tudo, digite <strong>excluir</strong> abaixo.</DialogDescription>
              <input aria-label="Digite excluir" autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} className="h-11 w-full border-2 border-primary bg-white px-3 text-primary" />
              <div className="mt-2 flex justify-end gap-3">
                <button type="button" className={brandButton({ variant: "cream" })} onClick={() => { setAllStep(0); setTyped(""); }}>Cancelar</button>
                <button type="button" disabled={busy || typed.trim().toLowerCase() !== "excluir"} className={brandButton()} onClick={() => void removeAll()}>Excluir tudo</button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
