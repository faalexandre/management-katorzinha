// Catégories issues de la liste de prix des produits déshydratés.
export const PRODUCT_CATEGORIES = [
  "Frutas desidratadas",
  "Chás e infusões",
  "Temperos e especiarias",
  "Bombons e doces",
  "Snacks e energéticos",
  "Boxes e conjuntos",
  "Mel, óleos e conservas",
  "Outros",
] as const;

/** Les produits s'achètent à l'étranger : les frais de voyage ont leur propre catégorie de dépense. */
export const TRAVEL_CATEGORY = "Viagem";

// Les achats de matières premières suivent les familles de produits ; « Viagem »
// s'ajoute avant « Outros ». Elle n'existe pas pour les produits (on ne vend pas un voyage).
export const EXPENSE_CATEGORIES = [
  "Frutas desidratadas",
  "Chás e infusões",
  "Temperos e especiarias",
  "Bombons e doces",
  "Snacks e energéticos",
  "Boxes e conjuntos",
  "Mel, óleos e conservas",
  "Viagem",
  "Outros",
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export type Expense = {
  id: string;
  productName?: string;
  amount: number;
  category: string;
  date: string;
  description: string;
  photoUrl?: string;
};

export type NewExpense = Omit<Expense, "id">;

export type Product = {
  id: string;
  name: string;
  category: ProductCategory;
  unitPrice: number;
  description: string;
  photoDataUrl?: string;
  createdAt: string;
};

export type NewProduct = Omit<Product, "id" | "createdAt">;

export type SaleItem = {
  productId: string;
  productName: string;
  category: ProductCategory;
  quantity: number;
  unitPrice: number;
};

export type Payment = {
  id: string;
  amount: number;
  date: string;
};

export type NewPayment = Omit<Payment, "id">;

export type Sale = {
  id: string;
  customerName: string;
  date: string;
  notes: string;
  items: SaleItem[];
  payments: Payment[];
};

export type NewSale = Omit<Sale, "id" | "payments"> & {
  initialPayment: number;
};

export type CustomerDebt = {
  id: string;
  customerName: string;
  amount: number;
  date: string;
  description: string;
  payments: Payment[];
};

export type NewCustomerDebt = Omit<CustomerDebt, "id" | "payments">;
