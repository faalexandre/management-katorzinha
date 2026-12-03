import { describe, expect, test } from "vitest";

import { EXPENSE_CATEGORIES, PRODUCT_CATEGORIES, TRAVEL_CATEGORY } from "./index";

describe("catégories", () => {
  test("les dépenses reprennent les familles de produits, plus « Viagem » avant « Outros »", () => {
    const productFamilies = PRODUCT_CATEGORIES.filter((category) => category !== "Outros");

    expect([...EXPENSE_CATEGORIES]).toEqual([...productFamilies, "Viagem", "Outros"]);
  });

  test("« Viagem » n'existe que pour les dépenses, pas pour les produits", () => {
    expect(TRAVEL_CATEGORY).toBe("Viagem");
    expect(EXPENSE_CATEGORIES).toContain(TRAVEL_CATEGORY);
    expect((PRODUCT_CATEGORIES as readonly string[]).includes(TRAVEL_CATEGORY)).toBe(false);
  });

  test("aucune catégorie en double", () => {
    expect(new Set(EXPENSE_CATEGORIES).size).toBe(EXPENSE_CATEGORIES.length);
    expect(new Set(PRODUCT_CATEGORIES).size).toBe(PRODUCT_CATEGORIES.length);
  });
});
