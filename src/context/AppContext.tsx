"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  getOutstandingBalance,
  getSaleTotal,
  roundMoney,
} from "../lib/business";
import {
  CATALOG_SEED_KEY,
  CATALOG_SEED_VERSION,
  mergeCatalogProducts,
} from "../lib/catalog";
import { migrateStoredState } from "../lib/categories";
import {
  PRODUCT_CATEGORIES,
  type CustomerDebt,
  type Expense,
  type NewCustomerDebt,
  type NewExpense,
  type NewPayment,
  type NewProduct,
  type NewSale,
  type Payment,
  type Product,
  type ProductCategory,
  type Sale,
  type SaleItem,
} from "../types";

const STORAGE_KEY = "dehydrated-sales-app";
// Ordre de grandeur adapté aux prix en kwanzas (un sachet coûte ~2.000 à 4.000 Kz).
const DEFAULT_MONTHLY_BUDGET = 500_000;

type AppContextValue = {
  expenses: Expense[];
  monthlyBudget: number;
  products: Product[];
  sales: Sale[];
  customerDebts: CustomerDebt[];
  isHydrated: boolean;
  persistenceError: string | null;
  addExpense: (expense: NewExpense) => void;
  deleteExpense: (id: string) => void;
  setMonthlyBudget: (amount: number) => void;
  addProduct: (product: NewProduct) => string;
  /** Remplace les champs modifiables d'un produit (id et date de création conservés). */
  updateProduct: (id: string, product: NewProduct) => void;
  deleteProduct: (id: string) => void;
  addSale: (sale: NewSale) => string;
  addSalePayment: (saleId: string, payment: NewPayment) => void;
  addCustomerDebt: (debt: NewCustomerDebt) => string;
  addCustomerDebtPayment: (debtId: string, payment: NewPayment) => void;
  deleteCustomerDebt: (id: string) => void;
  /** Remplace TOUTES les données par celles d'une sauvegarde (lève une Error si le format est invalide). */
  importData: (data: unknown) => void;
};

export type StoredState = {
  expenses: Expense[];
  monthlyBudget: number;
  products?: Product[];
  sales?: Sale[];
  customerDebts?: CustomerDebt[];
};

type PersistedState = {
  expenses: Expense[];
  monthlyBudget: number;
  products: Product[];
  sales: Sale[];
  customerDebts: CustomerDebt[];
};

const AppContext = createContext<AppContextValue | undefined>(undefined);

function isCatalogSeeded(): boolean {
  try {
    return window.localStorage.getItem(CATALOG_SEED_KEY) === CATALOG_SEED_VERSION;
  } catch {
    return false;
  }
}

function markCatalogSeeded(): void {
  try {
    window.localStorage.setItem(CATALOG_SEED_KEY, CATALOG_SEED_VERSION);
  } catch {
    // Sans stockage disponible, le catalogue sera simplement proposé à nouveau.
  }
}

function isExpense(value: unknown): value is Expense {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const expense = value as Record<string, unknown>;

  return (
    typeof expense.id === "string" &&
    (expense.productName === undefined ||
      typeof expense.productName === "string") &&
    typeof expense.amount === "number" &&
    Number.isFinite(expense.amount) &&
    typeof expense.category === "string" &&
    typeof expense.date === "string" &&
    typeof expense.description === "string" &&
    (expense.photoUrl === undefined || typeof expense.photoUrl === "string")
  );
}

function isProduct(value: unknown): value is Product {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const product = value as Record<string, unknown>;

  return (
    typeof product.id === "string" &&
    typeof product.name === "string" &&
    isProductCategory(product.category) &&
    typeof product.unitPrice === "number" &&
    Number.isFinite(product.unitPrice) &&
    product.unitPrice > 0 &&
    typeof product.description === "string" &&
    (product.photoDataUrl === undefined ||
      typeof product.photoDataUrl === "string") &&
    typeof product.createdAt === "string"
  );
}

function isProductCategory(value: unknown): value is ProductCategory {
  return PRODUCT_CATEGORIES.some((category) => category === value);
}

function isPayment(value: unknown): value is Payment {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const payment = value as Record<string, unknown>;

  return (
    typeof payment.id === "string" &&
    typeof payment.amount === "number" &&
    Number.isFinite(payment.amount) &&
    payment.amount > 0 &&
    typeof payment.date === "string"
  );
}

