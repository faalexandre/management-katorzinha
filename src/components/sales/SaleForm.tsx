"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { useApp } from "../../context/AppContext";
import { getLocalDateInputValue, getSaleTotal } from "../../lib/business";
import { formatCurrency } from "../../lib/formatters";
import { PRODUCT_CATEGORIES, type SaleItem } from "../../types";
import { RequiredMark, RequiredNote } from "../forms/RequiredMark";

type DraftItem = {
  id: number;
  /** Filtre de la ligne : seuls les produits de cette catégorie sont proposés (vide = tous). */
  category: string;
  productId: string;
  quantity: string;
};

function createEmptyItem(id: number): DraftItem {
  return { id, category: "", productId: "", quantity: "1" };
}

export function SaleForm() {
  const { products, addSale, isHydrated } = useApp();
  const [items, setItems] = useState<DraftItem[]>([createEmptyItem(1)]);
  const [nextItemId, setNextItemId] = useState(2);
  const [customerName, setCustomerName] = useState("");
  const [date, setDate] = useState(getLocalDateInputValue);
  const [initialPayment, setInitialPayment] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  // Clé du champ en erreur (ex. « product-2 », « payment ») ; vide = erreur générale.
  const [invalidField, setInvalidField] = useState("");
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState("");
  const errorId = useId();
  const fieldRefs = useRef<Record<string, HTMLElement | null>>({});
  const pendingFocus = useRef("");

  const saleItems = useMemo(
    () =>
      items.flatMap((item): SaleItem[] => {
        const product = products.find((entry) => entry.id === item.productId);
        const quantity = Number(item.quantity);

        if (!product || !Number.isInteger(quantity) || quantity <= 0) {
          return [];
        }

        return [
          {
            productId: product.id,
            productName: product.name,
            category: product.category,
            quantity,
            unitPrice: product.unitPrice,
          },
        ];
      }),
    [items, products],
  );
  const total = getSaleTotal(saleItems);
  const paidNow = Number(initialPayment || "0");

  // Après ajout/retrait d'une ligne, place le focus sur un champ qui existe
  // encore (sinon il tomberait sur <body> quand la ligne supprimée disparaît).
  useEffect(() => {
    if (pendingFocus.current) {
      fieldRefs.current[pendingFocus.current]?.focus();
      pendingFocus.current = "";
    }
  }, [items]);

  function clearFeedback() {
    setSaved(false);
    setError("");
    setInvalidField("");
    setNotice("");
  }

  function fail(message: string, fieldKey = "") {
    setError(message);
    setInvalidField(fieldKey);
    setSaved(false);
    if (fieldKey) {
      fieldRefs.current[fieldKey]?.focus();
    }
  }

  function fieldProps(key: string) {
    const isInvalid = invalidField === key;

    return {
      ref: (element: HTMLElement | null) => {
        fieldRefs.current[key] = element;
      },
      "aria-invalid": isInvalid ? (true as const) : undefined,
      "aria-describedby": isInvalid ? errorId : undefined,
    };
  }

  function getProductOptions(category: string) {
    return products
      .filter((product) => !category || product.category === category)
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }

  function changeItemCategory(id: number, category: string) {
    const options = getProductOptions(category);

    setItems((currentItems) =>
      currentItems.map((item) =>
        item.id !== id
          ? item
          : {
              ...item,
              category,
              // Un produit qui n'appartient plus à la catégorie choisie est retiré.
              productId: options.some((product) => product.id === item.productId)
                ? item.productId
                : "",
            },
      ),
    );
    clearFeedback();
    setNotice(
      category
        ? `${options.length} ${options.length === 1 ? "produto" : "produtos"} em ${category}.`
        : "Todos os produtos listados.",
    );
  }

  function updateItem(id: number, patch: Partial<DraftItem>) {
    setItems((currentItems) =>
      currentItems.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
    clearFeedback();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isHydrated) {
      return;
    }

    const missingProduct = items.find((item) => !item.productId);
    if (missingProduct) {
      fail("Selecione um produto em cada linha.", `product-${missingProduct.id}`);
      return;
    }

    const badQuantity = items.find(
      (item) =>
        !Number.isInteger(Number(item.quantity)) || Number(item.quantity) <= 0,
    );
    if (badQuantity) {
      fail(
        "As quantidades devem ser números inteiros maiores que zero.",
        `quantity-${badQuantity.id}`,
      );
      return;
    }

    if (saleItems.length !== items.length || total <= 0) {
      fail("Confira os produtos e as quantidades da venda.");
      return;
    }

    if (!Number.isFinite(paidNow) || paidNow < 0 || paidNow > total) {
      fail("O pagamento deve estar entre zero e o total da venda.", "payment");
      return;
    }

    if (paidNow < total && !customerName.trim()) {
      fail("Informe o cliente para registrar uma venda com saldo pendente.", "customer");
      return;
    }

    try {
      addSale({
        items: saleItems,
        customerName,
        date,
        notes,
        initialPayment: paidNow,
      });
      setItems([createEmptyItem(1)]);
      setNextItemId(2);
      setCustomerName("");
      setDate(getLocalDateInputValue());
      setInitialPayment("");
      setNotes("");
      setError("");
      setInvalidField("");
      setNotice("");
      setSaved(true);
    } catch (submitError) {
      fail(
        submitError instanceof Error
          ? submitError.message
          : "Não foi possível registrar a venda.",
      );
    }
  }

  function addItem() {
    const newId = nextItemId;

    pendingFocus.current = `product-${newId}`;
    setItems((currentItems) => [...currentItems, createEmptyItem(newId)]);
    setNextItemId(newId + 1);
    clearFeedback();
    setNotice(`Item adicionado. A venda tem ${items.length + 1} itens.`);
  }

  function removeItem(id: number) {
    const index = items.findIndex((entry) => entry.id === id);
    const neighbour = items[index - 1] ?? items[index + 1];

    if (neighbour) {
      pendingFocus.current = `product-${neighbour.id}`;
    }
    setItems((currentItems) => currentItems.filter((entry) => entry.id !== id));
    clearFeedback();
    setNotice("Item removido.");
  }

  if (!isHydrated) {
    return (
      <section className="module-panel">
        <h2>Registrar venda</h2>
        <p className="module-empty">Carregando o catálogo de produtos...</p>
      </section>
    );
  }

  if (products.length === 0) {
    return (
      <section className="module-panel">
        <h2>Registrar venda</h2>
        <p className="module-empty">
          Cadastre pelo menos um produto antes de registrar uma venda.
        </p>
        <Link className="btn btn-primary mt-4" href="/products">
          Cadastrar produto
        </Link>
      </section>
    );
  }

  return (
    <form
      className="module-panel module-form"
      onSubmit={handleSubmit}
      noValidate
    >
      <div>
        <h2>Registrar venda</h2>
        <p>Adicione os itens e informe o valor recebido agora.</p>
      </div>
      <RequiredNote />

      <div className="module-form">
        {items.map((item, index) => {
          const product = products.find(
            (entry) => entry.id === item.productId,
          );
          const lineTotal =
            product && Number(item.quantity) > 0
              ? product.unitPrice * Number(item.quantity)
              : 0;

          const productOptions = getProductOptions(item.category);

          return (
            <div className="sale-item-row" key={item.id}>
              <label className="module-field">
                <span>Categoria</span>
                <select
                  className="select select-bordered w-full"
                  value={item.category}
                  onChange={(event) =>
                    changeItemCategory(item.id, event.target.value)
                  }
                >
                  <option value="">Todas</option>
                  {PRODUCT_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              <label className="module-field">
                <span>
                  Produto
                  <RequiredMark />
                </span>
                <select
                  className="select select-bordered w-full"
                  value={item.productId}
                  onChange={(event) =>
                    updateItem(item.id, { productId: event.target.value })
                  }
                  required
                  aria-required="true"
                  {...fieldProps(`product-${item.id}`)}
                >
                  <option value="" disabled>
                    Selecione
                  </option>
                  {productOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name} · {formatCurrency(option.unitPrice)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="module-field">
                <span>
                  Quantidade
                  <RequiredMark />
                </span>
                <input
                  className="input input-bordered w-full"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  value={item.quantity}
                  onChange={(event) =>
                    updateItem(item.id, { quantity: event.target.value })
                  }
                  required
                  aria-required="true"
                  {...fieldProps(`quantity-${item.id}`)}
                />
              </label>

              <div className="module-field">
                <span>Subtotal</span>
                <div className="sale-item-total">{formatCurrency(lineTotal)}</div>
              </div>

              <button
                className="btn btn-ghost btn-sm sale-item-remove"
                type="button"
                // Commence par le texte visible (« Remover ») et numérote la ligne.
                aria-label={`Remover item ${index + 1} da venda`}
                disabled={items.length === 1}
                onClick={() => removeItem(item.id)}
              >
                Remover
              </button>
            </div>
          );
        })}
      </div>

      <div className="module-actions">
        <button className="btn btn-outline btn-sm" type="button" onClick={addItem}>
          Adicionar item
        </button>
      </div>

      <div className="module-form-grid">
        <label className="module-field">
          <span>Cliente (obrigatório se houver saldo)</span>
          <input
            className="input input-bordered w-full"
            value={customerName}
            onChange={(event) => {
              setCustomerName(event.target.value);
              clearFeedback();
            }}
            maxLength={100}
            {...fieldProps("customer")}
          />
        </label>

        <label className="module-field">
          <span>
            Data da venda
            <RequiredMark />
          </span>
          <input
            className="input input-bordered w-full"
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              clearFeedback();
            }}
            required
            aria-required="true"
          />
        </label>

        <label className="module-field">
          <span>Recebido agora (Kz)</span>
          <input
            className="input input-bordered w-full"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            max={total}
            value={initialPayment}
            onChange={(event) => {
              setInitialPayment(event.target.value);
              clearFeedback();
            }}
            {...fieldProps("payment")}
          />
          <span className="module-field-hint">
            Informe zero para deixar o pagamento pendente.
          </span>
        </label>

        <label className="module-field">
          <span>Observação (opcional)</span>
          <input
            className="input input-bordered w-full"
            value={notes}
            onChange={(event) => {
              setNotes(event.target.value);
              clearFeedback();
            }}
            maxLength={200}
          />
        </label>
      </div>

      <div className="module-summary-strip" aria-live="polite">
        <div className="module-summary-item">
          <span>Total da venda</span>
          <strong>{formatCurrency(total)}</strong>
        </div>
        <div className="module-summary-item">
          <span>Recebido</span>
          <strong>{formatCurrency(Number.isFinite(paidNow) ? paidNow : 0)}</strong>
        </div>
        <div className="module-summary-item">
          <span>Saldo</span>
          <strong>{formatCurrency(Math.max(0, total - paidNow))}</strong>
        </div>
      </div>

      {/* Annonces vocales : ajout / retrait de ligne. */}
      <p className="sr-only" role="status">
        {notice}
      </p>

      {error && (
        <p
          id={errorId}
          className="module-message module-message-error"
          role="alert"
        >
          {error}
        </p>
      )}
      {saved && (
        <p className="module-message module-message-success" role="status">
          Venda registrada.
        </p>
      )}

      <div className="module-actions">
        <button
          className="btn btn-primary"
          type="submit"
          disabled={!isHydrated}
        >
          Salvar venda
        </button>
      </div>
    </form>
  );
}
