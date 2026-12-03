import { PRODUCT_CATEGORIES, type ProductCategory } from "../types";

/**
 * Anciennes catégories (avant l'alignement sur la liste de prix des produits
 * déshydratés) et leur équivalent actuel. Sert à relire les données déjà
 * enregistrées sur l'appareil ou dans une copie de sécurité ancienne.
 * Les catégories sans équivalent clair vont dans « Outros ».
 */
export const LEGACY_CATEGORY_MAP: Readonly<Record<string, ProductCategory>> = {
  Frutas: "Frutas desidratadas",
  "Ervas e temperos": "Temperos e especiarias",
  Legumes: "Outros",
  Carnes: "Outros",
  Misturas: "Outros",
};

function migrateCategory(value: unknown): unknown {
  if (
    typeof value === "string" &&
    !PRODUCT_CATEGORIES.some((category) => category === value) &&
    Object.hasOwn(LEGACY_CATEGORY_MAP, value)
  ) {
    return LEGACY_CATEGORY_MAP[value];
  }

  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Remplace les anciennes catégories de produits (produits et lignes de vente)
 * par les nouvelles, sans toucher au reste. Sans effet sur un état déjà à jour ;
 * toute autre forme de donnée est renvoyée telle quelle pour que la validation
 * habituelle (`isStoredState`) la refuse.
 * Les catégories de dépenses sont du texte libre : elles ne sont pas modifiées.
 */
export function migrateStoredState(value: unknown): unknown {
  if (!isRecord(value)) {
    return value;
  }

  const migrated: Record<string, unknown> = { ...value };

  if (Array.isArray(value.products)) {
    migrated.products = value.products.map((product) =>
      isRecord(product)
        ? { ...product, category: migrateCategory(product.category) }
        : product,
    );
  }

  if (Array.isArray(value.sales)) {
    migrated.sales = value.sales.map((sale) => {
      if (!isRecord(sale) || !Array.isArray(sale.items)) {
        return sale;
      }

      return {
        ...sale,
        items: sale.items.map((item) =>
          isRecord(item)
            ? { ...item, category: migrateCategory(item.category) }
            : item,
        ),
      };
    });
  }

  return migrated;
}
