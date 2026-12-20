import { createFileRoute, Link } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { MessageCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { brandButton } from "@/components/brand/BrandButton";
import { StoreLayout } from "@/components/store/StoreLayout";
import { STORE_CONFIG } from "@/config/store";
import type { Order } from "@/data/order";
import { statusLabel } from "@/data/orderStatus";
import { formatPrice } from "@/data/products";
import { fmtDate } from "@/data/order";
import { cancelLink, changeDateLink, feeLabel, fetchMyOrders, orderLink, savedKeys } from "@/services/orderService";
import { Mascot } from "@/components/brand/Logo";

export const Route = createFileRoute("/pedido/$id")({
  head: () => ({ meta: [{ title: "Meus pedidos — Doce Castanha" }, { name: "robots", content: "noindex" }] }),
  component: Tracking,
});

function Tracking() {
  const { id } = Route.useParams();
  const [orders, setOrders] = useState<Order[]>();
  const [error, setError] = useState("");
  const [live, setLive] = useState(false);

  const load = useCallback(() => {
    fetchMyOrders().then((o) => { setOrders(o); setError(""); }, () => setError("Sem conexão com a loja. Tentando de novo…"));
  }, []);

  useEffect(() => {
    load();
    // Tempo real pelo Supabase; a consulta periódica cobre quedas de conexão.
    const timer = setInterval(load, 30_000);
    const { realtimeUrl: url, realtimeKey: key } = STORE_CONFIG;
    const client = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
    let on = 0;
    savedKeys().forEach((k) => client?.channel(`pedido:${k}`).on("broadcast", { event: "status" }, load).subscribe((s) => {
      if (s === "SUBSCRIBED") on++;
      else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") on = Math.max(0, on - 1);
      setLive(on > 0);
    }));
    return () => { clearInterval(timer); void client?.removeAllChannels(); };
  }, [load]);

  const list = [...(orders ?? [])].sort((a) => (a.id === id ? -1 : 0));

  return (
    <StoreLayout>
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
        <div className="py-4 relative flex items-center">
        <h1 className="text-4xl uppercase text-primary">Meus pedidos</h1>
          <Mascot version="happy" className="h-28 w-28 absolute right-0" />            
        </div>
        {error && <p role="alert" className="text-sm font-bold text-destructive">{error}</p>}
        {!orders && !error && <p className="text-muted-foreground">Carregando…</p>}
        {orders?.length === 0 && <p className="text-muted-foreground">Nenhum pedido feito neste aparelho.</p>}
        {list.map((o) => (
          <article key={o.id} className="border-2 border-primary bg-white p-6 text-primary shadow-block-brown">
            <p className="text-sm text-muted-foreground">Pedido #{o.numero} · {new Date(o.createdAt).toLocaleString("pt-BR")}</p>
            <p aria-live="polite" className="mt-1 font-display text-2xl uppercase">{statusLabel(o.status ?? "")}</p>
            {o.pickupDate && <p className="mt-2 text-sm">Retirada em <strong>{fmtDate(o.pickupDate)}</strong>. Para mudar a data, <a href={changeDateLink(o)} target="_blank" rel="noopener noreferrer" className="underline">fale com a gente pelo WhatsApp</a>.</p>}
            {o.status === "cancelado" ? (
              <p className="mt-2 text-sm font-bold">Este pedido foi cancelado.</p>
            ) : o.status !== "concluido" && (
              <p className="mt-2 text-sm">O cancelamento é feito pelo WhatsApp: <a href={cancelLink(o)} target="_blank" rel="noopener noreferrer" className="underline">chame a gente para cancelar</a>.</p>
            )}
            <ol className="mt-2 text-xs text-muted-foreground">
              {o.history?.map((h) => <li key={h.em}>{new Date(h.em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} — {statusLabel(h.status)}</li>)}
            </ol>
            <ul className="mt-4 space-y-1 text-sm">{o.items.map((i) => <li key={`${i.productId}-${i.optionId ?? ""}`}>{i.quantity}× {i.name} — {formatPrice(i.total)}</li>)}</ul>
            <p className="mt-3 border-t-2 border-primary pt-3 font-display">Total {formatPrice(o.total)} <span className="text-xs">(entrega: {feeLabel(o.deliveryFee)})</span></p>
            <a href={orderLink(o)} target="_blank" rel="noopener noreferrer" className={`${brandButton({ variant: "cream" })} mt-4`}><MessageCircle className="h-5 w-5" /> Enviar no WhatsApp (opcional)</a>
          </article>
        ))}
        <Link to="/" className={brandButton()}>Voltar à loja</Link>
      </div>
    </StoreLayout>
  );
}
