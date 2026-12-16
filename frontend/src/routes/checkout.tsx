
import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useState } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { brandButton } from "@/components/brand/BrandButton";
import { ChoiceGroup, Field, SelectInput, TextArea, TextInput } from "@/components/brand/Field";
import { StoreLayout } from "@/components/store/StoreLayout";
// import { cityLabel, DELIVERY_CITIES, deliveryFee } from "@/data/delivery";
import { EMPTY_ORDER_FORM, fmtDate, isoDate, orderFormSchema, PAYMENT_LABELS, type OrderForm } from "@/data/order";
import { formatPrice } from "@/data/products";
import { cn } from "@/lib/utils";
// import { feeLabel, formatAddress, OrderError, submitOrder } from "@/services/orderService";
import { OrderError, submitOrder } from "@/services/orderService";
import { useStoreSettings } from "@/store/settings";
import { useCart } from "@/store/cart";
import { useCatalog } from "@/store/catalog";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Finalizar pedido — Doce Castanha" },
      { name: "description", content: "Informe seus dados para concluir o pedido." },
      { property: "og:title", content: "Finalizar pedido — Doce Castanha" },
      { property: "og:description", content: "Informe seus dados para concluir o pedido." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CheckoutPage,
});

function Steps({ step }: { step: 1 | 2 }) {
  return (
    <ol className="mt-6 flex gap-2 font-display text-xs uppercase">
      {["Seus dados", "Revisão"].map((s, i) => (
        <li key={s} className={cn("border-2 border-primary px-3 py-1.5", i + 1 === step ? "bg-primary text-primary-foreground" : "bg-background text-primary")}>
          {i + 1}. {s}
        </li>
      ))}
    </ol>
  );
}

