import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export function QuantityControl({ value, onChange, min = 1, max = 99, className }: { value: number; onChange: (v: number) => void; min?: number; max?: number; className?: string }) {
  return (
    <div className={cn("inline-flex h-11 items-stretch border-2 border-primary bg-white", className)}>
      <button type="button" aria-label="Diminuir quantidade" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} className="grid w-10 place-items-center text-primary disabled:opacity-40 hover:bg-muted disabled:opacity-40">
        <Minus className="h-4 w-4" />
      </button>
      <span aria-live="polite" className="grid w-10 place-items-center border-x-2 border-primary font-display text-lg text-primary">{value}</span>
      <button type="button" aria-label="Aumentar quantidade" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className="grid w-10 place-items-center text-primary disabled:opacity-40 hover:bg-muted">
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
