import { CATALOG } from "../data/catalog";
import type { Product } from "../types";

/** Clé localStorage : le catalogue de départ n'est chargé qu'une fois par appareil. */
export const CATALOG_SEED_KEY = "dehydrated-catalog-version";
export const CATALOG_SEED_VERSION = "1";

/** Minuscules, sans accents ni espaces superflus : sert à comparer et à rechercher. */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function slugify(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getCatalogProductId(name: string): string {
  return `catalogo-${slugify(name)}`;
}

/**
 * Ajoute au catalogue de l'utilisateur les produits de la liste qui n'y sont
 * pas encore. Un produit déjà présent (même nom, accents et casse ignorés) est
 * conservé tel quel : son prix modifié à la main n'est jamais écrasé.
 */
export function mergeCatalogProducts(
  existing: Product[],
  createdAt = new Date().toISOString(),
): Product[] {
  const knownNames = new Set(existing.map((product) => normalizeText(product.name)));
  const knownIds = new Set(existing.map((product) => product.id));

  const added: Product[] = CATALOG.filter(
    (entry) =>
      !knownNames.has(normalizeText(entry.name)) &&
      !knownIds.has(getCatalogProductId(entry.name)),
  ).map((entry) => ({
    id: getCatalogProductId(entry.name),
    name: entry.name,
    category: entry.category,
    unitPrice: entry.unitPrice,
    description: `${entry.category} · Desidratados da Katorzinha`,
    createdAt,
  }));

  return added.length === 0 ? existing : [...existing, ...added];
}
