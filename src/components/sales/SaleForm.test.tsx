import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SaleForm } from "./SaleForm";
import type { Product } from "../../types";

const { addSale, appState } = vi.hoisted(() => ({
  addSale: vi.fn(),
  appState: { products: [] as Product[], isHydrated: true },
}));

vi.mock("../../context/AppContext", () => ({
  useApp: () => ({ ...appState, addSale }),
}));

const apple: Product = {
  id: "p1",
  name: "Maçã",
  category: "Frutas desidratadas",
  unitPrice: 10,
  description: "Maçã desidratada",
  createdAt: "2026-01-01T00:00:00.000Z",
};

describe("SaleForm (accessibilité)", () => {
  beforeEach(() => {
    addSale.mockReset();
    appState.products = [apple];
    appState.isHydrated = true;
  });

  test("signale les champs obligatoires", () => {
    render(<SaleForm />);

    expect(screen.getByText("Campos marcados com * são obrigatórios.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Produto/)).toBeRequired();
    expect(screen.getByLabelText(/^Quantidade/)).toBeRequired();
    expect(screen.getByLabelText(/^Data da venda/)).toBeRequired();
  });

  test("produit manquant : erreur reliée au select, aria-invalid et focus", async () => {
    const user = userEvent.setup();
    render(<SaleForm />);
    const product = screen.getByLabelText(/^Produto/);

    await user.click(screen.getByRole("button", { name: "Salvar venda" }));

    expect(addSale).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Selecione um produto em cada linha.");
    expect(product).toHaveAttribute("aria-invalid", "true");
    expect(product).toHaveAccessibleDescription("Selecione um produto em cada linha.");
    expect(product).toHaveFocus();
  });

  test("quantité invalide : focus sur le champ quantité", async () => {
    const user = userEvent.setup();
    render(<SaleForm />);

    await user.selectOptions(screen.getByLabelText(/^Produto/), "p1");
    await user.clear(screen.getByLabelText(/^Quantidade/));
    await user.type(screen.getByLabelText(/^Quantidade/), "0");
    await user.click(screen.getByRole("button", { name: "Salvar venda" }));

    expect(addSale).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Quantidade/)).toHaveFocus();
    expect(screen.getByLabelText(/^Quantidade/)).toHaveAttribute("aria-invalid", "true");
  });

  test("client manquant pour une vente à crédit : focus sur « Cliente »", async () => {
    const user = userEvent.setup();
    render(<SaleForm />);

    await user.selectOptions(screen.getByLabelText(/^Produto/), "p1");
    await user.click(screen.getByRole("button", { name: "Salvar venda" }));

    expect(addSale).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Cliente/)).toHaveFocus();
  });

  test("paiement supérieur au total : focus sur « Recebido agora »", async () => {
    const user = userEvent.setup();
    render(<SaleForm />);

    await user.selectOptions(screen.getByLabelText(/^Produto/), "p1");
    await user.type(screen.getByLabelText(/^Recebido agora/), "999");
    await user.click(screen.getByRole("button", { name: "Salvar venda" }));

    expect(addSale).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Recebido agora/)).toHaveFocus();
  });

  test("vente valide : appelle addSale et annonce le succès", async () => {
    const user = userEvent.setup();
    render(<SaleForm />);

    await user.selectOptions(screen.getByLabelText(/^Produto/), "p1");
    await user.type(screen.getByLabelText(/^Recebido agora/), "10");
    await user.click(screen.getByRole("button", { name: "Salvar venda" }));

    expect(addSale).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Venda registrada.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("ajout d'une ligne : focus sur son produit et annonce", async () => {
    const user = userEvent.setup();
    render(<SaleForm />);

    await user.click(screen.getByRole("button", { name: "Adicionar item" }));

    const products = screen.getAllByLabelText(/^Produto/);
    expect(products).toHaveLength(2);
    expect(products[1]).toHaveFocus();
    expect(screen.getByText(/Item adicionado/)).toBeInTheDocument();
  });

  test("retrait d'une ligne : bouton numéroté, focus sur la ligne voisine, annonce", async () => {
    const user = userEvent.setup();
    render(<SaleForm />);
    await user.click(screen.getByRole("button", { name: "Adicionar item" }));

    const removeSecond = screen.getByRole("button", { name: "Remover item 2 da venda" });
    expect(removeSecond).toHaveTextContent("Remover");

    await user.click(removeSecond);

    const products = screen.getAllByLabelText(/^Produto/);
    expect(products).toHaveLength(1);
    expect(products[0]).toHaveFocus();
    expect(screen.getByText("Item removido.")).toBeInTheDocument();
  });
});

