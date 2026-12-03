import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { SpendingSummary } from "./SpendingSummary";
import type { Expense } from "../../types";

// État du contexte simulé, modifiable test par test.
const { appState } = vi.hoisted(() => ({
  appState: {
    expenses: [] as Expense[],
    monthlyBudget: 0,
    isHydrated: true,
  },
}));

vi.mock("../../context/AppContext", () => ({
  useApp: () => ({ ...appState }),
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

describe("SpendingSummary", () => {
  beforeEach(() => {
    // Seul `Date` est figé : nous sommes le 15 mars 2026, le « mois courant » est 2026-03.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 15, 12, 0, 0));
    appState.expenses = [];
    appState.monthlyBudget = 0;
    appState.isHydrated = true;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("avec plusieurs dépenses et un budget mensuel", () => {
    beforeEach(() => {
      appState.monthlyBudget = 1000;
      appState.expenses = [
        // Trois dépenses de mars 2026 (mois courant) : 100,10 + 200,20 + 49,70 = 350,00
        makeExpense({ amount: 100.1, date: "2026-03-01" }),
        makeExpense({ amount: 200.2, date: "2026-03-15" }),
        makeExpense({ amount: 49.7, date: "2026-03-31" }),
        // Hors du mois courant : ne doivent PAS être comptées.
        makeExpense({ amount: 999, date: "2026-02-28" }),
        makeExpense({ amount: 500, date: "2026-04-01" }),
        makeExpense({ amount: 700, date: "2025-03-10" }), // même mois, autre année
      ];
    });

    test("additionne uniquement les dépenses du mois courant", () => {
      render(<SpendingSummary />);

      // Les 2 199 Kz des autres mois sont exclus, et l'arrondi (roundMoney)
      // évite 349,99999999999994 en virgule flottante.
      expect(screen.getByText("350,00 Kz")).toBeInTheDocument();
    });

    test("affiche le budget mensuel et le nombre de dépenses du mois", () => {
      render(<SpendingSummary />);

      expect(
        screen.getByText(/Orçamento: 1\.000,00\sKz · 3 registros/),
      ).toBeInTheDocument();
    });

    test("affiche le budget restant (1 000 − 350 = 650)", () => {
      render(<SpendingSummary />);

      expect(screen.getByTestId("remaining-budget")).toHaveTextContent(
        "Restante: 650,00 Kz",
      );
    });

    test("reflète la part de budget consommée (35 %) dans la jauge", () => {
      render(<SpendingSummary />);

      const gauge = screen.getByRole("progressbar", {
        name: "Orçamento mensal utilizado: 35.0%",
      });
      expect(gauge).toHaveAttribute("aria-valuenow", "35");
      expect(gauge).toHaveAttribute("aria-valuemin", "0");
      expect(gauge).toHaveAttribute("aria-valuemax", "100");
      expect(gauge.firstElementChild).toHaveStyle({ width: "35%" });
    });

    test("signale le dépassement de budget et plafonne la jauge à 100 %", () => {
      appState.monthlyBudget = 300; // 350 dépensés pour 300 de budget

      render(<SpendingSummary />);

      expect(screen.getByTestId("remaining-budget")).toHaveTextContent(
        "Orçamento excedido em 50,00 Kz",
      );
      const gauge = screen.getByRole("progressbar");
      expect(gauge).toHaveAttribute("aria-valuenow", "100");
      expect(gauge).toHaveAccessibleName("Orçamento mensal utilizado: 100.0%");
    });

    test("utilise le singulier pour une seule dépense", () => {
      appState.expenses = [makeExpense({ amount: 80, date: "2026-03-05" })];

      render(<SpendingSummary />);

      expect(screen.getByText("80,00 Kz")).toBeInTheDocument();
      expect(screen.getByText(/1 registro$/)).toBeInTheDocument();
      expect(screen.getByTestId("remaining-budget")).toHaveTextContent(
        "Restante: 920,00 Kz",
      );
    });
  });

  describe("sans aucune dépense enregistrée", () => {
    beforeEach(() => {
      appState.monthlyBudget = 1000;
      appState.expenses = [];
    });

    test("affiche un total à zéro, 0 registro et tout le budget restant", () => {
      render(<SpendingSummary />);

      expect(screen.getByText("0,00 Kz")).toBeInTheDocument();
      expect(
        screen.getByText(/Orçamento: 1\.000,00\sKz · 0 registros/),
      ).toBeInTheDocument();
      expect(screen.getByTestId("remaining-budget")).toHaveTextContent(
        "Restante: 1.000,00 Kz",
      );
    });

    test("laisse la jauge de budget vide (0 %)", () => {
      render(<SpendingSummary />);

      const gauge = screen.getByRole("progressbar");
      expect(gauge).toHaveAttribute("aria-valuenow", "0");
      expect(gauge).toHaveAccessibleName("Orçamento mensal utilizado: 0.0%");
      expect(gauge.firstElementChild).toHaveStyle({ width: "0%" });
    });

    test("ne produit pas de NaN quand le budget est à zéro", () => {
      appState.monthlyBudget = 0;

      render(<SpendingSummary />);

      expect(screen.getByRole("progressbar")).toHaveAttribute(
        "aria-valuenow",
        "0",
      );
      expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
    });

    test("ignore les dépenses des autres mois : le total reste à zéro", () => {
      appState.expenses = [makeExpense({ amount: 500, date: "2026-02-10" })];

      render(<SpendingSummary />);

      expect(screen.getByText("0,00 Kz")).toBeInTheDocument();
      expect(screen.getByText(/0 registros/)).toBeInTheDocument();
    });
  });

  test("affiche des tirets tant que les données ne sont pas hydratées", () => {
    appState.isHydrated = false;
    appState.monthlyBudget = 1000;
    appState.expenses = [makeExpense({ amount: 80, date: "2026-03-05" })];

    render(<SpendingSummary />);

    expect(screen.queryByText("80,00 Kz")).not.toBeInTheDocument();
    expect(screen.getByTestId("remaining-budget")).toHaveTextContent(
      "Restante: —",
    );
  });
});
