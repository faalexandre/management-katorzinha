import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ExpenseForm } from "./ExpenseForm";
import type { Product } from "../../types";

// `vi.hoisted` permet d'utiliser ces variables dans la factory de `vi.mock`
// (les `vi.mock` sont remontés en haut du fichier à l'exécution).
const { addExpense, addProduct, appState } = vi.hoisted(() => ({
  addExpense: vi.fn(),
  addProduct: vi.fn(),
  appState: { isHydrated: true, products: [] as Product[] },
}));

// On remplace le contexte : ExpenseForm n'a plus besoin du provider.
vi.mock("../../context/AppContext", () => ({
  useApp: () => ({
    addExpense,
    addProduct,
    isHydrated: appState.isHydrated,
    products: appState.products,
  }),
}));

const TODAY = "2026-03-15";

function getFields() {
  return {
    amount: screen.getByLabelText(/^Montante \(Kz\)/) as HTMLInputElement,
    category: screen.getByLabelText(/^Categoria/) as HTMLSelectElement,
    description: screen.getByLabelText(/^Descrição/) as HTMLInputElement,
    date: screen.getByLabelText(/^Data/) as HTMLInputElement,
    submit: screen.getByRole("button", { name: "Adicionar despesa" }),
  };
}

describe("ExpenseForm", () => {
  beforeEach(() => {
    // On ne fige que `Date` pour que la date par défaut soit déterministe
    // sans bloquer les timers utilisés par user-event.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 15, 12, 0, 0));
    appState.isHydrated = true;
    appState.products = [];
    addExpense.mockClear();
    addProduct.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("affichage", () => {
    test("affiche tous les champs et le bouton de soumission", () => {
      render(<ExpenseForm />);
      const { amount, category, description, date, submit } = getFields();

      expect(amount).toBeInTheDocument();
      expect(amount).toHaveAttribute("type", "number");
      expect(amount).toBeRequired();
      expect(category).toBeInTheDocument();
      expect(description).toBeInTheDocument();
      expect(date).toBeInTheDocument();
      expect(date).toHaveAttribute("type", "date");
      expect(submit).toBeInTheDocument();
      expect(submit).toBeEnabled();
    });

    test("pré-remplit la date du jour et laisse les autres champs vides", () => {
      render(<ExpenseForm />);
      const { amount, category, description, date } = getFields();

      expect(date).toHaveValue(TODAY);
      expect(amount).toHaveValue(null);
      expect(category).toHaveValue("");
      expect(description).toHaveValue("");
    });

    test("propose les catégories de dépense", () => {
      render(<ExpenseForm />);

      for (const name of [
        "Frutas desidratadas",
        "Chás e infusões",
        "Temperos e especiarias",
        "Bombons e doces",
        "Snacks e energéticos",
        "Boxes e conjuntos",
        "Mel, óleos e conservas",
        "Outros",
      ]) {
        expect(screen.getByRole("option", { name })).toBeInTheDocument();
      }
    });

    test("désactive le bouton tant que les données ne sont pas hydratées", async () => {
      appState.isHydrated = false;
      render(<ExpenseForm />);

      expect(getFields().submit).toBeDisabled();
    });
  });

  describe("soumission valide", () => {
    async function fillValidForm() {
      const user = userEvent.setup();
      const { amount, category, description, date, submit } = getFields();

      await user.type(amount, "42.5");
      await user.selectOptions(category, "Frutas desidratadas");
      await user.type(description, "  Caixa de laranjas  ");
      fireEvent.change(date, { target: { value: "2026-03-10" } });

      return { user, submit };
    }

    test("appelle addExpense avec les bonnes valeurs", async () => {
      render(<ExpenseForm />);
      const { user, submit } = await fillValidForm();

      await user.click(submit);

      expect(addExpense).toHaveBeenCalledTimes(1);
      expect(addExpense).toHaveBeenCalledWith({
        amount: 42.5, // converti en nombre
        category: "Frutas desidratadas",
        description: "Caixa de laranjas", // espaces retirés par trim()
        date: "2026-03-10",
      });
    });

    test("annonce le succès via un message role=status, effacé à la saisie suivante", async () => {
      render(<ExpenseForm />);
      const { user, submit } = await fillValidForm();

      await user.click(submit);

      expect(screen.getByText("Despesa adicionada.")).toBeInTheDocument();

      await user.type(getFields().amount, "5");

      expect(screen.queryByText("Despesa adicionada.")).not.toBeInTheDocument();
    });

    test("réinitialise le formulaire après une soumission réussie", async () => {
      render(<ExpenseForm />);
      const { user, submit } = await fillValidForm();

      await user.click(submit);

      const { amount, category, description, date } = getFields();
      expect(amount).toHaveValue(null);
      expect(category).toHaveValue("");
      expect(description).toHaveValue("");
      expect(date).toHaveValue(TODAY); // retour à la date du jour
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });

  describe("montant vide ou invalide", () => {
    test("un montant vide bloque la soumission et affiche l'erreur", async () => {
      const user = userEvent.setup();
      render(<ExpenseForm />);
      const { category, description, submit } = getFields();

      await user.selectOptions(category, "Outros");
      await user.type(description, "Sans montant");
      await user.click(submit);

      expect(addExpense).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Informe um valor maior que zero.",
      );
    });

    test("relie l'erreur au champ (aria-invalid, aria-describedby) et y place le focus", async () => {
      const user = userEvent.setup();
      render(<ExpenseForm />);
      const { amount, category, description, submit } = getFields();
      await user.selectOptions(category, "Frutas desidratadas");
      await user.type(description, "Teste");

      expect(amount).not.toHaveAttribute("aria-invalid");

      await user.click(submit);

      expect(amount).toHaveAttribute("aria-invalid", "true");
      expect(amount).toHaveAccessibleDescription("Informe um valor maior que zero.");
      expect(amount).toHaveFocus();
    });

    // `fireEvent.submit` contourne la validation native du navigateur :
    // cela teste la validation propre au composant (message d'erreur + garde-fou).
    test.each([
      ["vide", ""],
      ["zéro", "0"],
      ["négatif", "-5"],
    ])("un montant %s n'appelle pas addExpense et affiche une erreur", (_label, value) => {
      const { container } = render(<ExpenseForm />);
      const { amount, category, description } = getFields();

      fireEvent.change(amount, { target: { value } });
      fireEvent.change(category, { target: { value: "Temperos e especiarias" } });
      fireEvent.change(description, { target: { value: "Teste" } });
      fireEvent.submit(container.querySelector("form")!);

      expect(addExpense).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Informe um valor maior que zero.",
      );
      // Le formulaire n'est pas réinitialisé : l'utilisateur ne perd pas sa saisie.
      expect(description).toHaveValue("Teste");
      expect(category).toHaveValue("Temperos e especiarias");
    });

    test("efface le message d'erreur après une soumission corrigée", async () => {
      const user = userEvent.setup();
      const { container } = render(<ExpenseForm />);
      const { amount, category, description, submit } = getFields();

      fireEvent.change(amount, { target: { value: "0" } });
      fireEvent.change(category, { target: { value: "Frutas desidratadas" } });
      fireEvent.change(description, { target: { value: "Teste" } });
      fireEvent.submit(container.querySelector("form")!);
      expect(screen.getByRole("alert")).toBeInTheDocument();

      await user.clear(amount);
      await user.type(amount, "10");
      await user.click(submit);

      expect(addExpense).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });

  test("n'appelle pas addExpense si les données ne sont pas hydratées", () => {
    appState.isHydrated = false;
    const { container } = render(<ExpenseForm />);
    const { amount, category, description } = getFields();

    fireEvent.change(amount, { target: { value: "10" } });
    fireEvent.change(category, { target: { value: "Frutas desidratadas" } });
    fireEvent.change(description, { target: { value: "Teste" } });
    fireEvent.submit(container.querySelector("form")!);

    expect(addExpense).not.toHaveBeenCalled();
  });

  describe("categoria sem selecionar", () => {
    test("bloqueia o envio e leva o foco à categoria", async () => {
      const user = userEvent.setup();
      render(<ExpenseForm />);
      const { amount, description, category, submit } = getFields();
      await user.type(amount, "10");
      await user.type(description, "Teste");

      await user.click(submit);

      expect(addExpense).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent("Selecione uma categoria.");
      expect(category).toHaveAttribute("aria-invalid", "true");
      expect(category).toHaveFocus();
    });

    test("bloqueia a descrição vazia", async () => {
      const user = userEvent.setup();
      render(<ExpenseForm />);
      const { amount, category, submit } = getFields();
      await user.selectOptions(category, "Outros");
      await user.type(amount, "10");

      await user.click(submit);

      expect(addExpense).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent("Informe a descrição da despesa.");
      expect(getFields().description).toHaveFocus();
    });
  });

  describe("produtos ligados à categoria", () => {
    const product = (id: string, name: string, category: Product["category"]): Product => ({
      id,
      name,
      category,
      unitPrice: 1000,
      description: "x",
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    beforeEach(() => {
      appState.products = [
        product("box", "Box Katorzinha", "Boxes e conjuntos"),
        product("mini", "Mini box frutos", "Boxes e conjuntos"),
        product("cha", "Chá de menta", "Chás e infusões"),
      ];
    });

    function productSelect() {
      return screen.getByLabelText("Produto (opcional)") as HTMLSelectElement;
    }

    function productOptions() {
      return [...productSelect().options].map((option) => option.textContent);
    }

    test("a categoria vem primeiro; o produto fica bloqueado até escolhê-la", () => {
      render(<ExpenseForm />);

      const labels = screen
        .getAllByText(/^(Categoria|Produto \(opcional\)|Montante)/)
        .map((element) => element.textContent?.trim());
      expect(labels.findIndex((text) => text?.startsWith("Categoria"))).toBeLessThan(
        labels.findIndex((text) => text?.startsWith("Produto")),
      );
      expect(productSelect()).toBeDisabled();
      expect(productSelect()).toHaveAccessibleDescription(
        "Escolha primeiro a categoria para ver os produtos.",
      );
    });

    test("ao escolher a categoria aparecem os nomes dos produtos relacionados", async () => {
      const user = userEvent.setup();
      render(<ExpenseForm />);

      await user.selectOptions(getFields().category, "Boxes e conjuntos");

      expect(productSelect()).toBeEnabled();
      expect(productOptions()).toEqual([
        "Sem produto específico",
        "Box Katorzinha",
        "Mini box frutos",
        "+ Registrar novo produto",
      ]);
      expect(productSelect()).toHaveAccessibleDescription("2 produtos nesta categoria.");
    });

    test("a despesa guarda o produto escolhido", async () => {
      const user = userEvent.setup();
      render(<ExpenseForm />);
      await user.selectOptions(getFields().category, "Boxes e conjuntos");
      await user.selectOptions(productSelect(), "Box Katorzinha");
      await user.type(getFields().amount, "36200");
      await user.type(getFields().description, "Compra de caixas");

      await user.click(getFields().submit);

      expect(addExpense).toHaveBeenCalledWith({
        amount: 36200,
        category: "Boxes e conjuntos",
        productName: "Box Katorzinha",
        description: "Compra de caixas",
        date: TODAY,
      });
    });

    test("o produto é opcional : sem escolha, a despesa não tem productName", async () => {
      const user = userEvent.setup();
      render(<ExpenseForm />);
      await user.selectOptions(getFields().category, "Boxes e conjuntos");
      await user.type(getFields().amount, "500");
      await user.type(getFields().description, "Despesa geral");

      await user.click(getFields().submit);

      expect(addExpense.mock.calls[0][0]).not.toHaveProperty("productName");
    });

    test("trocar de categoria limpa o produto escolhido", async () => {
      const user = userEvent.setup();
      render(<ExpenseForm />);
      await user.selectOptions(getFields().category, "Boxes e conjuntos");
      await user.selectOptions(productSelect(), "Box Katorzinha");

      await user.selectOptions(getFields().category, "Chás e infusões");

      expect(productSelect()).toHaveValue("");
      expect(productOptions()).toEqual(["Sem produto específico", "Chá de menta", "+ Registrar novo produto"]);
    });

    test("« Registrar novo produto » abre o cadastro na categoria, com o foco no nome", async () => {
      const user = userEvent.setup();
      render(<ExpenseForm />);
      await user.selectOptions(getFields().category, "Boxes e conjuntos");

      await user.selectOptions(productSelect(), "+ Registrar novo produto");

      expect(screen.getByRole("group", { name: "Novo produto em Boxes e conjuntos" })).toBeInTheDocument();
      expect(screen.getByLabelText(/^Nome do novo produto/)).toHaveFocus();
    });

    test("adiciona o produto novo, seleciona-o e anuncia", async () => {
      const user = userEvent.setup();
      render(<ExpenseForm />);
      await user.selectOptions(getFields().category, "Boxes e conjuntos");
      await user.selectOptions(productSelect(), "+ Registrar novo produto");

      await user.type(screen.getByLabelText(/^Nome do novo produto/), "  Box Natal ");
      fireEvent.change(screen.getByLabelText(/^Preço de venda \(Kz\)/), { target: { value: "41000" } });
      await user.click(screen.getByRole("button", { name: "Adicionar produto" }));

      expect(addProduct).toHaveBeenCalledWith({
        name: "Box Natal",
        category: "Boxes e conjuntos",
        unitPrice: 41000,
        description: "Boxes e conjuntos · Desidratados da Katorzinha",
      });
      expect(screen.queryByRole("group", { name: /Novo produto em/ })).not.toBeInTheDocument();
      expect(screen.getByText("Produto cadastrado: Box Natal. Ele já está selecionado.")).toBeInTheDocument();
      expect(productSelect()).toHaveFocus();
    });

    test("Enter no cadastro do produto não envia a despesa", async () => {
      const user = userEvent.setup();
      render(<ExpenseForm />);
      await user.selectOptions(getFields().category, "Boxes e conjuntos");
      await user.selectOptions(productSelect(), "+ Registrar novo produto");
      await user.type(screen.getByLabelText(/^Nome do novo produto/), "Box Natal");
      fireEvent.change(screen.getByLabelText(/^Preço de venda \(Kz\)/), { target: { value: "41000" } });

      await user.type(screen.getByLabelText(/^Preço de venda \(Kz\)/), "{Enter}");

      expect(addExpense).not.toHaveBeenCalled();
      expect(addProduct).toHaveBeenCalledTimes(1);
    });

    test.each([
      ["nome vazio", "", "1000", "Informe o nome do novo produto."],
      ["nome já existente (sem acento ou maiúsculas)", "box katorzinha", "1000", "Já existe um produto com esse nome."],
      ["preço zero", "Box Natal", "0", "Informe um preço maior que zero."],
    ])("recusa %s", async (_label, name, price, message) => {
      const user = userEvent.setup();
      render(<ExpenseForm />);
      await user.selectOptions(getFields().category, "Boxes e conjuntos");
      await user.selectOptions(productSelect(), "+ Registrar novo produto");
      if (name) await user.type(screen.getByLabelText(/^Nome do novo produto/), name);
      fireEvent.change(screen.getByLabelText(/^Preço de venda \(Kz\)/), { target: { value: price } });

      await user.click(screen.getByRole("button", { name: "Adicionar produto" }));

      expect(addProduct).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent(message);
    });

    test("« Cancelar » fecha o cadastro e devolve o foco à lista", async () => {
      const user = userEvent.setup();
      render(<ExpenseForm />);
      await user.selectOptions(getFields().category, "Boxes e conjuntos");
      await user.selectOptions(productSelect(), "+ Registrar novo produto");

      await user.click(screen.getByRole("button", { name: "Cancelar" }));

      expect(screen.queryByRole("group", { name: /Novo produto em/ })).not.toBeInTheDocument();
      expect(productSelect()).toHaveFocus();
      expect(productSelect()).toHaveValue("");
    });

    test("não deixa salvar a despesa com o cadastro do produto aberto", async () => {
      const user = userEvent.setup();
      render(<ExpenseForm />);
      await user.selectOptions(getFields().category, "Boxes e conjuntos");
      await user.selectOptions(productSelect(), "+ Registrar novo produto");
      await user.type(getFields().amount, "10");
      await user.type(getFields().description, "Teste");

      await user.click(getFields().submit);

      expect(addExpense).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent("Termine o cadastro do novo produto");
    });
  });
});

describe("ExpenseForm — categoria Viagem", () => {
  beforeEach(() => {
    appState.isHydrated = true;
    appState.products = [
      {
        id: "box",
        name: "Box Katorzinha",
        category: "Boxes e conjuntos",
        unitPrice: 36200,
        description: "x",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ];
    addExpense.mockClear();
    addProduct.mockReset();
  });

  function productSelect() {
    return screen.getByLabelText("Produto (opcional)") as HTMLSelectElement;
  }

  test("« Viagem » é proposta, logo antes de « Outros »", () => {
    render(<ExpenseForm />);

    const options = [...getFields().category.options].map((option) => option.textContent);

    expect(options).toContain("Viagem");
    expect(options.indexOf("Viagem")).toBe(options.indexOf("Outros") - 1);
  });

  test("viagem não está ligada a um produto: o campo é desativado e explica por quê", async () => {
    const user = userEvent.setup();
    render(<ExpenseForm />);

    await user.selectOptions(getFields().category, "Viagem");

    expect(productSelect()).toBeDisabled();
    expect(productSelect()).toHaveValue("");
    expect([...productSelect().options].map((option) => option.textContent)).toEqual(["Não se aplica"]);
    expect(productSelect()).toHaveAccessibleDescription("Despesas de Viagem não estão ligadas a um produto.");
  });

  test("registra uma despesa de viagem sem produto", async () => {
    const user = userEvent.setup();
    render(<ExpenseForm />);
    await user.selectOptions(getFields().category, "Viagem");
    await user.type(getFields().amount, "85000");
    await user.type(getFields().description, "Passagem para comprar mercadoria");

    await user.click(getFields().submit);

    expect(addExpense).toHaveBeenCalledTimes(1);
    const sent = addExpense.mock.calls[0][0];
    expect(sent).toMatchObject({ amount: 85000, category: "Viagem", description: "Passagem para comprar mercadoria" });
    expect(sent).not.toHaveProperty("productName");
  });

  test("trocar de uma categoria com produto para Viagem limpa o produto escolhido", async () => {
    const user = userEvent.setup();
    render(<ExpenseForm />);
    await user.selectOptions(getFields().category, "Boxes e conjuntos");
    await user.selectOptions(productSelect(), "Box Katorzinha");

    await user.selectOptions(getFields().category, "Viagem");
    await user.type(getFields().amount, "100");
    await user.type(getFields().description, "Teste");
    await user.click(getFields().submit);

    expect(addExpense.mock.calls[0][0]).not.toHaveProperty("productName");
  });

  test("voltar a uma categoria de produto reativa a lista e o cadastro de produto novo", async () => {
    const user = userEvent.setup();
    render(<ExpenseForm />);
    await user.selectOptions(getFields().category, "Viagem");

    await user.selectOptions(getFields().category, "Boxes e conjuntos");

    expect(productSelect()).toBeEnabled();
    expect([...productSelect().options].map((option) => option.textContent)).toContain("+ Registrar novo produto");
  });
});
