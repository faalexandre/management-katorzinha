import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ProductForm } from "./ProductForm";
import type { Product } from "../../types";

const { addProduct, updateProduct, appState } = vi.hoisted(() => ({
  addProduct: vi.fn(),
  updateProduct: vi.fn(),
  appState: { isHydrated: true, products: [] as Product[] },
}));

vi.mock("../../context/AppContext", () => ({
  useApp: () => ({ ...appState, addProduct, updateProduct }),
}));

async function fillExceptPrice(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^Nome do produto/), "Banana");
  await user.selectOptions(screen.getByLabelText(/^Categoria/), "Frutas desidratadas");
  await user.type(screen.getByLabelText(/^Descrição/), "Banana desidratada");
}

describe("ProductForm (accessibilité)", () => {
  beforeEach(() => {
    addProduct.mockReset();
    updateProduct.mockReset();
    appState.isHydrated = true;
    appState.products = [];
  });

  test("signale les champs obligatoires et laisse la photo facultative", () => {
    render(<ProductForm />);

    expect(screen.getByText("Campos marcados com * são obrigatórios.")).toBeInTheDocument();
    for (const label of [/^Nome do produto/, /^Categoria/, /^Preço de venda/, /^Descrição/]) {
      expect(screen.getByLabelText(label)).toBeRequired();
    }
    expect(screen.getByLabelText(/^Foto/)).not.toBeRequired();
  });

  test("prix invalide : erreur reliée au champ, aria-invalid et focus", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);
    await fillExceptPrice(user);

    await user.click(screen.getByRole("button", { name: "Adicionar produto" }));

    const price = screen.getByLabelText(/^Preço de venda/);
    expect(addProduct).not.toHaveBeenCalled();
    expect(price).toHaveAttribute("aria-invalid", "true");
    expect(price).toHaveAccessibleDescription("Informe um preço maior que zero.");
    expect(price).toHaveFocus();
  });

  test("catégorie manquante : focus sur le select", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);
    await user.type(screen.getByLabelText(/^Nome do produto/), "Banana");

    await user.click(screen.getByRole("button", { name: "Adicionar produto" }));

    expect(addProduct).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Categoria/)).toHaveFocus();
    expect(screen.getByRole("alert")).toHaveTextContent("Selecione uma categoria.");
  });

  test("produit valide : appelle addProduct, annonce le succès et vide le formulaire", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);
    await fillExceptPrice(user);
    fireEvent.change(screen.getByLabelText(/^Preço de venda/), { target: { value: "12.5" } });

    await user.click(screen.getByRole("button", { name: "Adicionar produto" }));

    expect(addProduct).toHaveBeenCalledWith({
      name: "Banana",
      category: "Frutas desidratadas",
      unitPrice: 12.5,
      description: "Banana desidratada",
    });
    expect(screen.getByText("Produto cadastrado.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Nome do produto/)).toHaveValue("");
  });
});