function isSaleItem(value: unknown): value is SaleItem {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const item = value as Record<string, unknown>;

  return (
    typeof item.productId === "string" &&
    typeof item.productName === "string" &&
    isProductCategory(item.category) &&
    typeof item.quantity === "number" &&
    Number.isInteger(item.quantity) &&
    item.quantity > 0 &&
    typeof item.unitPrice === "number" &&
    Number.isFinite(item.unitPrice) &&
    item.unitPrice > 0
  );
}

function isSale(value: unknown): value is Sale {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const sale = value as Record<string, unknown>;

  return (
    typeof sale.id === "string" &&
    typeof sale.customerName === "string" &&
    typeof sale.date === "string" &&
    typeof sale.notes === "string" &&
    Array.isArray(sale.items) &&
    sale.items.length > 0 &&
    sale.items.every(isSaleItem) &&
    Array.isArray(sale.payments) &&
    sale.payments.every(isPayment)
  );
}

function isCustomerDebt(value: unknown): value is CustomerDebt {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const debt = value as Record<string, unknown>;

  return (
    typeof debt.id === "string" &&
    typeof debt.customerName === "string" &&
    typeof debt.amount === "number" &&
    Number.isFinite(debt.amount) &&
    debt.amount > 0 &&
    typeof debt.date === "string" &&
    typeof debt.description === "string" &&
    Array.isArray(debt.payments) &&
    debt.payments.every(isPayment)
  );
}

