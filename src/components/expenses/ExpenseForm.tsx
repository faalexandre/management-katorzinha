"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

import { useApp } from "../../context/AppContext";
import { normalizeText } from "../../lib/catalog";
import {
  EXPENSE_CATEGORIES,
  PRODUCT_CATEGORIES,
  type ProductCategory,
} from "../../types";

/** Les produits n'existent que pour les familles de produits (pas pour « Viagem »). */
function isProductCategory(value: string): value is ProductCategory {
  return PRODUCT_CATEGORIES.some((category) => category === value);
}

/** Valeur spéciale de la liste : ouvre l'ajout d'un nouveau produit. */
const NEW_PRODUCT_OPTION = "__novo__";

function getTodayDate(): string {
  const today = new Date();
  const localDate = new Date(
    today.getTime() - today.getTimezoneOffset() * 60_000,
  );

  return localDate.toISOString().slice(0, 10);
}

/**
 * Formulaire de dépense : on choisit la catégorie, puis (facultatif) le produit
 * lié à cette catégorie. Un produit absent de la liste peut être ajouté sur
 * place ; il rejoint le catalogue.
 */
export function ExpenseForm() {
  const { products = [], addExpense, addProduct, isHydrated } = useApp();
  const [category, setCategory] = useState("");
  const [productName, setProductName] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(getTodayDate);
  const [error, setError] = useState("");
  // Champ en erreur : "category" | "amount" | "description" | "date" ; vide = aucun.
  const [invalidField, setInvalidField] = useState("");
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState("");

  // Ajout d'un nouveau produit (sans quitter le formulaire).
  const [addingProduct, setAddingProduct] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newError, setNewError] = useState("");
  const [newInvalid, setNewInvalid] = useState("");

  const errorId = useId();
  const productId = useId();
  const productHintId = useId();
  const newTitleId = useId();
  const newErrorId = useId();
  const categoryRef = useRef<HTMLSelectElement>(null);
  const productRef = useRef<HTMLSelectElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLInputElement>(null);
  const newNameRef = useRef<HTMLInputElement>(null);
  const newPriceRef = useRef<HTMLInputElement>(null);
  const wasAdding = useRef(false);

  // « Viagem » (et tout ce qui n'est pas une famille de produits) n'est lié à aucun produit.
  const appliesToProducts = isProductCategory(category);
  const categoryProducts = useMemo(
    () =>
      category
        ? products
            .filter((product) => product.category === category)
            .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        : [],
    [category, products],
  );

  // Ouverture du mini-formulaire : focus sur le nom ; fermeture : retour à la liste.
  useEffect(() => {
    if (addingProduct) {
      newNameRef.current?.focus();
    } else if (wasAdding.current) {
      productRef.current?.focus();
    }
    wasAdding.current = addingProduct;
  }, [addingProduct]);

  function clearFeedback() {
    setSaved(false);
    setError("");
    setInvalidField("");
    setNotice("");
  }

  function fail(message: string, field: string, target: HTMLElement | null) {
    setError(message);
    setInvalidField(field);
    setSaved(false);
    // Le focus va sur le champ fautif : l'utilisateur de lecteur d'écran
    // entend le libellé + l'erreur (aria-describedby).
    target?.focus();
  }

  function closeNewProduct() {
    setAddingProduct(false);
    setNewName("");
    setNewPrice("");
    setNewError("");
    setNewInvalid("");
  }

  function handleCategoryChange(value: string) {
    setCategory(value);
    // Le produit et l'ajout en cours appartenaient à l'ancienne catégorie.
    setProductName("");
    closeNewProduct();
    clearFeedback();
  }

  function handleProductChange(value: string) {
    clearFeedback();

    if (value === NEW_PRODUCT_OPTION) {
      setProductName("");
      setAddingProduct(true);
      return;
    }

    setProductName(value);
    closeNewProduct();
  }

  function newFail(message: string, field: string, target: HTMLElement | null) {
    setNewError(message);
    setNewInvalid(field);
    target?.focus();
  }

  function registerProduct() {
    const name = newName.trim();
    const price = Number(newPrice);

    if (!name) {
      newFail("Informe o nome do novo produto.", "name", newNameRef.current);
      return;
    }

    if (!isProductCategory(category)) {
      newFail("Escolha uma categoria de produto para cadastrar um produto.", "", null);
      return;
    }

    if (products.some((product) => normalizeText(product.name) === normalizeText(name))) {
      newFail(
        "Já existe um produto com esse nome. Escolha-o na lista.",
        "name",
        newNameRef.current,
      );
      return;
    }

    if (!newPrice.trim() || !Number.isFinite(price) || price <= 0) {
      newFail("Informe um preço maior que zero.", "price", newPriceRef.current);
      return;
    }

    try {
      addProduct({
        name,
        category: category as ProductCategory,
        unitPrice: price,
        description: `${category} · Desidratados da Katorzinha`,
      });
    } catch (productError) {
      newFail(
        productError instanceof Error
          ? productError.message
          : "Não foi possível cadastrar o produto.",
        "",
        null,
      );
      return;
    }

    setProductName(name);
    closeNewProduct();
    setNotice(`Produto cadastrado: ${name}. Ele já está selecionado.`);
  }

  function handleNewProductKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Entrée ne doit pas envoyer la dépense : elle valide l'ajout du produit.
    if (event.key === "Enter") {
      event.preventDefault();
      registerProduct();
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeNewProduct();
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isHydrated) {
      return;
    }
    const parsedAmount = Number(amount);

    // Validation dans l'ordre des champs (le navigateur ne le fait plus : noValidate).
    if (!category) {
      fail("Selecione uma categoria.", "category", categoryRef.current);
      return;
    }

    if (addingProduct) {
      newFail(
        "Termine o cadastro do novo produto ou cancele antes de salvar a despesa.",
        "name",
        newNameRef.current,
      );
      setSaved(false);
      return;
    }

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      fail("Informe um valor maior que zero.", "amount", amountRef.current);
      return;
    }

    if (!date) {
      fail("Informe a data da despesa.", "date", dateRef.current);
      return;
    }

    if (!description.trim()) {
      fail("Informe a descrição da despesa.", "description", descriptionRef.current);
      return;
    }

    addExpense({
      amount: parsedAmount,
      category,
      ...(productName ? { productName } : {}),
      description: description.trim(),
      date,
    });

    setCategory("");
    setProductName("");
    setAmount("");
    setDescription("");
    setDate(getTodayDate());
    setError("");
    setInvalidField("");
    closeNewProduct();
    setNotice("");
    setSaved(true);
  }

  return (
    <form
      onSubmit={handleSubmit}
      // Désactive les bulles natives (dans la langue du navigateur) :
      // le message en pt-BR ci-dessous est toujours celui qui s'affiche.
      noValidate
      className="module-panel module-form"
    >
      <h2>Adicionar despesa</h2>
      <p className="module-field-hint">Campos marcados com * são obrigatórios.</p>

      <div className="module-form-grid">
        <label className="module-field">
          <span>
            Categoria <span aria-hidden="true">*</span>
          </span>
          <select
            ref={categoryRef}
            className="select select-bordered w-full"
            value={category}
            onChange={(event) => handleCategoryChange(event.target.value)}
            required
            aria-required="true"
            aria-invalid={invalidField === "category" ? true : undefined}
            aria-describedby={invalidField === "category" ? errorId : undefined}
          >
            <option value="" disabled>
              Selecione uma categoria
            </option>
            {EXPENSE_CATEGORIES.map((expenseCategory) => (
              <option key={expenseCategory} value={expenseCategory}>
                {expenseCategory}
              </option>
            ))}
          </select>
        </label>

        <div className="module-field">
          <label htmlFor={productId}>
            <span>Produto (opcional)</span>
          </label>
          <select
            id={productId}
            ref={productRef}
            className="select select-bordered w-full"
            value={addingProduct ? NEW_PRODUCT_OPTION : productName}
            onChange={(event) => handleProductChange(event.target.value)}
            disabled={!appliesToProducts}
            aria-describedby={productHintId}
          >
            <option value="">
              {!category
                ? "Escolha primeiro a categoria"
                : appliesToProducts
                  ? "Sem produto específico"
                  : "Não se aplica"}
            </option>
            {categoryProducts.map((product) => (
              <option key={product.id} value={product.name}>
                {product.name}
              </option>
            ))}
            {appliesToProducts && (
              <option value={NEW_PRODUCT_OPTION}>+ Registrar novo produto</option>
            )}
          </select>
          <span id={productHintId} className="module-field-hint">
            {!category
              ? "Escolha primeiro a categoria para ver os produtos."
              : appliesToProducts
                ? `${categoryProducts.length} ${categoryProducts.length === 1 ? "produto" : "produtos"} nesta categoria.`
                : `Despesas de ${category} não estão ligadas a um produto.`}
          </span>
        </div>

        {addingProduct && appliesToProducts && (
          <div
            className="module-full-width new-product-panel"
            role="group"
            aria-labelledby={newTitleId}
          >
            <p id={newTitleId} className="new-product-title">
              Novo produto em {category}
            </p>
            <div className="module-form-grid">
              <label className="module-field">
                <span>
                  Nome do novo produto <span aria-hidden="true">*</span>
                </span>
                <input
                  ref={newNameRef}
                  className="input input-bordered w-full"
                  value={newName}
                  onChange={(event) => {
                    setNewName(event.target.value);
                    setNewError("");
                    setNewInvalid("");
                  }}
                  onKeyDown={handleNewProductKeyDown}
                  maxLength={100}
                  aria-required="true"
                  aria-invalid={newInvalid === "name" ? true : undefined}
                  aria-describedby={newInvalid === "name" ? newErrorId : undefined}
                />
              </label>
              <label className="module-field">
                <span>
                  Preço de venda (Kz) <span aria-hidden="true">*</span>
                </span>
                <input
                  ref={newPriceRef}
                  className="input input-bordered w-full"
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  value={newPrice}
                  onChange={(event) => {
                    setNewPrice(event.target.value);
                    setNewError("");
                    setNewInvalid("");
                  }}
                  onKeyDown={handleNewProductKeyDown}
                  aria-required="true"
                  aria-invalid={newInvalid === "price" ? true : undefined}
                  aria-describedby={newInvalid === "price" ? newErrorId : undefined}
                />
              </label>
            </div>
            {newError && (
              <p
                id={newErrorId}
                className="module-message module-message-error"
                role="alert"
              >
                {newError}
              </p>
            )}
            <div className="module-actions">
              <button
                className="btn btn-outline btn-sm"
                type="button"
                onClick={registerProduct}
              >
                Adicionar produto
              </button>
              <button
                className="btn btn-ghost btn-sm"
                type="button"
                onClick={closeNewProduct}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        <label className="module-field">
          <span>
            Montante (Kz) <span aria-hidden="true">*</span>
          </span>
          <input
            ref={amountRef}
            className="input input-bordered w-full"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              clearFeedback();
            }}
            required
            aria-required="true"
            aria-invalid={invalidField === "amount" ? true : undefined}
            aria-describedby={invalidField === "amount" ? errorId : undefined}
          />
        </label>

        <label className="module-field">
          <span>
            Data <span aria-hidden="true">*</span>
          </span>
          <input
            ref={dateRef}
            className="input input-bordered w-full"
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              clearFeedback();
            }}
            required
            aria-required="true"
            aria-invalid={invalidField === "date" ? true : undefined}
            aria-describedby={invalidField === "date" ? errorId : undefined}
          />
        </label>

        <label className="module-field module-full-width">
          <span>
            Descrição <span aria-hidden="true">*</span>
          </span>
          <input
            ref={descriptionRef}
            className="input input-bordered w-full"
            type="text"
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              clearFeedback();
            }}
            required
            aria-required="true"
            aria-invalid={invalidField === "description" ? true : undefined}
            aria-describedby={invalidField === "description" ? errorId : undefined}
          />
        </label>
      </div>

      {/* Annonce vocale : produit ajouté depuis ce formulaire. */}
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
          Despesa adicionada.
        </p>
      )}

      <div className="module-actions">
        <button
          className="btn btn-primary"
          type="submit"
          disabled={!isHydrated}
        >
          Adicionar despesa
        </button>
      </div>
    </form>
  );
}
