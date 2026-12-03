import { beforeEach, describe, expect, test } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";

import { AppProvider, useApp } from "./AppContext";
import { CATALOG } from "../data/catalog";
import { CATALOG_SEED_KEY, CATALOG_SEED_VERSION } from "../lib/catalog";

const STORAGE_KEY = "dehydrated-sales-app";

function wrapper({ children }: { children: ReactNode }) {
  return <AppProvider>{children}</AppProvider>;
}

async function mountApp() {
  const hook = renderHook(() => useApp(), { wrapper });
  await waitFor(() => expect(hook.result.current.isHydrated).toBe(true));
  return hook;
}

function savedProducts() {
  return JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}").products ?? [];
}

describe("catalogue de départ chargé dans l'application", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test("un appareil neuf reçoit toute la liste, déjà enregistrée", async () => {
    const { result } = await mountApp();

    expect(result.current.products).toHaveLength(CATALOG.length);
    expect(result.current.products.find((product) => product.name === "Box Katorzinha")).toMatchObject({
      category: "Boxes e conjuntos",
      unitPrice: 36200,
    });
    await waitFor(() => expect(savedProducts()).toHaveLength(CATALOG.length));
    expect(window.localStorage.getItem(CATALOG_SEED_KEY)).toBe(CATALOG_SEED_VERSION);
  });

  test("complète sans écraser : le produit et le prix déjà présents sont gardés", async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        expenses: [],
        monthlyBudget: 100,
        products: [
          {
            id: "mon-box",
            name: "Box Katorzinha",
            category: "Boxes e conjuntos",
            unitPrice: 40000,
            description: "Mon prix",
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      }),
    );

    const { result } = await mountApp();

    const boxes = result.current.products.filter((product) => product.name === "Box Katorzinha");
    expect(boxes).toHaveLength(1);
    expect(boxes[0]).toMatchObject({ id: "mon-box", unitPrice: 40000 });
    expect(result.current.products).toHaveLength(CATALOG.length);
  });

  test("ne remet pas un produit supprimé au rechargement suivant", async () => {
    const first = await mountApp();
    await waitFor(() => expect(window.localStorage.getItem(CATALOG_SEED_KEY)).toBe(CATALOG_SEED_VERSION));
    const removed = first.result.current.products[0];

    act(() => {
      first.result.current.deleteProduct(removed.id);
    });
    await waitFor(() => expect(savedProducts()).toHaveLength(CATALOG.length - 1));
    first.unmount();

    const second = await mountApp();

    expect(second.result.current.products).toHaveLength(CATALOG.length - 1);
    expect(second.result.current.products.some((product) => product.id === removed.id)).toBe(false);
  });

  test("ne touche pas à des données illisibles (et ne pose pas le drapeau)", async () => {
    window.localStorage.setItem(STORAGE_KEY, "{pas du json");

    const { result } = await mountApp();

    expect(result.current.products).toHaveLength(0);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("{pas du json");
    expect(window.localStorage.getItem(CATALOG_SEED_KEY)).toBeNull();
  });

  test("un prix modifié sur un produit de la liste est conservé", async () => {
    const { result } = await mountApp();
    const box = result.current.products.find((product) => product.name === "Box Katorzinha")!;

    act(() => {
      result.current.updateProduct(box.id, {
        name: box.name,
        category: box.category,
        unitPrice: 39000,
        description: box.description,
      });
    });

    await waitFor(() =>
      expect(savedProducts().find((product: { id: string }) => product.id === box.id).unitPrice).toBe(39000),
    );
  });
});
