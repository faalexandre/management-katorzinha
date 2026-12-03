import { describe, expect, test } from "vitest";

import { getExpensesTotal, getMonthExpenses } from "./business";
import type { Expense } from "../types";

function makeExpense(amount: number, date: string): Expense {
  return {
    id: `${date}-${amount}`,
    amount,
    category: "Frutas",
    description: "Dépense de test",
    date,
  };
}

describe("getMonthExpenses", () => {
  const expenses = [
    makeExpense(1, "2026-03-01"),
    makeExpense(2, "2026-03-31"),
    makeExpense(3, "2026-02-28"),
    makeExpense(4, "2026-04-01"),
    makeExpense(5, "2025-03-10"),
  ];

  test("ne garde que les dépenses du mois et de l'année de la date donnée", () => {
    const result = getMonthExpenses(expenses, new Date(2026, 2, 15));

    expect(result.map((expense) => expense.amount)).toEqual([1, 2]);
  });

  test("renvoie une liste vide quand rien ne correspond", () => {
    expect(getMonthExpenses(expenses, new Date(2024, 0, 1))).toEqual([]);
    expect(getMonthExpenses([], new Date(2026, 2, 15))).toEqual([]);
  });
});

describe("getExpensesTotal", () => {
  test("additionne les montants en évitant les erreurs de virgule flottante", () => {
    // 100,1 + 200,2 = 300,29999999999995 en JavaScript brut.
    expect(
      getExpensesTotal([makeExpense(100.1, "2026-03-01"), makeExpense(200.2, "2026-03-02")]),
    ).toBe(300.3);
  });

  test("renvoie 0 pour une liste vide", () => {
    expect(getExpensesTotal([])).toBe(0);
  });
});
