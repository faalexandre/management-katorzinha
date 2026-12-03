import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ExpenseList } from "./ExpenseList";
import type { Expense } from "../../types";

const { deleteExpense, appState } = vi.hoisted(() => ({
  deleteExpense: vi.fn(),
  appState: { expenses: [] as Expense[], isHydrated: true },
}));

vi.mock("../../context/AppContext", () => ({
  useApp: () => ({ ...appState, deleteExpense }),
}));

function makeExpense(overrides: Partial<Expense>): Expense {
  return {
    id: crypto.randomUUID(),
    amount: 10,
    category: "Frutas",
    description: "Teste",
    date: "2026-03-10",
    ...overrides,
  };
}

/** `count` dépenses réparties sur des jours distincts de mars 2026, la plus récente en premier. */
function makeMany(count: number): Expense[] {
  return Array.from({ length: count }, (_, index) =>
    makeExpense({
      id: `exp-${index}`,
      description: `Despesa ${index}`,
      date: `2026-03-${String(28 - Math.floor(index / 10)).padStart(2, "0")}`,
    }),
  );
}

describe("ExpenseList", () => {
  beforeEach(() => {
    // Nous sommes le 15 mars 2026 : le « mois courant » est 2026-03.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 15, 12, 0, 0));
    deleteExpense.mockClear();
    appState.isHydrated = true;
    appState.expenses = [
      makeExpense({ id: "a", amount: 50, category: "Frutas", description: "Laranjas", date: "2026-03-12" }),
      makeExpense({ id: "b", amount: 50, category: "Carnes", description: "Frango", date: "2026-03-10" }),
    ];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("accessibilité", () => {
    test("expose les dépenses comme une vraie liste", () => {
      render(<ExpenseList />);

      const list = screen.getByRole("list");
      expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    });

    test("le bouton de suppression commence par son texte visible et identifie la dépense", () => {
      render(<ExpenseList />);

      // Deux montants identiques (50) : seule la description les distingue.
      const buttons = screen.getAllByRole("button", { name: /^Excluir/ });
      expect(buttons).toHaveLength(2);
      expect(buttons[0]).toHaveTextContent("Excluir");
      expect(buttons[0]).toHaveAccessibleName(/Laranjas/);
      expect(buttons[1]).toHaveAccessibleName(/Frango/);
    });

    test("supprime, annonce la suppression et replace le focus sur le titre", async () => {
      const user = userEvent.setup();
      render(<ExpenseList />);

      await user.click(screen.getAllByRole("button", { name: /^Excluir/ })[0]);

      expect(deleteExpense).toHaveBeenCalledWith("a");
      expect(screen.getByRole("status")).toHaveTextContent(/Despesa excluída:.*Laranjas/);
      expect(screen.getByRole("heading", { name: "Todas as despesas" })).toHaveFocus();
    });

    test("annonce le nombre de résultats après un filtre de catégorie", async () => {
      const user = userEvent.setup();
      render(<ExpenseList />);

      expect(screen.getByRole("status")).toHaveTextContent(
        "2 despesas encontradas. Mostrando 2.",
      );

      await user.selectOptions(screen.getByLabelText("Filtrar categoria"), "Carnes");

      expect(screen.getByRole("status")).toHaveTextContent(
        "1 despesa encontrada. Mostrando 1.",
      );
    });
  });

  describe("filtre par mois", () => {
    beforeEach(() => {
      appState.expenses = [
        makeExpense({ id: "mar", description: "Mars", date: "2026-03-05" }),
        makeExpense({ id: "feb", description: "Février", date: "2026-02-20" }),
        makeExpense({ id: "jan", description: "Janvier", date: "2026-01-10" }),
      ];
    });

    test("affiche par défaut le mois courant quand il contient des dépenses", () => {
      render(<ExpenseList />);

      expect(screen.getByLabelText("Filtrar período")).toHaveValue("2026-03");
      expect(screen.getAllByRole("listitem")).toHaveLength(1);
      expect(screen.getByText("Mars")).toBeInTheDocument();
    });

    test("affiche tous les mois quand le mois courant est vide", () => {
      vi.setSystemTime(new Date(2026, 6, 1, 12, 0, 0)); // juillet : aucune dépense

      render(<ExpenseList />);

      expect(screen.getByLabelText("Filtrar período")).toHaveValue("");
      expect(screen.getAllByRole("listitem")).toHaveLength(3);
    });

    test("liste les mois disponibles, du plus récent au plus ancien", () => {
      render(<ExpenseList />);

      const options = within(screen.getByLabelText("Filtrar período"))
        .getAllByRole("option")
        .map((option) => option.getAttribute("value"));
      expect(options).toEqual(["", "2026-03", "2026-02", "2026-01"]);
    });

    test("permet de choisir un autre mois ou tous les mois", async () => {
      const user = userEvent.setup();
      render(<ExpenseList />);
      const select = screen.getByLabelText("Filtrar período");

      await user.selectOptions(select, "2026-02");
      expect(screen.getByText("Février")).toBeInTheDocument();
      expect(screen.queryByText("Mars")).not.toBeInTheDocument();

      await user.selectOptions(select, "");
      expect(screen.getAllByRole("listitem")).toHaveLength(3);
    });

    test("affiche un message adapté quand les filtres ne donnent rien", async () => {
      const user = userEvent.setup();
      render(<ExpenseList />);

      await user.selectOptions(screen.getByLabelText("Filtrar categoria"), "Outros");

      expect(
        screen.getByText("Nenhuma despesa encontrada com os filtros selecionados."),
      ).toBeInTheDocument();
    });
  });

  describe("pagination", () => {
    beforeEach(() => {
      appState.expenses = makeMany(120);
    });

    test("n'affiche que 50 lignes au départ et indique combien il en reste", () => {
      render(<ExpenseList />);

      expect(screen.getAllByRole("listitem")).toHaveLength(50);
      expect(
        screen.getByRole("button", { name: "Mostrar mais (70 restantes)" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent(
        "120 despesas encontradas. Mostrando 50.",
      );
    });

    test("« Mostrar mais » ajoute 50 lignes et place le focus sur la première nouvelle", async () => {
      const user = userEvent.setup();
      render(<ExpenseList />);

      await user.click(screen.getByRole("button", { name: /^Mostrar mais/ }));

      const items = screen.getAllByRole("listitem");
      expect(items).toHaveLength(100);
      expect(items[50]).toHaveFocus();
    });

    test("le bouton disparaît quand tout est affiché", async () => {
      const user = userEvent.setup();
      render(<ExpenseList />);

      await user.click(screen.getByRole("button", { name: /^Mostrar mais/ }));
      await user.click(screen.getByRole("button", { name: /^Mostrar mais/ }));

      expect(screen.getAllByRole("listitem")).toHaveLength(120);
      expect(screen.queryByRole("button", { name: /^Mostrar mais/ })).not.toBeInTheDocument();
    });

    test("un changement de filtre revient à la première page", async () => {
      const user = userEvent.setup();
      render(<ExpenseList />);
      await user.click(screen.getByRole("button", { name: /^Mostrar mais/ }));
      expect(screen.getAllByRole("listitem")).toHaveLength(100);

      await user.selectOptions(screen.getByLabelText("Filtrar categoria"), "Frutas");

      expect(screen.getAllByRole("listitem")).toHaveLength(50);
    });
  });
});

describe("ExpenseList — produto da despesa", () => {
  beforeEach(() => {
    deleteExpense.mockClear();
    appState.isHydrated = true;
    appState.expenses = [
      makeExpense({
        id: "com-produto",
        amount: 36200,
        category: "Boxes e conjuntos",
        productName: "Box Katorzinha",
        description: "Compra de caixas",
        date: "2026-03-12",
      }),
      makeExpense({ id: "sem-produto", description: "Despesa geral", date: "2026-03-10" }),
    ];
  });

  test("mostra o produto quando a despesa tem um, e nada quando não tem", () => {
    render(<ExpenseList />);

    expect(screen.getByText("Produto: Box Katorzinha")).toBeInTheDocument();
    expect(screen.getAllByText(/^Produto:/)).toHaveLength(1);
  });

  test("o botão de exclusão cita o produto no nome acessível", () => {
    render(<ExpenseList />);

    expect(
      screen.getByRole("button", { name: /Excluir despesa:.*Box Katorzinha.*Compra de caixas/ }),
    ).toBeInTheDocument();
  });
});
