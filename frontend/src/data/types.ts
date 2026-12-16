export type Category = "classicos" | "recheados" | "especiais" | "kits" | "embalagem";

export type ProductStatus = "disponivel" | "esgotado" | "rascunho";

export interface ProductOption {
  id: string;
  name: string;
  extraPrice: number;
  description: string;
  images: string[];
  status: "disponivel" | "esgotado";
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  categories: Category[];
  image: string;
  gallery: string[];
  status: ProductStatus;
  options: ProductOption[];
  /** Só o painel recebe a quantidade; null = ainda não definida. */
  stock?: number | null | undefined;
}

export type ProductInput = Omit<Product, "id" | "gallery"> & { gallery?: string[] };

export interface CartItem {
  productId: string;
  optionId?: string | undefined;
  quantity: number;
}
