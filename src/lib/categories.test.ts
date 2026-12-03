import { describe, expect, test } from "vitest";

import { LEGACY_CATEGORY_MAP, migrateStoredState } from "./categories";
import { PRODUCT_CATEGORIES } from "../types";

const product = (category: string) => ({
  id: "p",
  name: "Produto",
  category,
  unitPrice: 10,
  description: "x",
  createdAt: "2026-01-01T00:00:00.000Z",
});

const sale = (category: string) => ({
  id: "s",
  customerName: "",
  date: "2026-03-01",
  notes: "",
  items: [{ productId: "p", productName: "Produto", category, quantity: 1, unitPrice: 10 }],
  payments: [],
});

describe("migrateStoredState", () => {
  test("convertit les anciennes catégories des produits et des lignes de vente", () => {
    const result = migrateStoredState({
      expenses: [],
      monthlyBudget: 100,
      products: [product("Frutas"), product("Ervas e temperos"), product("Misturas")],
      sales: [sale("Frutas"), sale("Carnes")],
    }) as { products: { category: string }[]; sales: { items: { category: string }[] }[] };

    expect(result.products.map((entry) => entry.category)).toEqual([
      "Frutas desidratadas",
      "Temperos e especiarias",
      "Outros",
    ]);
    expect(result.sales.map((entry) => entry.items[0].category)).toEqual([
      "Frutas desidratadas",
      "Outros",
    ]);
  });

  test("toute ancienne catégorie a un équivalent valide", () => {
    for (const target of Object.values(LEGACY_CATEGORY_MAP)) {
      expect(PRODUCT_CATEGORIES).toContain(target);
    }
  });

  test("laisse intactes les catégories déjà à jour (idempotent)", () => {
    const state = { products: [product("Chás e infusões")], sales: [sale("Mel, óleos e conservas")] };

    const once = migrateStoredState(state);

    expect(once).toEqual(state);
    expect(migrateStoredState(once)).toEqual(state);
  });

  test("ne modifie pas les catégories de dépenses (texte libre)", () => {
    const state = { expenses: [{ id: "e", category: "Carnes" }], products: [], sales: [] };

    expect((migrateStoredState(state) as typeof state).expenses[0].category).toBe("Carnes");
  });

  test("ne modifie pas l'objet d'origine", () => {
    const original = { products: [product("Frutas")] };

    migrateStoredState(original);

    expect(original.products[0].category).toBe("Frutas");
  });

  test("renvoie tel quel tout ce qui n'a pas la forme d'un état", () => {
    expect(migrateStoredState(null)).toBeNull();
    expect(migrateStoredState("texte")).toBe("texte");
    expect(migrateStoredState([1, 2])).toEqual([1, 2]);
  });

  test("ignore les clés héritées du prototype (« constructor »)", () => {
    const result = migrateStoredState({ products: [product("constructor")] }) as {
      products: { category: string }[];
    };

    expect(result.products[0].category).toBe("constructor");
  });
});
