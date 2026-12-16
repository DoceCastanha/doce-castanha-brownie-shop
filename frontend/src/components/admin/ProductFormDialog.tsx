import { zodResolver } from "@hookform/resolvers/zod";
import { ImageUp, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { brandButton } from "@/components/brand/BrandButton";
import { ChoiceGroup, Field, SelectInput, TextArea, TextInput } from "@/components/brand/Field";
import { toast } from "sonner";
import { enviarImagem } from "@/lib/auth-client";
import { OptionsEditor } from "@/components/admin/OptionsEditor";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ALL_CATEGORIES } from "@/data/products";
import { productFormSchema, type ProductFormValues } from "@/data/productForm";
import type { Product, ProductOption } from "@/data/types";

const EMPTY: ProductFormValues = { name: "", description: "", price: "", categories: ["classicos"], image: "", status: "disponivel" };

export function ProductFormDialog({ open, onOpenChange, product, onSubmit }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  product: Product | null;
  onSubmit: (v: ProductFormValues, options: ProductOption[]) => Promise<void>;
}) {
  const { register, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: EMPTY,
  });
  useEffect(() => {
    if (open) reset(product ? { name: product.name, description: product.description, price: product.price.toFixed(2).replace(".", ","), categories: product.categories, image: product.image, status: product.status } : EMPTY);
    setOptions(product?.options ?? []);
  }, [open, product, reset]);

  const image = watch("image");
  const categories = watch("categories");
  const [options, setOptions] = useState<ProductOption[]>([]);
  const submit = (v: ProductFormValues) => {
    if (options.some((o) => !o.name.trim())) { toast.error("Dê um nome a todas as opções."); return Promise.resolve(); }
    return onSubmit(v, options);
  };
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const onFile = async (file?: File) => {
    if (!file) return;
    setSending(true);
    try { setValue("image", await enviarImagem(file), { shouldValidate: true }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível enviar a imagem"); }
    finally { setSending(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  const status = watch("status");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-none border-2 border-primary bg-background sm:max-w-2xl">
        <DialogTitle className="font-display text-2xl uppercase text-primary">{product ? "Editar produto" : "Novo produto"}</DialogTitle>
        <DialogDescription>Campos obrigatórios estão marcados com *.</DialogDescription>
        <form onSubmit={handleSubmit(submit)} noValidate className="mt-2 grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)]">
          <div>
            <div className="aspect-square overflow-hidden border-2 border-primary bg-muted">
              {image ? <img src={image} alt="Pré-visualização" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-sm text-muted-foreground">Sem imagem</div>}
            </div>
          </div>
          <div className="space-y-4">
            <Field label="Nome *" error={errors.name?.message}><TextInput {...register("name")} /></Field>
            <div className="grid gap-4">
              <Field label="Preço (R$) *" error={errors.price?.message}><TextInput {...register("price")} inputMode="decimal" placeholder="12,90" /></Field>
              <Field label="Categorias *" error={errors.categories?.message}>
                <div className="flex flex-wrap gap-2">
                  {ALL_CATEGORIES.map((c) => {
                    const on = categories.includes(c.value);
                    return (
                      <button key={c.value} type="button" aria-pressed={on} onClick={() => setValue("categories", c.value === "embalagem" ? (on ? [] : ["embalagem"]) : on ? categories.filter((x) => x !== c.value) : [...categories.filter((x) => x !== "embalagem"), c.value], { shouldValidate: true })}
                        className={`border-2 border-primary px-3 py-2 text-sm font-bold uppercase ${on ? "bg-primary text-primary-foreground" : "bg-white text-primary"}`}>{c.label}</button>
                    );
                  })}
                </div>
              </Field>
            </div>
            <Field label="Descrição *" error={errors.description?.message}><TextArea {...register("description")} /></Field>
            <Field label="Imagem *" error={errors.image?.message} hint="Envie uma foto do computador ou cole um link (https).">
              <TextInput value={image} onChange={(e) => setValue("image", e.target.value, { shouldValidate: true })} placeholder="https://…" />
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={(e) => void onFile(e.target.files?.[0])} />
              <button type="button" disabled={sending} onClick={() => fileRef.current?.click()} className={brandButton({ variant: "cream", size: "sm", className: "mt-3" })}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />} {sending ? "Enviando…" : "Enviar do computador"}
              </button>
            </Field>
            <div>
              <span className="mb-1.5 block font-display text-xs uppercase text-primary">Disponibilidade</span>
              <ChoiceGroup label="Disponibilidade" value={status} onChange={(v) => setValue("status", v)} options={[{ value: "disponivel", label: "Disponível" }, { value: "esgotado", label: "Esgotado" }, { value: "rascunho", label: "Rascunho" }]} />
            </div>
          </div>
          <div className="sm:col-span-2">{categories.includes("embalagem") ? <p className="border-2 border-dashed border-primary bg-white px-4 py-3 text-sm text-primary">Embalagem é de uso interno: não aparece na loja e o estoque é ajustado à mão na aba Estoque.</p> : <OptionsEditor value={options} onChange={setOptions} />}</div>
          <div className="flex flex-wrap justify-end gap-3 sm:col-span-2">
            <button type="button" className={brandButton({ variant: "cream" })} onClick={() => onOpenChange(false)}>Cancelar</button>
            <button type="submit" disabled={isSubmitting} className={brandButton()}>{isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}{product ? "Salvar alterações" : "Cadastrar produto"}</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
