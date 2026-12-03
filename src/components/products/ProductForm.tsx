"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import { useApp } from "../../context/AppContext";
import { normalizeText } from "../../lib/catalog";
import {
  PRODUCT_CATEGORIES,
  type Product,
  type ProductCategory,
} from "../../types";
import { RequiredMark, RequiredNote } from "../forms/RequiredMark";

const MAX_PHOTO_BYTES = 500_000;
const MAX_SOURCE_PHOTO_BYTES = 8_000_000;
const MAX_PHOTO_DIMENSION = 640;

/** Valeur spéciale de la liste : passe du choix dans la liste à la saisie d'un nouveau nom. */
const NEW_PRODUCT_OPTION = "__novo__";

function isProductCategory(value: string): value is ProductCategory {
  return PRODUCT_CATEGORIES.some((category) => category === value);
}

async function readPhoto(file: File): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    throw new Error("Escolha uma imagem PNG, JPEG ou WebP.");
  }

  if (file.size > MAX_SOURCE_PHOTO_BYTES) {
    throw new Error("A imagem original deve ter no máximo 8 MB.");
  }

  const bitmap = await createImageBitmap(file);
  let photoBlob: Blob;
  try {
    const scale = Math.min(
      1,
      MAX_PHOTO_DIMENSION / Math.max(bitmap.width, bitmap.height),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("O navegador não conseguiu preparar a foto.");
    }

    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    photoBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error("O navegador não conseguiu comprimir a foto.")),
        "image/webp",
        0.78,
      );
    });
  } finally {
    bitmap.close();
  }

  if (photoBlob.size > MAX_PHOTO_BYTES) {
    throw new Error(
      "A foto comprimida ultrapassa 500 KB. Escolha uma imagem menor.",
    );
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler a foto."));
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("O arquivo selecionado não pôde ser convertido."));
      }
    };
    reader.readAsDataURL(photoBlob);
  });
}

type ProductFormProps = {
  /** Produit à modifier. Sans lui, le formulaire crée ou met à jour un produit du catalogue. */
  product?: Product;
  /** Appelé après l'enregistrement d'une modification (reçoit le nom du produit). */
  onDone?: (name: string) => void;
  /** Appelé quand l'utilisateur annule la modification (bouton ou touche Échap). */
  onCancel?: () => void;
};

/**
 * Formulaire produit.
 *
 * Création : on choisit d'abord la catégorie, puis le produit dans la liste de
 * cette catégorie (le prix et les données se remplissent, il ne reste qu'à
 * ajuster le prix), ou « Registrar novo produto » pour saisir un nouveau nom.
 * Modification (prop `product`) : les champs du produit, dans le même ordre.
 */
