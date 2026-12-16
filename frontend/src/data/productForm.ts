import { z } from "zod";

export const productFormSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome (mín. 2 letras)").max(80, "Máximo de 80 caracteres"),
  description: z.string().trim().min(10, "Descreva o produto (mín. 10 caracteres)").max(600, "Máximo de 600 caracteres"),
  price: z
    .string()
    .trim()
    .min(1, "Informe o preço")
    .refine((v) => /^\d+([.,]\d{1,2})?$/.test(v), "Use um número válido, ex.: 12,90")
    .refine((v) => Number(v.replace(",", ".")) > 0, "O preço precisa ser maior que zero"),
  categories: z.array(z.enum(["classicos", "recheados", "especiais", "kits", "embalagem"])).min(1, "Selecione ao menos uma categoria"),
  image: z.string().trim().min(1, "Adicione uma imagem").max(500, "Link muito longo").regex(/^https?:\/\//, "Use um link começando com http"),
  status: z.enum(["disponivel", "esgotado", "rascunho"]),
});
export type ProductFormValues = z.infer<typeof productFormSchema>;
export const parsePrice = (v: string) => Math.round(Number(v.replace(",", ".")) * 100) / 100;