function CheckoutPage() {
  const { lines, subtotal, clear } = useCart();
  const navigate = useNavigate();
  const { refresh } = useCatalog();
  const { isOpen, ready: settingsReady } = useStoreSettings();
  const [step, setStep] = useState<1 | 2>(1);
  const [data, setData] = useState<OrderForm | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<OrderForm>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: {
      ...EMPTY_ORDER_FORM,
      method: "retirada",
    },
  });

  // Entrega desativada temporariamente.
  // const method = watch("method");
  // const city = watch("city");
  const payment = watch("payment");
  const needsChange = watch("needsChange");

  if (lines.length === 0) {
    return (
      <StoreLayout>
        <div className="mx-auto max-w-xl px-4 py-24 text-center">
          <h1 className="text-4xl uppercase text-primary">Seu carrinho está vazio</h1>
          <Link to="/" hash="produtos" className={cn(brandButton(), "mt-8")}>Ver produtos</Link>
        </div>
      </StoreLayout>
    );
  }

  const onValid: SubmitHandler<OrderForm> = (d) => {
    setData({ ...d, method: "retirada" });
    setStep(2);
    window.scrollTo({ top: 0 });
  };

  const confirm = async () => {
    if (!data) return;
    setSending(true);
    setSendError("");

    try {
      const order = await submitOrder(
        { ...data, method: "retirada" },
        lines.map((l) => ({
          productId: l.product.id,
          optionId: l.option?.id,
          name: l.name,
          unitPrice: l.unitPrice,
          quantity: l.quantity,
          total: l.total,
        }))
      );

      clear();
      void navigate({ to: "/pedido/$id", params: { id: order.id } });
    } catch (e) {
      void refresh();
      setSendError(e instanceof OrderError ? e.message : "Não conseguimos enviar seu pedido agora. Tente novamente em instantes.");
      setSending(false);
    }
  };

  const summary = (
    <aside className="h-fit border-2 border-primary bg-primary p-6 text-primary-foreground shadow-block-brown">
      <h2 className="text-2xl uppercase">Seu pedido</h2>

      <ul className="mt-5 space-y-3 text-sm">
        {lines.map((l) => (
          <li key={l.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
            <span className="min-w-0">
              {l.quantity}× {l.name} <span className="opacity-70">({formatPrice(l.unitPrice)} un.)</span>
            </span>
            <span>{formatPrice(l.total)}</span>
          </li>
        ))}
      </ul>

      <div className="checker-sm my-5 h-3.5 opacity-60" aria-hidden />

      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{formatPrice(subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Modalidade</dt>
          <dd>Retirada</dd>
        </div>
      </dl>

      <div className="mt-4 flex items-end justify-between">
        <span className="font-display uppercase">Total</span>
        <span className="font-display text-3xl">{formatPrice(subtotal)}</span>
      </div>

      {/* Entrega desativada temporariamente.
      {fee === null && method === "entrega" && city === "outra" && (
        <p className="mt-2 text-xs opacity-80">+ frete a combinar com a Doce Castanha</p>
      )}
      */}
    </aside>
  );

  return (
    <StoreLayout>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-16">
        <Link to="/carrinho" className="inline-flex items-center gap-2 font-display text-sm uppercase text-primary hover:underline">
          <ArrowLeft className="h-4 w-4" /> Voltar ao carrinho
        </Link>

        <h1 className="mt-4 text-5xl uppercase text-primary sm:text-6xl">Finalizar pedido</h1>
        <Steps step={step} />

        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
          {step === 1 ? (
            <form onSubmit={handleSubmit(onValid)} noValidate className="space-y-10">
              <fieldset className="space-y-4">
                <legend className="mb-4 text-2xl uppercase text-primary font-display">Seus dados</legend>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nome" error={errors.firstName?.message}>
                    <TextInput {...register("firstName")} autoComplete="given-name" />
                  </Field>

                  <Field label="Sobrenome" error={errors.lastName?.message}>
                    <TextInput {...register("lastName")} autoComplete="family-name" />
                  </Field>
                </div>

                <Field label="WhatsApp / telefone" error={errors.phone?.message}>
                  <TextInput {...register("phone")} type="tel" inputMode="tel" placeholder="(13) 99999-9999" autoComplete="tel" />
                </Field>
              </fieldset>

              <fieldset className="space-y-4">
                <legend className="mb-4 text-2xl uppercase text-primary font-display">Retirada</legend>

                <input type="hidden" {...register("method")} value="retirada" />

                {/* Entrega desativada temporariamente.
                <ChoiceGroup
                  label="Entrega ou retirada"
                  value={method}
                  onChange={(v) => setValue("method", v)}
                  options={[
                    { value: "entrega", label: "Entrega" },
                    { value: "retirada", label: "Retirada" },
                  ]}
                />

                {method === "entrega" && (
                  <div className="grid gap-4 sm:grid-cols-6">
                    Campos de CEP, endereço, número, complemento,
                    bairro, cidade, frete e referência.
                  </div>
                )}
                */}

                <div className="grid gap-3">
                  <Field
                    label="Data de retirada"
                    error={errors.pickupDate?.message}
                    hint="Depois de finalizar, a data só muda falando com a gente pelo WhatsApp."
                  >
                    <TextInput
                      type="date"
                      {...register("pickupDate")}
                      min={isoDate(0)}
                      max={isoDate(90)}
                    />
                  </Field>

                  <p className="border-2 border-dashed border-primary bg-white px-4 py-3 text-sm text-primary">
                    Combinaremos o local e o horário de retirada pelo WhatsApp.
                  </p>
                </div>
              </fieldset>

              <fieldset className="space-y-4">
                <legend className="mb-4 text-2xl uppercase text-primary font-display">Pagamento</legend>

                <ChoiceGroup
                  label="Forma de pagamento"
                  value={payment}
                  onChange={(v) => setValue("payment", v)}
                  options={(["pix", "dinheiro", "cartao"] as const).map((v) => ({
                    value: v,
                    label: PAYMENT_LABELS[v],
                  }))}
                />

                <p className="text-xs text-muted-foreground">
                  O pagamento é combinado na retirada. Nada é cobrado agora.
                </p>

                {payment === "dinheiro" && (
                  <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
                    <label className="flex items-center gap-3 text-sm text-primary">
                      <input
                        type="checkbox"
                        {...register("needsChange")}
                        className="h-5 w-5 accent-primary"
                      />
                      Vou precisar de troco
                    </label>

                    {needsChange && (
                      <Field label="Troco para quanto?" error={errors.changeFor?.message}>
                        <TextInput {...register("changeFor")} inputMode="decimal" placeholder="Ex.: 100" />
                      </Field>
                    )}
                  </div>
                )}
              </fieldset>

              <Field label="Observações (opcional)">
                <TextArea {...register("notes")} placeholder="Algum recado para o seu pedido?" />
              </Field>

              <button type="submit" className={brandButton({ size: "lg" })}>
                Revisar pedido
              </button>
            </form>
          ) : data && (
            <section className="space-y-6">
              <div className="border-2 border-primary bg-white p-6 shadow-block">
                <h2 className="text-2xl uppercase text-primary">Confira seus dados</h2>

                <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                  <Info label="Cliente" value={`${data.firstName} ${data.lastName}`} />
                  <Info label="Contato" value={data.phone} />
                  <Info label="Modalidade" value="Retirada" />

                  {/* Entrega desativada temporariamente.
                  <Info label="Entrega ou retirada" value={data.method === "entrega" ? "Entrega" : "Retirada"} />
                  {data.method === "entrega" && <Info label="Endereço" value={formatAddress(data)} />}
                  {data.method === "entrega" && data.reference && <Info label="Referência" value={data.reference} />}
                  */}

                  <Info label="Data de retirada" value={fmtDate(data.pickupDate)} />

                  <Info
                    label="Pagamento"
                    value={`${PAYMENT_LABELS[data.payment]}${data.payment === "dinheiro" ? (data.needsChange ? ` — troco para ${formatPrice(Number(data.changeFor.replace(",", ".")))}` : " — sem troco") : ""}`}
                  />

                  {data.notes && <Info label="Observações" value={data.notes} />}
                </dl>
              </div>

              {settingsReady && !isOpen && (
                <p role="alert" className="border-2 border-secondary bg-white px-4 py-3 text-sm font-bold text-secondary">
                  Os pedidos foram suspensos: a loja acabou de fechar. Você pode tentar novamente quando ela reabrir.
                </p>
              )}

              {sendError && (
                <p role="alert" className="border-2 border-destructive bg-white px-4 py-3 text-sm font-bold text-destructive">
                  {sendError}
                </p>
              )}

              <div className="flex flex-wrap gap-4">
                <button
                  type="button"
                  disabled={sending}
                  className={brandButton({ variant: "cream", size: "lg" })}
                  onClick={() => setStep(1)}
                >
                  Corrigir dados
                </button>

                <button
                  type="button"
                  disabled={sending || !isOpen}
                  className={brandButton({ size: "lg" })}
                  onClick={() => void confirm()}
                >
                  {sending ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" /> Registrando…
                    </>
                  ) : "Finalizar pedido"}
                </button>
              </div>
            </section>
          )}

          {summary}
        </div>
      </div>
    </StoreLayout>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-display text-xs uppercase text-secondary">{label}</dt>
      <dd className="mt-1 break-words text-primary">{value}</dd>
    </div>
  );
}