describe("SaleForm — filtro de categoria para produtos", () => {
  const box: Product = {
    id: "box1",
    name: "Box Katorzinha",
    category: "Boxes e conjuntos",
    unitPrice: 36200,
    description: "Box",
    createdAt: "2026-01-02T00:00:00.000Z",
  };
  const chaMenta: Product = {
    id: "cha1",
    name: "Chá de menta",
    category: "Chás e infusões",
    unitPrice: 1550,
    description: "Chá",
    createdAt: "2026-01-03T00:00:00.000Z",
  };

  beforeEach(() => {
    addSale.mockReset();
    appState.products = [apple, box, chaMenta];
    appState.isHydrated = true;
  });

  function productNames() {
    return [...(screen.getByLabelText(/^Produto/) as HTMLSelectElement).options]
      .filter((option) => option.value)
      .map((option) => option.textContent ?? "");
  }

  test("sem filtro, lista todos os produtos em ordem alfabética", () => {
    render(<SaleForm />);

    expect(productNames()).toEqual([
      expect.stringContaining("Box Katorzinha"),
      expect.stringContaining("Chá de menta"),
      expect.stringContaining("Maçã"),
    ]);
  });

  test("escolher a categoria mostra só os produtos ligados a ela, e anuncia", async () => {
    const user = userEvent.setup();
    render(<SaleForm />);

    await user.selectOptions(screen.getByLabelText("Categoria"), "Boxes e conjuntos");

    expect(productNames()).toEqual([expect.stringContaining("Box Katorzinha")]);
    expect(screen.getByText("1 produto em Boxes e conjuntos.")).toBeInTheDocument();
  });

  test("vende um produto da categoria filtrada", async () => {
    const user = userEvent.setup();
    render(<SaleForm />);

    await user.selectOptions(screen.getByLabelText("Categoria"), "Boxes e conjuntos");
    await user.selectOptions(screen.getByLabelText(/^Produto/), "box1");
    await user.type(screen.getByLabelText(/^Recebido agora/), "36200");
    await user.click(screen.getByRole("button", { name: "Salvar venda" }));

    expect(addSale).toHaveBeenCalledTimes(1);
    expect(addSale.mock.calls[0][0].items[0]).toMatchObject({
      productId: "box1",
      productName: "Box Katorzinha",
      category: "Boxes e conjuntos",
      unitPrice: 36200,
    });
  });

  test("trocar de categoria limpa um produto que não pertence a ela", async () => {
    const user = userEvent.setup();
    render(<SaleForm />);
    await user.selectOptions(screen.getByLabelText("Categoria"), "Boxes e conjuntos");
    await user.selectOptions(screen.getByLabelText(/^Produto/), "box1");

    await user.selectOptions(screen.getByLabelText("Categoria"), "Chás e infusões");

    expect(screen.getByLabelText(/^Produto/)).toHaveValue("");
    expect(productNames()).toEqual([expect.stringContaining("Chá de menta")]);
  });

  test("« Todas » mantém o produto escolhido e volta a listar tudo", async () => {
    const user = userEvent.setup();
    render(<SaleForm />);
    await user.selectOptions(screen.getByLabelText("Categoria"), "Boxes e conjuntos");
    await user.selectOptions(screen.getByLabelText(/^Produto/), "box1");

    await user.selectOptions(screen.getByLabelText("Categoria"), "");

    expect(screen.getByLabelText(/^Produto/)).toHaveValue("box1");
    expect(productNames()).toHaveLength(3);
    expect(screen.getByText("Todos os produtos listados.")).toBeInTheDocument();
  });
});
