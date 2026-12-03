import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ProductList } from "./ProductList";
import type { Product } from "../../types";

const { updateProduct, deleteProduct, appState } = vi.hoisted(() => ({
  updateProduct: vi.fn(),
  deleteProduct: vi.fn(),
  appState: { products: [] as Product[], isHydrated: true },
}));

vi.mock("../../context/AppContext", () => ({
  useApp: () => ({
    ...appState,
    updateProduct,
    deleteProduct,
    addProduct: vi.fn(),
  }),
}));

const banana: Product = {
  id: "p1",
  name: "Banana",
  category: "Frutas desidratadas",
  unitPrice: 2860,
  description: "Banana desidratada",
  createdAt: "2026-01-01T00:00:00.000Z",
};
const manga: Product = {
  id: "p2",
  name: "Manga",
  category: "Frutas desidratadas",
  unitPrice: 2830,
  description: "Manga desidratada",
  photoDataUrl: "data:image/webp;base64,AAAA",
  createdAt: "2026-01-02T00:00:00.000Z",
};

describe("ProductList — modification d'un produit", () => {
  beforeEach(() => {
    updateProduct.mockReset();
    deleteProduct.mockReset();
    appState.products = [banana, manga];
    appState.isHydrated = true;
  });

  test("chaque produit a un bouton « Editar » qui nomme le produit", () => {
    render(<ProductList />);

    const button = screen.getByRole("button", { name: "Editar Banana" });
    expect(button).toHaveTextContent("Editar");
    expect(screen.getByRole("button", { name: "Editar Manga" })).toBeInTheDocument();
  });

  test("ouvre le formulaire pré-rempli à la place de la fiche, avec le focus sur le nom", async () => {
    const user = userEvent.setup();
    render(<ProductList />);

    await user.click(screen.getByRole("button", { name: "Editar Banana" }));

    expect(screen.getByRole("heading", { name: "Editar produto" })).toBeInTheDocument();
    const name = screen.getByLabelText(/^Nome do produto/);
    expect(name).toHaveValue("Banana");
    expect(name).toHaveFocus();
    expect(screen.getByLabelText(/^Categoria/)).toHaveValue("Frutas desidratadas");
    expect(screen.getByLabelText(/^Preço de venda \(Kz\)/)).toHaveValue(2860);
    expect(screen.getByLabelText(/^Descrição/)).toHaveValue("Banana desidratada");
    // La fiche de Banana est remplacée, pas celle de Manga.
    expect(screen.queryByRole("button", { name: "Editar Banana" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Editar Manga" })).toBeInTheDocument();
  });

  test("enregistre : appelle updateProduct, annonce, ferme et rend le focus à « Editar »", async () => {
    const user = userEvent.setup();
    render(<ProductList />);
    await user.click(screen.getByRole("button", { name: "Editar Banana" }));

    fireEvent.change(screen.getByLabelText(/^Preço de venda/), { target: { value: "3000" } });
    await user.selectOptions(screen.getByLabelText(/^Categoria/), "Snacks e energéticos");
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(updateProduct).toHaveBeenCalledWith("p1", {
      name: "Banana",
      category: "Snacks e energéticos",
      unitPrice: 3000,
      description: "Banana desidratada",
    });
    expect(screen.queryByRole("heading", { name: "Editar produto" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Produto atualizado: Banana.");
    expect(screen.getByRole("button", { name: "Editar Banana" })).toHaveFocus();
  });

  test("garde la photo existante et permet de la retirer", async () => {
    const user = userEvent.setup();
    render(<ProductList />);
    await user.click(screen.getByRole("button", { name: "Editar Manga" }));

    expect(screen.getByAltText("Prévia de Manga")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remover foto" }));
    expect(screen.queryByAltText("Prévia de Manga")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    const [, data] = updateProduct.mock.calls[0];
    expect(data).not.toHaveProperty("photoDataUrl");
  });

  test("conserve la photo si on ne la touche pas", async () => {
    const user = userEvent.setup();
    render(<ProductList />);
    await user.click(screen.getByRole("button", { name: "Editar Manga" }));

    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(updateProduct.mock.calls[0][1].photoDataUrl).toBe("data:image/webp;base64,AAAA");
  });

  test("annuler ferme le formulaire sans rien enregistrer", async () => {
    const user = userEvent.setup();
    render(<ProductList />);
    await user.click(screen.getByRole("button", { name: "Editar Banana" }));
    await user.clear(screen.getByLabelText(/^Nome do produto/));
    await user.type(screen.getByLabelText(/^Nome do produto/), "Autre nom");

    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(updateProduct).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Banana" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Editar Banana" })).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Modificação cancelada.");
  });

  test("la touche Échap annule la modification", async () => {
    const user = userEvent.setup();
    render(<ProductList />);
    await user.click(screen.getByRole("button", { name: "Editar Banana" }));

    await user.keyboard("{Escape}");

    expect(updateProduct).not.toHaveBeenCalled();
    expect(screen.queryByRole("heading", { name: "Editar produto" })).not.toBeInTheDocument();
  });

  test("un prix invalide reste dans le formulaire, avec l'erreur liée au champ", async () => {
    const user = userEvent.setup();
    render(<ProductList />);
    await user.click(screen.getByRole("button", { name: "Editar Banana" }));

    fireEvent.change(screen.getByLabelText(/^Preço de venda/), { target: { value: "0" } });
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    const price = screen.getByLabelText(/^Preço de venda/);
    expect(updateProduct).not.toHaveBeenCalled();
    expect(price).toHaveAttribute("aria-invalid", "true");
    expect(price).toHaveFocus();
    expect(screen.getByRole("heading", { name: "Editar produto" })).toBeInTheDocument();
  });

  test("le prix des fiches s'affiche en kwanzas", () => {
    render(<ProductList />);

    const card = screen.getByRole("heading", { name: "Banana" }).closest("li") as HTMLElement;
    expect(within(card).getByText(/2\.860,00\sKz/)).toBeInTheDocument();
  });
});

describe("ProductList — busca, filtro por categoria e preço rápido", () => {
  const box: Product = {
    id: "catalogo-box-katorzinha",
    name: "Box Katorzinha",
    category: "Boxes e conjuntos",
    unitPrice: 36200,
    description: "Boxes e conjuntos · Desidratados da Katorzinha",
    createdAt: "2026-01-03T00:00:00.000Z",
  };
  const chaKatorzinha: Product = {
    id: "catalogo-cha-katorzinha",
    name: "Chá Katorzinha",
    category: "Chás e infusões",
    unitPrice: 2750,
    description: "Chás e infusões · Desidratados da Katorzinha",
    createdAt: "2026-01-04T00:00:00.000Z",
  };

  beforeEach(() => {
    updateProduct.mockReset();
    deleteProduct.mockReset();
    appState.products = [banana, manga, box, chaKatorzinha];
    appState.isHydrated = true;
  });

  test("a busca ignora maiúsculas e acentos", async () => {
    const user = userEvent.setup();
    render(<ProductList />);

    await user.type(screen.getByLabelText("Buscar produto"), "KATORZINHA");

    expect(screen.getByRole("heading", { name: "Box Katorzinha" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Chá Katorzinha" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Banana" })).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText("Buscar produto"));
    await user.type(screen.getByLabelText("Buscar produto"), "cha ");
    expect(screen.getByRole("heading", { name: "Chá Katorzinha" })).toBeInTheDocument();
  });

  test("o filtro de categoria mostra só os produtos ligados a ela", async () => {
    const user = userEvent.setup();
    render(<ProductList />);

    await user.selectOptions(screen.getByLabelText("Filtrar categoria"), "Boxes e conjuntos");

    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "Box Katorzinha" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("1 produto exibido.");
  });

  test("busca e categoria se combinam, e uma busca sem resultado avisa", async () => {
    const user = userEvent.setup();
    render(<ProductList />);

    await user.selectOptions(screen.getByLabelText("Filtrar categoria"), "Chás e infusões");
    await user.type(screen.getByLabelText("Buscar produto"), "box");

    expect(screen.getByText("Nenhum produto encontrado com esses filtros.")).toBeInTheDocument();
  });

  test("« Alterar preço » abre o campo com o valor atual e o foco", async () => {
    const user = userEvent.setup();
    render(<ProductList />);

    await user.click(screen.getByRole("button", { name: "Alterar preço de Box Katorzinha" }));

    const input = screen.getByLabelText("Novo preço (Kz)");
    expect(input).toHaveValue(36200);
    expect(input).toHaveFocus();
    expect(input).toHaveAccessibleDescription("Produto: Box Katorzinha");
  });

  test("salvar o preço atualiza só o preço, anuncia e devolve o foco ao botão", async () => {
    const user = userEvent.setup();
    render(<ProductList />);
    await user.click(screen.getByRole("button", { name: "Alterar preço de Manga" }));

    fireEvent.change(screen.getByLabelText("Novo preço (Kz)"), { target: { value: "3100" } });
    await user.click(screen.getByRole("button", { name: "Salvar preço de Manga" }));

    expect(updateProduct).toHaveBeenCalledWith("p2", {
      name: "Manga",
      category: "Frutas desidratadas",
      unitPrice: 3100,
      description: "Manga desidratada",
      photoDataUrl: "data:image/webp;base64,AAAA", // a foto é mantida
    });
    expect(screen.getByRole("status")).toHaveTextContent(/Preço atualizado: Manga, 3\.100,00\sKz\./);
    expect(screen.getByRole("button", { name: "Alterar preço de Manga" })).toHaveFocus();
  });

  test("preço inválido mantém o campo aberto com erro ligado ao campo", async () => {
    const user = userEvent.setup();
    render(<ProductList />);
    await user.click(screen.getByRole("button", { name: "Alterar preço de Banana" }));

    fireEvent.change(screen.getByLabelText("Novo preço (Kz)"), { target: { value: "0" } });
    await user.click(screen.getByRole("button", { name: "Salvar preço de Banana" }));

    const input = screen.getByLabelText("Novo preço (Kz)");
    expect(updateProduct).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Informe um preço maior que zero.");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveFocus();
  });

  test("Esc cancela a alteração de preço sem salvar", async () => {
    const user = userEvent.setup();
    render(<ProductList />);
    await user.click(screen.getByRole("button", { name: "Alterar preço de Banana" }));

    await user.keyboard("{Escape}");

    expect(updateProduct).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Novo preço (Kz)")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Alterar preço de Banana" })).toHaveFocus();
  });
});
