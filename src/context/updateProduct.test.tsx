import { beforeEach, describe, expect, test } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";

import { AppProvider, useApp } from "./AppContext";

function wrapper({ children }: { children: ReactNode }) {
  return <AppProvider>{children}</AppProvider>;
}

async function setup() {
  const hook = renderHook(() => useApp(), { wrapper });
  await waitFor(() => expect(hook.result.current.isHydrated).toBe(true));
  return hook;
}

const base = {
  name: "Banana",
  category: "Frutas desidratadas" as const,
  unitPrice: 2860,
  description: "Banana desidratada",
};

describe("updateProduct (contexte réel)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    // Catalogue de départ déjà « chargé » : ces tests partent d'une liste vide.
    window.localStorage.setItem("dehydrated-catalog-version", "1");
  });

  test("modifie les champs en gardant l'id et la date de création", async () => {
    const { result } = await setup();
    let id = "";
    act(() => {
      id = result.current.addProduct({ ...base, photoDataUrl: "data:image/webp;base64,AAAA" });
    });
    const before = result.current.products[0];

    act(() => {
      result.current.updateProduct(id, {
        name: "  Banana chips  ",
        category: "Snacks e energéticos",
        unitPrice: 1500,
        description: "  Snack  ",
      });
    });

    const after = result.current.products[0];
    expect(after).toMatchObject({
      id,
      createdAt: before.createdAt,
      name: "Banana chips",
      category: "Snacks e energéticos",
      unitPrice: 1500,
      description: "Snack",
    });
    expect(result.current.products).toHaveLength(1);
  });

  test("retire la photo quand elle n'est plus fournie", async () => {
    const { result } = await setup();
    let id = "";
    act(() => {
      id = result.current.addProduct({ ...base, photoDataUrl: "data:image/webp;base64,AAAA" });
    });

    act(() => {
      result.current.updateProduct(id, base);
    });

    expect(result.current.products[0]).not.toHaveProperty("photoDataUrl");
  });

  test("garde la photo quand elle est fournie", async () => {
    const { result } = await setup();
    let id = "";
    act(() => {
      id = result.current.addProduct({ ...base, photoDataUrl: "data:image/webp;base64,AAAA" });
    });

    act(() => {
      result.current.updateProduct(id, { ...base, photoDataUrl: "data:image/webp;base64,BBBB" });
    });

    expect(result.current.products[0].photoDataUrl).toBe("data:image/webp;base64,BBBB");
  });

  test("refuse un nom vide ou un prix invalide sans rien modifier", async () => {
    const { result } = await setup();
    let id = "";
    act(() => {
      id = result.current.addProduct(base);
    });

    expect(() => result.current.updateProduct(id, { ...base, name: "   " })).toThrow();
    expect(() => result.current.updateProduct(id, { ...base, unitPrice: 0 })).toThrow();
    expect(() => result.current.updateProduct(id, { ...base, unitPrice: -5 })).toThrow();
    expect(() => result.current.updateProduct(id, { ...base, unitPrice: Number.NaN })).toThrow();
    expect(result.current.products[0]).toMatchObject({ name: "Banana", unitPrice: 2860 });
  });

  test("ne touche pas aux autres produits ni aux ventes déjà enregistrées (copie du prix et du nom)", async () => {
    const { result } = await setup();
    let first = "";
    let second = "";
    act(() => {
      first = result.current.addProduct(base);
      second = result.current.addProduct({ ...base, name: "Manga", unitPrice: 2830 });
    });
    act(() => {
      result.current.addSale({
        items: [
          {
            productId: first,
            productName: "Banana",
            category: "Frutas desidratadas",
            quantity: 2,
            unitPrice: 2860,
          },
        ],
        customerName: "",
        date: "2026-03-10",
        notes: "",
        initialPayment: 5720,
      });
    });

    act(() => {
      result.current.updateProduct(first, { ...base, name: "Banana premium", unitPrice: 9999 });
    });

    expect(result.current.products.find((product) => product.id === second)).toMatchObject({
      name: "Manga",
      unitPrice: 2830,
    });
    expect(result.current.sales[0].items[0]).toMatchObject({
      productName: "Banana",
      unitPrice: 2860,
    });
  });

  test("ignore un identifiant inconnu", async () => {
    const { result } = await setup();
    act(() => {
      result.current.addProduct(base);
    });

    act(() => {
      result.current.updateProduct("inconnu", { ...base, name: "Autre" });
    });

    expect(result.current.products).toHaveLength(1);
    expect(result.current.products[0].name).toBe("Banana");
  });

  test("enregistre la modification dans le stockage local", async () => {
    const { result } = await setup();
    let id = "";
    act(() => {
      id = result.current.addProduct(base);
    });
    act(() => {
      result.current.updateProduct(id, { ...base, unitPrice: 3000 });
    });

    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem("dehydrated-sales-app") ?? "{}");
      expect(stored.products[0].unitPrice).toBe(3000);
    });
  });
});