describe("ProductForm — escolher o produto da lista ou registrar um novo", () => {
  const catalog = (id: string, name: string, category: Product["category"], unitPrice: number): Product => ({
    id,
    name,
    category,
    unitPrice,
    description: `${category} · Desidratados da Katorzinha`,
    createdAt: "2026-01-01T00:00:00.000Z",
  });

  beforeEach(() => {
    addProduct.mockReset();
    updateProduct.mockReset();
    appState.isHydrated = true;
    appState.products = [
      catalog("box", "Box Katorzinha", "Boxes e conjuntos", 36200),
      catalog("mini", "Mini box frutos", "Boxes e conjuntos", 25500),
      catalog("cha", "Chá de menta", "Chás e infusões", 1550),
    ];
  });

  function productOptions() {
    return [...(screen.getByLabelText(/^Nome do produto/) as HTMLSelectElement).options].map(
      (option) => option.textContent,
    );
  }

  test("a categoria vem primeiro e o produto só é liberado depois dela", () => {
    render(<ProductForm />);

    const labels = screen.getAllByText(/^(Categoria|Nome do produto|Preço de venda)/).map((el) => el.textContent?.trim());
    expect(labels.indexOf("Categoria *")).toBeLessThan(labels.findIndex((text) => text?.startsWith("Nome do produto")));

    const name = screen.getByLabelText(/^Nome do produto/);
    expect(name).toBeDisabled();
    expect(name).toHaveAccessibleDescription("Escolha primeiro a categoria para ver os produtos.");
  });

  test("escolher a categoria lista só os produtos dela, mais « Registrar novo produto »", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);

    await user.selectOptions(screen.getByLabelText(/^Categoria/), "Boxes e conjuntos");

    expect(screen.getByLabelText(/^Nome do produto/)).toBeEnabled();
    expect(productOptions()).toEqual([
      "Selecione um produto",
      "Box Katorzinha",
      "Mini box frutos",
      "+ Registrar novo produto",
    ]);
    expect(screen.getByLabelText(/^Nome do produto/)).toHaveAccessibleDescription("2 produtos nesta categoria.");
  });

  test("escolher um produto preenche o preço e os dados, e o botão passa a « Atualizar produto »", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);
    await user.selectOptions(screen.getByLabelText(/^Categoria/), "Boxes e conjuntos");

    await user.selectOptions(screen.getByLabelText(/^Nome do produto/), "box");

    expect(screen.getByLabelText(/^Preço de venda/)).toHaveValue(36200);
    expect(screen.getByLabelText(/^Descrição/)).toHaveValue("Boxes e conjuntos · Desidratados da Katorzinha");
    expect(screen.getByRole("button", { name: "Atualizar produto" })).toBeInTheDocument();
    expect(screen.getByText(/ao salvar, o preço e os dados de “Box Katorzinha” serão atualizados/)).toBeInTheDocument();
  });

  test("ajustar só o preço atualiza o produto (sem criar outro) e mantém a categoria para o próximo", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);
    await user.selectOptions(screen.getByLabelText(/^Categoria/), "Boxes e conjuntos");
    await user.selectOptions(screen.getByLabelText(/^Nome do produto/), "box");

    fireEvent.change(screen.getByLabelText(/^Preço de venda/), { target: { value: "38000" } });
    await user.click(screen.getByRole("button", { name: "Atualizar produto" }));

    expect(addProduct).not.toHaveBeenCalled();
    expect(updateProduct).toHaveBeenCalledWith("box", {
      name: "Box Katorzinha",
      category: "Boxes e conjuntos",
      unitPrice: 38000,
      description: "Boxes e conjuntos · Desidratados da Katorzinha",
    });
    expect(screen.getByText("Produto atualizado: Box Katorzinha.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Categoria/)).toHaveValue("Boxes e conjuntos");
    expect(screen.getByLabelText(/^Nome do produto/)).toHaveValue("");
    expect(screen.getByLabelText(/^Preço de venda/)).toHaveValue(null);
  });

  test("trocar de categoria limpa o produto escolhido e o que foi preenchido", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);
    await user.selectOptions(screen.getByLabelText(/^Categoria/), "Boxes e conjuntos");
    await user.selectOptions(screen.getByLabelText(/^Nome do produto/), "box");

    await user.selectOptions(screen.getByLabelText(/^Categoria/), "Chás e infusões");

    expect(screen.getByLabelText(/^Nome do produto/)).toHaveValue("");
    expect(productOptions()).toEqual(["Selecione um produto", "Chá de menta", "+ Registrar novo produto"]);
    expect(screen.getByLabelText(/^Preço de venda/)).toHaveValue(null);
  });

  test("« Registrar novo produto » abre o campo de nome, com o foco, na categoria escolhida", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);
    await user.selectOptions(screen.getByLabelText(/^Categoria/), "Boxes e conjuntos");

    await user.selectOptions(screen.getByLabelText(/^Nome do produto/), "+ Registrar novo produto");

    const name = screen.getByLabelText(/^Nome do produto/);
    expect(name.tagName).toBe("INPUT");
    expect(name).toHaveFocus();
    expect(screen.getByLabelText(/^Categoria/)).toHaveValue("Boxes e conjuntos");
    expect(screen.getByRole("button", { name: "Adicionar produto" })).toBeInTheDocument();
  });

  test("registra um produto novo na categoria escolhida", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);
    await user.selectOptions(screen.getByLabelText(/^Categoria/), "Boxes e conjuntos");
    await user.selectOptions(screen.getByLabelText(/^Nome do produto/), "+ Registrar novo produto");

    await user.type(screen.getByLabelText(/^Nome do produto/), "Box Natal");
    fireEvent.change(screen.getByLabelText(/^Preço de venda/), { target: { value: "41000" } });
    await user.type(screen.getByLabelText(/^Descrição/), "Edição de fim de ano");
    await user.click(screen.getByRole("button", { name: "Adicionar produto" }));

    expect(updateProduct).not.toHaveBeenCalled();
    expect(addProduct).toHaveBeenCalledWith({
      name: "Box Natal",
      category: "Boxes e conjuntos",
      unitPrice: 41000,
      description: "Edição de fim de ano",
    });
    expect(screen.getByText("Produto cadastrado.")).toBeInTheDocument();
    // Volta à lista, na mesma categoria, pronta para o próximo.
    expect(screen.getByLabelText(/^Nome do produto/).tagName).toBe("SELECT");
    expect(screen.getByLabelText(/^Categoria/)).toHaveValue("Boxes e conjuntos");
  });

  test("« Voltar à lista de produtos » desfaz o novo cadastro e devolve o foco à lista", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);
    await user.selectOptions(screen.getByLabelText(/^Categoria/), "Chás e infusões");
    await user.selectOptions(screen.getByLabelText(/^Nome do produto/), "+ Registrar novo produto");
    await user.type(screen.getByLabelText(/^Nome do produto/), "Rascunho");

    await user.click(screen.getByRole("button", { name: "Voltar à lista de produtos" }));

    const name = screen.getByLabelText(/^Nome do produto/);
    expect(name.tagName).toBe("SELECT");
    expect(name).toHaveValue("");
    expect(name).toHaveFocus();
  });

  test("uma categoria sem produtos abre direto o campo para registrar um novo", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);

    await user.selectOptions(screen.getByLabelText(/^Categoria/), "Outros");

    const name = screen.getByLabelText(/^Nome do produto/);
    expect(name.tagName).toBe("INPUT");
    expect(name).toBeEnabled();
  });

  test("recusa um nome que já existe e orienta a escolher o produto na lista", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);
    await user.selectOptions(screen.getByLabelText(/^Categoria/), "Boxes e conjuntos");
    await user.selectOptions(screen.getByLabelText(/^Nome do produto/), "+ Registrar novo produto");

    await user.type(screen.getByLabelText(/^Nome do produto/), "  box KATORZINHA ");
    fireEvent.change(screen.getByLabelText(/^Preço de venda/), { target: { value: "1000" } });
    await user.type(screen.getByLabelText(/^Descrição/), "x");
    await user.click(screen.getByRole("button", { name: "Adicionar produto" }));

    expect(addProduct).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Já existe um produto com esse nome.");
    expect(screen.getByLabelText(/^Nome do produto/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/^Nome do produto/)).toHaveFocus();
  });

  test("sem produto escolhido, o erro leva o foco à lista", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);
    await user.selectOptions(screen.getByLabelText(/^Categoria/), "Boxes e conjuntos");

    await user.click(screen.getByRole("button", { name: "Adicionar produto" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Selecione um produto da lista");
    expect(screen.getByLabelText(/^Nome do produto/)).toHaveFocus();
  });

  test("sem categoria, o erro leva o foco à categoria", async () => {
    const user = userEvent.setup();
    render(<ProductForm />);

    await user.click(screen.getByRole("button", { name: "Adicionar produto" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Selecione uma categoria.");
    expect(screen.getByLabelText(/^Categoria/)).toHaveFocus();
  });
});
