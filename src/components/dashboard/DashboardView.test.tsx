import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import DashboardView from "./DashboardView";
import type { Expense } from "../../types";

const { appState } = vi.hoisted(() => ({
  appState: {
    expenses: [] as Expense[],
    monthlyBudget: 1000,
    isHydrated: true,
  },
}));

vi.mock("../../context/AppContext", () => ({
  useApp: () => ({
    ...appState,
    products: [],
    sales: [],
    customerDebts: [],
  }),
}));

function makeExpense(overrides: Partial<Expense>): Expense {
  return {
    id: crypto.randomUUID(),
    amount: 10,
    category: "Frutas",
    description: "Dépense de test",
    date: "2026-03-10",
    ...overrides,
  };
}

// Le détail du résumé des dépenses est couvert par SpendingSummary.test.tsx.
// Ici on vérifie l'intégration dans le dashboard et les sections qui en dépendent.
describe("DashboardView — dépenses", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 15, 12, 0, 0));
    appState.expenses = [];
    appState.monthlyBudget = 1000;
    appState.isHydrated = true;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("intègre le résumé des dépenses (SpendingSummary)", () => {
    appState.expenses = [makeExpense({ amount: 350, date: "2026-03-05" })];

    render(<DashboardView />);

    expect(
      screen.getByRole("heading", { name: "Despesas do mês" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "35",
    );
  });

  test("ventile les dépenses du mois par catégorie", () => {
    appState.expenses = [
      makeExpense({ amount: 100.1, date: "2026-03-01", category: "Frutas" }),
      makeExpense({ amount: 200.2, date: "2026-03-15", category: "Carnes" }),
      makeExpense({ amount: 49.7, date: "2026-03-31", category: "Frutas" }),
      makeExpense({ amount: 999, date: "2026-02-28", category: "Outros" }),
    ];

    render(<DashboardView />);

    // Le graphique en secteurs a un tableau équivalent : une ligne par catégorie.
    const table = screen.getByRole("table", { name: /^Despesas por categoria em/ });
    const rows = within(table)
      .getAllByRole("row")
      .map((row) =>
        [...row.querySelectorAll("th, td")]
          .map((cell) => cell.textContent?.replace(/\s+/g, " ").trim())
          .join(" "),
      );

    // Carnes d'abord (la plus grande), puis Frutas ; le total n'inclut pas février.
    expect(rows.some((row) => /^Carnes 200,20 Kz 57%$/.test(row ?? ""))).toBe(true);
    expect(rows.some((row) => /^Frutas 149,80 Kz 43%$/.test(row ?? ""))).toBe(true);
    expect(rows.some((row) => /^Total 350,00 Kz 100%$/.test(row ?? ""))).toBe(true);
    expect(within(table).queryByText("Outros")).not.toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: /^Gráfico de pizza: despesas por categoria em/ }),
    ).toBeInTheDocument();
  });

  describe("graphique en secteurs des dépenses", () => {
    function pieRows() {
      const table = screen.getByRole("table", { name: /^Despesas por categoria em/ });

      return within(table)
        .getAllByRole("row")
        .slice(1)
        .map((row) =>
          [...row.querySelectorAll("th, td")]
            .map((cell) => cell.textContent?.replace(/\s+/g, " ").trim())
            .join(" "),
        );
    }

    test("sans aucune dépense, le graphique est tout de même visible (anneau vide)", () => {
      appState.expenses = [];

      render(<DashboardView />);

      expect(
        screen.getByRole("img", {
          name: "Gráfico de pizza vazio: nenhuma despesa registrada em março de 2026",
        }),
      ).toBeInTheDocument();
      expect(screen.getByText("Nenhuma despesa registrada em março de 2026.")).toBeInTheDocument();
      // Aucun autre mois à proposer : pas de sélecteur.
      expect(screen.queryByRole("combobox", { name: "Mês" })).not.toBeInTheDocument();
    });

    test("le mois courant a la priorité quand il contient des dépenses", () => {
      appState.expenses = [
        makeExpense({ amount: 100, date: "2026-03-05", category: "Viagem" }),
        makeExpense({ amount: 999, date: "2026-02-10", category: "Outros" }),
      ];

      render(<DashboardView />);

      expect(pieRows()).toContain("Viagem 100,00 Kz 100%");
      expect(screen.queryByText(/último mês com despesas/)).not.toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: "Mês" })).toHaveValue("2026-03");
    });

    test("sans dépense ce mois-ci, montre le dernier mois qui en a et le dit", () => {
      appState.expenses = [
        makeExpense({ amount: 500, date: "2026-02-10", category: "Viagem" }),
        makeExpense({ amount: 300, date: "2026-01-10", category: "Outros" }),
      ];

      render(<DashboardView />);

      expect(pieRows()).toContain("Viagem 500,00 Kz 100%");
      expect(screen.getByText(/fevereiro de 2026 · último mês com despesas/)).toBeInTheDocument();
      const select = screen.getByRole("combobox", { name: "Mês" });
      expect(select).toHaveValue("2026-02");
      // Le mois courant reste proposé, même vide, avec les mois qui ont des dépenses.
      expect(within(select).getAllByRole("option").map((option) => option.getAttribute("value"))).toEqual([
        "2026-03",
        "2026-02",
        "2026-01",
      ]);
    });

    test("le sélecteur change de mois ; le mois courant vide redonne l'anneau vide", async () => {
      appState.expenses = [
        makeExpense({ amount: 500, date: "2026-02-10", category: "Viagem" }),
        makeExpense({ amount: 300, date: "2026-01-10", category: "Outros" }),
      ];
      const user = userEvent.setup();
      render(<DashboardView />);
      const select = screen.getByRole("combobox", { name: "Mês" });

      await user.selectOptions(select, "2026-01");
      expect(pieRows()).toContain("Outros 300,00 Kz 100%");
      expect(screen.queryByText(/último mês com despesas/)).not.toBeInTheDocument(); // choix explicite

      await user.selectOptions(select, "2026-03");
      expect(
        screen.getByRole("img", { name: /Gráfico de pizza vazio: nenhuma despesa registrada em março de 2026/ }),
      ).toBeInTheDocument();
    });

    test("« Viagem » apparaît comme une catégorie à part dans la répartition", () => {
      appState.expenses = [
        makeExpense({ amount: 600, date: "2026-03-05", category: "Viagem" }),
        makeExpense({ amount: 400, date: "2026-03-06", category: "Frutas desidratadas" }),
      ];

      render(<DashboardView />);

      expect(pieRows()).toEqual(
        expect.arrayContaining(["Viagem 600,00 Kz 60%", "Frutas desidratadas 400,00 Kz 40%", "Total 1.000,00 Kz 100%"]),
      );
    });
  });
});