export function isStoredState(value: unknown): value is StoredState {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const state = value as Record<string, unknown>;

  return (
    Array.isArray(state.expenses) &&
    state.expenses.every(isExpense) &&
    typeof state.monthlyBudget === "number" &&
    Number.isFinite(state.monthlyBudget) &&
    state.monthlyBudget >= 0 &&
    (state.products === undefined ||
      (Array.isArray(state.products) && state.products.every(isProduct))) &&
    (state.sales === undefined ||
      (Array.isArray(state.sales) && state.sales.every(isSale))) &&
    (state.customerDebts === undefined ||
      (Array.isArray(state.customerDebts) &&
        state.customerDebts.every(isCustomerDebt)))
  );
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [monthlyBudget, setMonthlyBudgetState] = useState(
    DEFAULT_MONTHLY_BUDGET,
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [customerDebts, setCustomerDebts] = useState<CustomerDebt[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [persistenceError, setPersistenceError] = useState<string | null>(null);
  const [canPersist, setCanPersist] = useState(false);
  // Vrai tant que le catalogue de départ n'a pas été enregistré : le drapeau
  // « déjà chargé » n'est posé qu'après une sauvegarde réussie.
  const catalogSeedPending = useRef(false);

  useEffect(() => {
    let loadedStateIsValid = true;
    let loadedProducts: Product[] = [];

    try {
      const storedState = window.localStorage.getItem(STORAGE_KEY);

      if (storedState !== null) {
        const parsedState: unknown = migrateStoredState(
          JSON.parse(storedState),
        );

        if (isStoredState(parsedState)) {
          setExpenses(parsedState.expenses);
          setMonthlyBudgetState(parsedState.monthlyBudget);
          loadedProducts = parsedState.products ?? [];
          setProducts(loadedProducts);
          setSales(parsedState.sales ?? []);
          setCustomerDebts(parsedState.customerDebts ?? []);
        } else {
          console.error(
            `Invalid data found in localStorage key "${STORAGE_KEY}". Using default app state.`,
          );
          loadedStateIsValid = false;
          setPersistenceError(
            "Os dados salvos neste dispositivo são inválidos. Eles foram preservados; alterações não serão salvas até resolver o problema.",
          );
        }
      }

      // Catalogue de départ (liste de prix) : chargé une fois, sans écraser les
      // produits ni les prix déjà présents.
      if (loadedStateIsValid && !isCatalogSeeded()) {
        setProducts(mergeCatalogProducts(loadedProducts));
        catalogSeedPending.current = true;
      }
    } catch (error) {
      console.error("Could not load app state from localStorage.", error);
      loadedStateIsValid = false;
      setPersistenceError(
        "Não foi possível carregar os dados salvos neste dispositivo. O conteúdo existente foi preservado; alterações não serão salvas até resolver o problema.",
      );
    } finally {
      setCanPersist(loadedStateIsValid);
      setIsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!isHydrated || !canPersist) {
      return;
    }

    try {
      const state: PersistedState = {
        expenses,
        monthlyBudget,
        products,
        sales,
        customerDebts,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (catalogSeedPending.current) {
        markCatalogSeeded();
        catalogSeedPending.current = false;
      }
      setPersistenceError(null);
    } catch (error) {
      console.error("Could not save app state to localStorage.", error);
      setPersistenceError(
        "Não foi possível salvar as alterações neste dispositivo. Verifique o espaço disponível e as permissões do navegador.",
      );
    }
  }, [
    canPersist,
    customerDebts,
    expenses,
    isHydrated,
    monthlyBudget,
    products,
    sales,
  ]);

  const addExpense = useCallback((expense: NewExpense) => {
    setExpenses((currentExpenses) => [
      ...currentExpenses,
      { ...expense, id: crypto.randomUUID() },
    ]);
  }, []);

  const deleteExpense = useCallback((id: string) => {
    setExpenses((currentExpenses) =>
      currentExpenses.filter((expense) => expense.id !== id),
    );
  }, []);

  const setMonthlyBudget = useCallback((amount: number) => {
    if (!Number.isFinite(amount) || amount < 0) {
      throw new RangeError("Monthly budget must be a non-negative number.");
    }

    setMonthlyBudgetState(amount);
  }, []);

  const addProduct = useCallback((product: NewProduct) => {
    if (
      !product.name.trim() ||
      !Number.isFinite(product.unitPrice) ||
      product.unitPrice <= 0
    ) {
      throw new RangeError("Informe o nome do produto e um preço maior que zero.");
    }

    const id = crypto.randomUUID();
    setProducts((currentProducts) => [
      ...currentProducts,
      {
        ...product,
        name: product.name.trim(),
        description: product.description.trim(),
        id,
        createdAt: new Date().toISOString(),
      },
    ]);

    return id;
  }, []);

  const updateProduct = useCallback((id: string, product: NewProduct) => {
    if (
      !product.name.trim() ||
      !Number.isFinite(product.unitPrice) ||
      product.unitPrice <= 0
    ) {
      throw new RangeError("Informe o nome do produto e um preço maior que zero.");
    }

    // Les ventes déjà enregistrées gardent leur copie (nom, prix) : modifier le
    // catalogue ne réécrit jamais l'historique.
    setProducts((currentProducts) =>
      currentProducts.map((current) => {
        if (current.id !== id) {
          return current;
        }

        const { photoDataUrl: _previousPhoto, ...withoutPhoto } = current;

        return {
          ...withoutPhoto,
          name: product.name.trim(),
          category: product.category,
          unitPrice: product.unitPrice,
          description: product.description.trim(),
          ...(product.photoDataUrl ? { photoDataUrl: product.photoDataUrl } : {}),
        };
      }),
    );
  }, []);

  const deleteProduct = useCallback((id: string) => {
    setProducts((currentProducts) =>
      currentProducts.filter((product) => product.id !== id),
    );
  }, []);

  const addSale = useCallback(
    (sale: NewSale) => {
      if (sale.items.length === 0) {
        throw new RangeError("Adicione pelo menos um produto à venda.");
      }

      if (
        sale.items.some(
          (item) => !products.some((product) => product.id === item.productId),
        )
      ) {
        throw new Error(
          "Um produto selecionado não está mais disponível. Atualize a página e tente novamente.",
        );
      }

      const total = getSaleTotal(sale.items);
      const initialPayment = roundMoney(sale.initialPayment);

      if (
        !Number.isFinite(total) ||
        total <= 0 ||
        !Number.isFinite(initialPayment) ||
        initialPayment < 0 ||
        initialPayment > total
      ) {
        throw new RangeError("Confira o total da venda e o valor recebido.");
      }

      const customerName = sale.customerName.trim();
      if (initialPayment < total && !customerName) {
        throw new Error(
          "Informe o cliente para registrar uma venda com saldo pendente.",
        );
      }

      const id = crypto.randomUUID();
      const payments =
        initialPayment > 0
          ? [{ id: crypto.randomUUID(), amount: initialPayment, date: sale.date }]
          : [];

      setSales((currentSales) => [
        ...currentSales,
        {
          ...sale,
          id,
          customerName,
          notes: sale.notes.trim(),
          payments,
        },
      ]);

      return id;
    },
    [products],
  );

  const addSalePayment = useCallback(
    (saleId: string, payment: NewPayment) => {
      const sale = sales.find((item) => item.id === saleId);

      if (!sale) {
        throw new Error("Venda não encontrada.");
      }

      const amount = roundMoney(payment.amount);
      const outstanding = getOutstandingBalance(
        getSaleTotal(sale.items),
        sale.payments,
      );

      if (!Number.isFinite(amount) || amount <= 0 || amount > outstanding) {
        throw new RangeError(
          "O pagamento deve ser maior que zero e não pode superar o saldo.",
        );
      }

      setSales((currentSales) =>
        currentSales.map((item) =>
          item.id === saleId
            ? {
                ...item,
                payments: [
                  ...item.payments,
                  { ...payment, amount, id: crypto.randomUUID() },
                ],
              }
            : item,
        ),
      );
    },
    [sales],
  );

  const addCustomerDebt = useCallback((debt: NewCustomerDebt) => {
    if (
      !debt.customerName.trim() ||
      !Number.isFinite(debt.amount) ||
      debt.amount <= 0
    ) {
      throw new RangeError(
        "Informe o nome do cliente e um saldo maior que zero.",
      );
    }

    const id = crypto.randomUUID();
    setCustomerDebts((currentDebts) => [
      ...currentDebts,
      {
        ...debt,
        id,
        customerName: debt.customerName.trim(),
        description: debt.description.trim(),
        payments: [],
      },
    ]);

    return id;
  }, []);

  const addCustomerDebtPayment = useCallback(
    (debtId: string, payment: NewPayment) => {
      const debt = customerDebts.find((item) => item.id === debtId);

      if (!debt) {
        throw new Error("Saldo do cliente não encontrado.");
      }

      const amount = roundMoney(payment.amount);
      const outstanding = getOutstandingBalance(debt.amount, debt.payments);

      if (!Number.isFinite(amount) || amount <= 0 || amount > outstanding) {
        throw new RangeError(
          "O pagamento deve ser maior que zero e não pode superar o saldo.",
        );
      }

      setCustomerDebts((currentDebts) =>
        currentDebts.map((item) =>
          item.id === debtId
            ? {
                ...item,
                payments: [
                  ...item.payments,
                  { ...payment, amount, id: crypto.randomUUID() },
                ],
              }
            : item,
        ),
      );
    },
    [customerDebts],
  );

  const deleteCustomerDebt = useCallback((id: string) => {
    setCustomerDebts((currentDebts) =>
      currentDebts.filter((debt) => debt.id !== id),
    );
  }, []);

  const importData = useCallback((rawData: unknown) => {
    const data = migrateStoredState(rawData);

    if (!isStoredState(data)) {
      throw new Error(
        "O arquivo não tem o formato de uma cópia de segurança do Katorzinha.",
      );
    }

    setExpenses(data.expenses);
    setMonthlyBudgetState(data.monthlyBudget);
    setProducts(data.products ?? []);
    setSales(data.sales ?? []);
    setCustomerDebts(data.customerDebts ?? []);
  }, []);

  const value = useMemo(
    () => ({
      expenses,
      monthlyBudget,
      products,
      sales,
      customerDebts,
      isHydrated,
      persistenceError,
      addExpense,
      deleteExpense,
      setMonthlyBudget,
      addProduct,
      updateProduct,
      deleteProduct,
      addSale,
      addSalePayment,
      addCustomerDebt,
      addCustomerDebtPayment,
      deleteCustomerDebt,
      importData,
    }),
    [
      expenses,
      monthlyBudget,
      products,
      sales,
      customerDebts,
      isHydrated,
      persistenceError,
      addExpense,
      deleteExpense,
      setMonthlyBudget,
      addProduct,
      updateProduct,
      deleteProduct,
      addSale,
      addSalePayment,
      addCustomerDebt,
      addCustomerDebtPayment,
      deleteCustomerDebt,
      importData,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);

  if (context === undefined) {
    throw new Error("useApp must be used within an AppProvider.");
  }

  return context;
}

export const useAppContext = useApp;
