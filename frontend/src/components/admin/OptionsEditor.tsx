import { ArrowDown, ArrowUp, ImageUp, Loader2, Plus, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { brandButton } from "@/components/brand/BrandButton";
import { Field, SelectInput, TextArea, TextInput } from "@/components/brand/Field";
import type { ProductOption } from "@/data/types";
import { enviarImagem } from "@/lib/auth-client";

const move = <T,>(list: T[], i: number, d: number) => {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const c = [...list];
  [c[i], c[j]] = [c[j]!, c[i]!];
  return c;
};
const iconBtn = "grid h-7 w-7 place-items-center border-2 border-primary bg-white text-primary hover:bg-muted disabled:opacity-40";

/** Fotos de uma opção: enviar do computador (várias) ou colar link; a ordem vale na loja. */
function Images({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const added: string[] = [];
    try { for (const f of Array.from(files)) added.push(await enviarImagem(f)); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível enviar a imagem"); }
    onChange([...value, ...added].slice(0, 8));
    setBusy(false);
    if (ref.current) ref.current.value = "";
  };
  const addUrl = () => {
    if (!/^https?:\/\//.test(url.trim())) { toast.error("Use um link começando com http"); return; }
    onChange([...value, url.trim()].slice(0, 8));
    setUrl("");
  };
  return (
    <div>
      <span className="mb-1.5 block font-display text-xs uppercase text-primary">Fotos (a primeira é a principal · até 8)</span>
      <ul className="flex flex-wrap gap-2">
        {value.map((src, i) => (
          <li key={src + i} className="w-24 border-2 border-primary bg-white">
            <img src={src} alt={`Foto ${i + 1}`} className="aspect-square w-full object-cover" />
            <div className="flex justify-between p-1">
              <button type="button" aria-label="Mover para antes" disabled={i === 0} className={iconBtn} onClick={() => onChange(move(value, i, -1))}><ArrowUp className="h-3.5 w-3.5" /></button>
              <button type="button" aria-label="Mover para depois" disabled={i === value.length - 1} className={iconBtn} onClick={() => onChange(move(value, i, 1))}><ArrowDown className="h-3.5 w-3.5" /></button>
              <button type="button" aria-label="Remover foto" className={iconBtn} onClick={() => onChange(value.filter((_, k) => k !== i))}><X className="h-3.5 w-3.5" /></button>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap gap-2">
        <input ref={ref} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={(e) => void upload(e.target.files)} />
        <button type="button" disabled={busy || value.length >= 8} className={brandButton({ variant: "cream", size: "sm" })} onClick={() => ref.current?.click()}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />} {busy ? "Enviando…" : "Enviar fotos"}
        </button>
        <TextInput aria-label="Link da foto" placeholder="ou cole um link https" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addUrl(); } }} className="min-w-0 flex-1" />
        <button type="button" className={brandButton({ variant: "cream", size: "sm" })} onClick={addUrl}>Adicionar</button>
      </div>
    </div>
  );
}

export function OptionsEditor({ value, onChange }: { value: ProductOption[]; onChange: (v: ProductOption[]) => void }) {
  const set = (i: number, patch: Partial<ProductOption>) => onChange(value.map((o, k) => (k === i ? { ...o, ...patch } : o)));
  return (
    <div className="space-y-3 border-t-2 border-dashed border-primary pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-display text-sm uppercase text-primary">Opções do produto (sabores, recheios…)</span>
        <button type="button" className={brandButton({ variant: "cream", size: "sm" })} onClick={() => onChange([...value, { id: crypto.randomUUID(), name: "", extraPrice: 0, description: "", images: [], status: "disponivel" }])}>
          <Plus className="h-4 w-4" /> Adicionar opção
        </button>
      </div>
      {value.length === 0 && <p className="text-xs text-muted-foreground">Sem opções, o produto é vendido como está. Com opções, o cliente escolhe uma antes de comprar.</p>}
      {value.map((o, i) => (
        <div key={o.id} className="space-y-3 border-2 border-primary bg-white p-3">
          <div className="flex items-center gap-2">
            <TextInput aria-label="Nome da opção" placeholder="Ex.: Recheio de Nutella" maxLength={80} value={o.name} onChange={(e) => set(i, { name: e.target.value })} />
            <button type="button" aria-label="Subir opção" disabled={i === 0} className={iconBtn} onClick={() => onChange(move(value, i, -1))}><ArrowUp className="h-3.5 w-3.5" /></button>
            <button type="button" aria-label="Descer opção" disabled={i === value.length - 1} className={iconBtn} onClick={() => onChange(move(value, i, 1))}><ArrowDown className="h-3.5 w-3.5" /></button>
            <button type="button" aria-label="Remover opção" className={iconBtn} onClick={() => onChange(value.filter((_, k) => k !== i))}><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Preço adicional (R$)"><TextInput type="number" min={0} step="0.01" value={o.extraPrice} onChange={(e) => set(i, { extraPrice: Math.max(0, Number(e.target.value) || 0) })} /></Field>
            <Field label="Disponibilidade">
              <SelectInput value={o.status} onChange={(e) => set(i, { status: e.target.value as ProductOption["status"] })}>
                <option value="disponivel">Disponível</option>
                <option value="esgotado">Esgotado</option>
              </SelectInput>
            </Field>
          </div>
          <Field label="Descrição"><TextArea rows={2} maxLength={300} value={o.description} onChange={(e) => set(i, { description: e.target.value })} /></Field>
          <Images value={o.images} onChange={(images) => set(i, { images })} />
        </div>
      ))}
    </div>
  );
}
