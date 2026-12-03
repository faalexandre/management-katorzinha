"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { useApp } from "../../context/AppContext";
import { normalizeText } from "../../lib/catalog";
import { formatCurrency } from "../../lib/formatters";
import { PRODUCT_CATEGORIES, type Product } from "../../types";
import { ProductForm } from "./ProductForm";
import { ProductMark } from "./ProductMark";

/** La description générée au chargement du catalogue répète la catégorie : on ne l'affiche pas. */
function hasCustomDescription(product: Product): boolean {
  const description = product.description.trim();

  return description !== "" && !description.endsWith("· Desidratados da Katorzinha");
}

/** Alteração rápida do preço : c'est le champ qu'on ajuste le plus souvent. */
function QuickPriceForm({
  product,
  onSave,
  onCancel,
}: {
  product: Product;
  onSave: (price: number) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(String(product.unitPrice));
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const contextId = useId();

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const price = Number(value);

    if (!value.trim() || !Number.isFinite(price) || price <= 0) {
      setError("Informe um preço maior que zero.");
      inputRef.current?.focus();
      return;
    }

    onSave(price);
  }

  return (
    <form
      className="quick-price-form"
      onSubmit={handleSubmit}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onCancel();
        }
      }}
      noValidate
    >
      <span id={contextId} className="sr-only">
        Produto: {product.name}
      </span>
      <label className="module-field">
        <span>Novo preço (Kz)</span>
        <input
          ref={inputRef}
          className="input input-bordered input-sm"
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError("");
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${contextId} ${errorId}` : contextId}
        />
      </label>
      <button
        className="btn btn-primary btn-xs"
        type="submit"
        aria-label={`Salvar preço de ${product.name}`}
      >
        Salvar
      </button>
      <button className="btn btn-ghost btn-xs" type="button" onClick={onCancel}>
        Cancelar
      </button>
      {error && (
        <p id={errorId} className="module-message module-message-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

export function ProductList() {
  const { products, deleteProduct, updateProduct, isHydrated } = useApp();
  const [categoryFilter, setCategoryFilter] = useState("");
  const [search, setSearch] = useState("");
  const [announcement, setAnnouncement] = useState("");
  // Produit en cours de modification (le formulaire remplace sa fiche).
  const [editingId, setEditingId] = useState<string | null>(null);
  // Produit dont on change seulement le prix (champ en ligne).
  const [priceEditId, setPriceEditId] = useState<string | null>(null);
  // Élément (id DOM) à refocaliser une fois l'éditeur fermé.
  const [focusTargetId, setFocusTargetId] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const filteredProducts = useMemo(() => {
    const query = normalizeText(search);

    return products
      .filter(
        (product) =>
          (!categoryFilter || product.category === categoryFilter) &&
          (!query || normalizeText(product.name).includes(query)),
      )
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [categoryFilter, products, search]);

  const resultsMessage = isHydrated
    ? `${filteredProducts.length} ${filteredProducts.length === 1 ? "produto exibido" : "produtos exibidos"}.`
    : "";

  useEffect(() => {
    if (focusTargetId && editingId === null && priceEditId === null) {
      // Le produit a pu changer de catégorie et sortir du filtre : on se rabat sur le titre.
      (
        document.getElementById(focusTargetId) ?? headingRef.current
      )?.focus();
      setFocusTargetId(null);
    }
  }, [editingId, priceEditId, focusTargetId]);

  function handleDelete(id: string, name: string) {
    deleteProduct(id);
    if (editingId === id) {
      setEditingId(null);
    }
    if (priceEditId === id) {
      setPriceEditId(null);
    }
    setAnnouncement(`Produto excluído: ${name}.`);
    // Le produit supprimé quitte le DOM : le focus revient sur le titre.
    headingRef.current?.focus();
  }

  function closeEditor(id: string, message: string) {
    setEditingId(null);
    setFocusTargetId(`edit-product-${id}`);
    setAnnouncement(message);
  }

  function closePriceEditor(id: string, message: string) {
    setPriceEditId(null);
    setFocusTargetId(`price-product-${id}`);
    setAnnouncement(message);
  }

  function savePrice(product: Product, price: number) {
    const { id: _id, createdAt: _createdAt, ...fields } = product;

    updateProduct(product.id, { ...fields, unitPrice: price });
    closePriceEditor(
      product.id,
      `Preço atualizado: ${product.name}, ${formatCurrency(price)}.`,
    );
  }

  return (
    <section className="module-panel" aria-labelledby="product-list-title">
      <div className="module-panel-heading">
        <div>
          <h2 id="product-list-title" ref={headingRef} tabIndex={-1}>
            Catálogo de produtos
          </h2>
          <p>Produtos cadastrados neste dispositivo.</p>
        </div>
        <div className="module-filter-row">
          <label className="module-field">
            <span>Buscar produto</span>
            <input
              className="input input-bordered input-sm"
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setAnnouncement("");
              }}
              placeholder="Ex.: Box Katorzinha"
            />
          </label>
          <label className="module-field">
            <span>Filtrar categoria</span>
            <select
              className="select select-bordered select-sm"
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value);
                setAnnouncement("");
              }}
            >
              <option value="">Todas</option>
              {PRODUCT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <p className="sr-only" role="status">
        {announcement || resultsMessage}
      </p>

      {!isHydrated ? (
        <p className="module-empty">Carregando o catálogo salvo...</p>
      ) : filteredProducts.length === 0 ? (
        <p className="module-empty">
          {categoryFilter || search.trim()
            ? "Nenhum produto encontrado com esses filtros."
            : "Nenhum produto cadastrado. Adicione o primeiro produto para registrar vendas."}
        </p>
      ) : (
        <ul className="product-grid">
          {filteredProducts.map((product) =>
            editingId === product.id ? (
              <li
                className="product-entry product-entry-editing"
                key={product.id}
              >
                <ProductForm
                  product={product}
                  onDone={(name) =>
                    closeEditor(product.id, `Produto atualizado: ${name}.`)
                  }
                  onCancel={() =>
                    closeEditor(product.id, "Modificação cancelada.")
                  }
                />
              </li>
            ) : (
              <li className="product-entry" key={product.id}>
                <div className="product-card-media">
                  {product.photoDataUrl ? (
                    // Le nom du produit est juste à côté : l'image est décorative.
                    <img
                      className="product-card-photo"
                      src={product.photoDataUrl}
                      alt=""
                      decoding="async"
                      loading="lazy"
                    />
                  ) : (
                    <div className="product-card-placeholder" aria-hidden="true">
                      <ProductMark />
                    </div>
                  )}
                </div>
                <div className="product-card-body">
                  <span className="category-tag">{product.category}</span>
                  <h3>{product.name}</h3>
                  {hasCustomDescription(product) && (
                    <p className="product-card-description">
                      {product.description}
                    </p>
                  )}
                  <p className="product-card-meta">
                    Cadastro:{" "}
                    <time dateTime={product.createdAt.slice(0, 10)}>
                      {new Date(product.createdAt).toLocaleDateString("pt-BR")}
                    </time>
                  </p>
                  {priceEditId === product.id ? (
                    <QuickPriceForm
                      product={product}
                      onSave={(price) => savePrice(product, price)}
                      onCancel={() =>
                        closePriceEditor(product.id, "Alteração de preço cancelada.")
                      }
                    />
                  ) : (
                    <div className="product-card-footer">
                      <strong className="product-card-price">
                        {formatCurrency(product.unitPrice)}
                      </strong>
                      <button
                        id={`price-product-${product.id}`}
                        className="btn btn-outline btn-xs"
                        type="button"
                        // Commence par le texte visible (« Alterar preço »).
                        aria-label={`Alterar preço de ${product.name}`}
                        onClick={() => setPriceEditId(product.id)}
                      >
                        Alterar preço
                      </button>
                      <div className="product-card-links">
                        <button
                          id={`edit-product-${product.id}`}
                          className="btn btn-ghost btn-xs"
                          type="button"
                          // Commence par le texte visible (« Editar »).
                          aria-label={`Editar ${product.name}`}
                          onClick={() => setEditingId(product.id)}
                        >
                          Editar
                        </button>
                        <button
                          className="btn btn-ghost btn-xs product-card-delete"
                          type="button"
                          aria-label={`Excluir ${product.name}`}
                          onClick={() => handleDelete(product.id, product.name)}
                        >
                          Excluir
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}
