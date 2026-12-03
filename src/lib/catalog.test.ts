import { describe, expect, test } from "vitest";

import { CATALOG } from "../data/catalog";
import {
  getCatalogProductId,
  mergeCatalogProducts,
  normalizeText,
} from "./catalog";
import { PRODUCT_CATEGORIES, type Product } from "../types";

describe("catalogue de départ", () => {
  test("toutes les entrées ont une catégorie valide et un prix positif", () => {
    for (const entry of CATALOG) {
      expect(PRODUCT_CATEGORIES).toContain(entry.category);
      expect(entry.unitPrice).toBeGreaterThan(0);
      expect(entry.name.trim()).not.toBe("");
    }
  });

  test("les noms (et donc les identifiants) sont uniques", () => {
    const names = CATALOG.map((entry) => normalizeText(entry.name));
    const ids = CATALOG.map((entry) => getCatalogProductId(entry.name));

    expect(new Set(names).size).toBe(names.length);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("« Box Katorzinha » est dans « Boxes e conjuntos » à 36.200 Kz", () => {
    const box = CATALOG.find((entry) => entry.name === "Box Katorzinha");

    expect(box).toMatchObject({ category: "Boxes e conjuntos", unitPrice: 36200 });
  });

  test("chaque catégorie (hors « Outros ») contient au moins un produit", () => {
    for (const category of PRODUCT_CATEGORIES.filter((item) => item !== "Outros")) {
      expect(CATALOG.some((entry) => entry.category === category)).toBe(true);
    }
  });
});

describe("mergeCatalogProducts", () => {
  const mine = (name: string, unitPrice: number): Product => ({
    id: `mine-${name}`,
    name,
    category: "Boxes e conjuntos",
    unitPrice,
    description: "x",
    createdAt: "2026-01-01T00:00:00.000Z",
  });

  test("sur un catalogue vide, ajoute toute la liste", () => {
    const merged = mergeCatalogProducts([], "2026-03-01T00:00:00.000Z");

    expect(merged).toHaveLength(CATALOG.length);
    expect(merged[0]).toMatchObject({
      id: getCatalogProductId(CATALOG[0].name),
      createdAt: "2026-03-01T00:00:00.000Z",
    });
    expect(merged.every((product) => product.description.length > 0)).toBe(true);
  });

  test("ne crée pas de doublon et garde le prix déjà modifié à la main", () => {
    const existing = [mine("box katorzinha", 40000)]; // casse différente

    const merged = mergeCatalogProducts(existing);

    expect(merged.filter((product) => normalizeText(product.name) === "box katorzinha")).toHaveLength(1);
    expect(merged[0].unitPrice).toBe(40000);
    expect(merged).toHaveLength(CATALOG.length); // un produit de la liste était déjà là
  });

  test("ignore les accents pour reconnaître un produit existant", () => {
    const merged = mergeCatalogProducts([mine("Cha Katorzinha", 3000)]);

    expect(merged.filter((product) => normalizeText(product.name) === "cha katorzinha")).toHaveLength(1);
  });

  test("conserve les produits personnels et renvoie la même liste si tout est présent", () => {
    const full = mergeCatalogProducts([mine("Produto extra", 1)]);

    expect(full.some((product) => product.name === "Produto extra")).toBe(true);
    expect(mergeCatalogProducts(full)).toBe(full);
  });
});