export function ProductForm({ product, onDone, onCancel }: ProductFormProps = {}) {
  const { products = [], addProduct, updateProduct, isHydrated } = useApp();
  const editing = Boolean(product);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const nameSelectRef = useRef<HTMLSelectElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLSelectElement>(null);
  const errorId = useId();
  const nameId = useId();
  const nameHintId = useId();
  // Champ en erreur : "category" | "name" | "price" | "description" | "photo" ; vide = erreur générale.
  const [invalidField, setInvalidField] = useState("");
  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState<ProductCategory | "">(
    product?.category ?? "",
  );
  const [unitPrice, setUnitPrice] = useState(
    product ? String(product.unitPrice) : "",
  );
  const [description, setDescription] = useState(product?.description ?? "");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(
    product?.photoDataUrl,
  );
  // Produit choisi dans la liste (création) : l'enregistrement le met à jour.
  const [selectedProductId, setSelectedProductId] = useState("");
  // Saisie d'un nouveau nom au lieu du choix dans la liste.
  const [registeringNew, setRegisteringNew] = useState(false);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [isReadingPhoto, setIsReadingPhoto] = useState(false);
  const wasRegistering = useRef(false);

  const categoryProducts = useMemo(
    () =>
      category
        ? products
            .filter((entry) => entry.category === category)
            .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        : [],
    [category, products],
  );
  // Champ de saisie libre quand il n'y a rien à choisir ou quand on enregistre un nouveau produit.
  const showNameInput =
    editing ||
    registeringNew ||
    products.length === 0 ||
    (category !== "" && categoryProducts.length === 0);
  const selectedProduct = selectedProductId
    ? products.find((entry) => entry.id === selectedProductId)
    : undefined;

  // En mode modification, le formulaire s'ouvre à la place de la fiche : le focus
  // va sur le premier champ.
  useEffect(() => {
    if (product) {
      nameInputRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Après « Registrar novo produto », le focus passe au champ de nom ;
  // après « Voltar à lista », il revient sur la liste.
  useEffect(() => {
    if (registeringNew) {
      nameInputRef.current?.focus();
    } else if (wasRegistering.current) {
      nameSelectRef.current?.focus();
    }
    wasRegistering.current = registeringNew;
  }, [registeringNew]);

  function clearFeedback() {
    setError("");
    setInvalidField("");
    setSavedMessage("");
  }

  function resetProductFields() {
    setName("");
    setUnitPrice("");
    setDescription("");
    setPhotoDataUrl(undefined);
    if (photoInputRef.current) {
      photoInputRef.current.value = "";
    }
  }

  function handleCategoryChange(value: string) {
    setCategory(isProductCategory(value) ? value : "");
    clearFeedback();

    // Le produit choisi dans la liste appartenait à l'ancienne catégorie.
    if (!editing && selectedProductId) {
      setSelectedProductId("");
      resetProductFields();
    }
  }

  function handleProductChoice(value: string) {
    clearFeedback();

    if (value === NEW_PRODUCT_OPTION) {
      setSelectedProductId("");
      resetProductFields();
      setRegisteringNew(true);
      return;
    }

    const chosen = products.find((entry) => entry.id === value);

    if (!chosen) {
      setSelectedProductId("");
      resetProductFields();
      return;
    }

    setSelectedProductId(chosen.id);
    setName(chosen.name);
    setUnitPrice(String(chosen.unitPrice));
    setDescription(chosen.description);
    setPhotoDataUrl(chosen.photoDataUrl);
    if (photoInputRef.current) {
      photoInputRef.current.value = "";
    }
  }

  function backToList() {
    setRegisteringNew(false);
    resetProductFields();
    clearFeedback();
  }

  function removePhoto() {
    setPhotoDataUrl(undefined);
    clearFeedback();
    if (photoInputRef.current) {
      photoInputRef.current.value = "";
    }
  }

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    clearFeedback();

    if (!file) {
      setPhotoDataUrl(undefined);
      return;
    }

    setIsReadingPhoto(true);
    try {
      setPhotoDataUrl(await readPhoto(file));
    } catch (photoError) {
      setPhotoDataUrl(undefined);
      setError(
        photoError instanceof Error
          ? photoError.message
          : "Não foi possível carregar a foto.",
      );
      setInvalidField("photo");
      input.value = "";
      input.focus();
    } finally {
      setIsReadingPhoto(false);
    }
  }

  function fail(message: string, field: string, target?: HTMLElement | null) {
    setError(message);
    setInvalidField(field);
    setSavedMessage("");
    target?.focus();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedPrice = Number(unitPrice);

    if (!category) {
      fail("Selecione uma categoria.", "category", categoryRef.current);
      return;
    }

    if (!name.trim()) {
      if (showNameInput) {
        fail("Informe o nome do produto.", "name", nameInputRef.current);
      } else {
        fail(
          "Selecione um produto da lista ou escolha “Registrar novo produto”.",
          "name",
          nameSelectRef.current,
        );
      }
      return;
    }

    // Deux produits ne peuvent pas porter le même nom (sauf le produit lui-même).
    const currentId = product?.id ?? selectedProduct?.id;
    const duplicate = products.find(
      (entry) =>
        entry.id !== currentId &&
        normalizeText(entry.name) === normalizeText(name),
    );
    if (duplicate) {
      fail(
        "Já existe um produto com esse nome. Escolha-o na lista para alterar o preço.",
        "name",
        showNameInput ? nameInputRef.current : nameSelectRef.current,
      );
      return;
    }

    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      fail("Informe um preço maior que zero.", "price", priceRef.current);
      return;
    }

    if (!description.trim()) {
      fail("Informe a descrição do produto.", "description", descriptionRef.current);
      return;
    }

    const data = {
      name,
      category,
      unitPrice: parsedPrice,
      description,
      ...(photoDataUrl ? { photoDataUrl } : {}),
    };

    try {
      if (product) {
        updateProduct(product.id, data);
        onDone?.(name.trim());
        return;
      }

      if (selectedProduct) {
        // Produit choisi dans la liste : on met à jour (en général, juste le prix).
        updateProduct(selectedProduct.id, data);
        setSavedMessage(`Produto atualizado: ${selectedProduct.name}.`);
      } else {
        addProduct(data);
        setSavedMessage("Produto cadastrado.");
      }

      // La catégorie reste choisie : on enchaîne avec le produit suivant.
      setSelectedProductId("");
      setRegisteringNew(false);
      resetProductFields();
      setError("");
      setInvalidField("");
    } catch (submitError) {
      fail(
        submitError instanceof Error
          ? submitError.message
          : product
            ? "Não foi possível salvar o produto."
            : "Não foi possível cadastrar o produto.",
        "",
      );
    }
  }

  const submitLabel = product
    ? "Salvar alterações"
    : selectedProduct
      ? "Atualizar produto"
      : "Adicionar produto";

  return (
    <form
      className={product ? "module-form product-edit-form" : "module-panel module-form"}
      onSubmit={handleSubmit}
      onKeyDown={(event) => {
        if (product && event.key === "Escape") {
          onCancel?.();
        }
      }}
      noValidate
    >
      <div>
        {product ? <h3>Editar produto</h3> : <h2>Cadastrar produto</h2>}
        <p>
          {product
            ? "As vendas já registradas mantêm o nome e o preço da época."
            : "Escolha a categoria e depois o produto da lista (basta ajustar o preço), ou registre um novo produto."}
        </p>
      </div>
      <RequiredNote />

      <div className="module-form-grid">
        <label className="module-field">
          <span>
            Categoria
            <RequiredMark />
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
            {PRODUCT_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <div className="module-field">
          <label htmlFor={nameId}>
            <span>
              Nome do produto
              <RequiredMark />
            </span>
          </label>
          {showNameInput ? (
            <input
              id={nameId}
              ref={nameInputRef}
              className="input input-bordered w-full"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                clearFeedback();
              }}
              maxLength={100}
              placeholder={registeringNew ? "Nome do novo produto" : undefined}
              required
              aria-required="true"
              aria-invalid={invalidField === "name" ? true : undefined}
              aria-describedby={invalidField === "name" ? errorId : undefined}
            />
          ) : (
            <select
              id={nameId}
              ref={nameSelectRef}
              className="select select-bordered w-full"
              value={selectedProductId}
              onChange={(event) => handleProductChoice(event.target.value)}
              disabled={!category}
              required
              aria-required="true"
              aria-invalid={invalidField === "name" ? true : undefined}
              aria-describedby={
                invalidField === "name"
                  ? `${errorId} ${nameHintId}`
                  : nameHintId
              }
            >
              <option value="">
                {category ? "Selecione um produto" : "Escolha primeiro a categoria"}
              </option>
              {categoryProducts.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
              {category && (
                <option value={NEW_PRODUCT_OPTION}>+ Registrar novo produto</option>
              )}
            </select>
          )}
          <span id={nameHintId} className="module-field-hint">
            {showNameInput
              ? registeringNew
                ? "Novo produto nesta categoria."
                : ""
              : category
                ? `${categoryProducts.length} ${categoryProducts.length === 1 ? "produto" : "produtos"} nesta categoria.`
                : "Escolha primeiro a categoria para ver os produtos."}
          </span>
          {registeringNew && categoryProducts.length > 0 && (
            <button
              className="btn btn-ghost btn-xs"
              type="button"
              onClick={backToList}
            >
              Voltar à lista de produtos
            </button>
          )}
        </div>

        <label className="module-field">
          <span>
            Preço de venda (Kz)
            <RequiredMark />
          </span>
          <input
            ref={priceRef}
            className="input input-bordered w-full"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={unitPrice}
            onChange={(event) => {
              setUnitPrice(event.target.value);
              clearFeedback();
            }}
            required
            aria-required="true"
            aria-invalid={invalidField === "price" ? true : undefined}
            aria-describedby={invalidField === "price" ? errorId : undefined}
          />
        </label>

        <label className="module-field">
          <span>Foto (opcional)</span>
          <input
            className="file-input file-input-bordered w-full"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            ref={photoInputRef}
            onChange={handlePhotoChange}
            aria-invalid={invalidField === "photo" ? true : undefined}
            aria-describedby={invalidField === "photo" ? errorId : undefined}
          />
          <span className="module-field-hint">
            PNG, JPEG ou WebP · até 8 MB. A foto é reduzida para até 500 KB.
            {(product || selectedProduct) && photoDataUrl
              ? " Escolha um arquivo para substituir a foto atual."
              : ""}
          </span>
          {isReadingPhoto && (
            <span className="module-field-hint" role="status">
              Lendo foto...
            </span>
          )}
        </label>

        <label className="module-field module-full-width">
          <span>
            Descrição
            <RequiredMark />
          </span>
          <textarea
            ref={descriptionRef}
            className="textarea textarea-bordered w-full"
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              clearFeedback();
            }}
            rows={3}
            maxLength={500}
            required
            aria-required="true"
            aria-invalid={invalidField === "description" ? true : undefined}
            aria-describedby={invalidField === "description" ? errorId : undefined}
          />
        </label>

        {photoDataUrl && (
          <div className="module-full-width">
            <img
              className="product-photo"
              src={photoDataUrl}
              alt={`Prévia de ${name || "novo produto"}`}
            />
            <button
              className="btn btn-ghost btn-sm"
              type="button"
              onClick={removePhoto}
            >
              Remover foto
            </button>
          </div>
        )}
      </div>

      {selectedProduct && (
        <p className="module-field-hint" role="status">
          Produto da lista: ao salvar, o preço e os dados de “{selectedProduct.name}” serão atualizados.
        </p>
      )}

      {error && (
        <p
          id={errorId}
          className="module-message module-message-error"
          role="alert"
        >
          {error}
        </p>
      )}
      {savedMessage && (
        <p className="module-message module-message-success" role="status">
          {savedMessage}
        </p>
      )}

      <div className="module-actions">
        <button
          className="btn btn-primary"
          type="submit"
          disabled={isReadingPhoto || !isHydrated}
        >
          {submitLabel}
        </button>
        {product && (
          <button className="btn btn-ghost" type="button" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
