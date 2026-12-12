import { zodResolver } from "@hookform/resolvers/zod";
import { ImageUp, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { brandButton } from "@/components/brand/BrandButton";
import { ChoiceGroup, Field, SelectInput, TextArea, TextInput } from "@/components/brand/Field";
import { toast } from "sonner";
import { enviarImagem } from "@/lib/auth-client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CATEGORIES } from "@/data/products";
import { productFormSchema, type ProductFormValues } from "@/data/productForm";
import type { Product } from "@/data/types";

const EMPTY: ProductFormValues = { name: "", description: "", price: "", category: "classicos", image: "", status: "disponivel" };

export function ProductFormDialog({ open, onOpenChange, product, onSubmit }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  product: Product | null;
  onSubmit: (v: ProductFormValues) => Promise<void>;
}) {
  const { register, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: EMPTY,
  });
  useEffect(() => {
    if (open) reset(product ? { name: product.name, description: product.description, price: product.price.toFixed(2).replace(".", ","), category: product.category, image: product.image, status: product.status } : EMPTY);
  }, [open, product, reset]);

  const image = watch("image");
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
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-2 grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)]">
          <div>
            <div className="aspect-square overflow-hidden border-2 border-primary bg-muted">
              {image ? <img src={image} alt="Pré-visualização" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-sm text-muted-foreground">Sem imagem</div>}
            </div>
          </div>
          <div className="space-y-4">
            <Field label="Nome *" error={errors.name?.message}><TextInput {...register("name")} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Preço (R$) *" error={errors.price?.message}><TextInput {...register("price")} inputMode="decimal" placeholder="12,90" /></Field>
              <Field label="Categoria *" error={errors.category?.message}>
                <SelectInput {...register("category")}>{CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</SelectInput>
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
          <div className="flex flex-wrap justify-end gap-3 sm:col-span-2">
            <button type="button" className={brandButton({ variant: "cream" })} onClick={() => onOpenChange(false)}>Cancelar</button>
            <button type="submit" disabled={isSubmitting} className={brandButton()}>{isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}{product ? "Salvar alterações" : "Cadastrar produto"}</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
