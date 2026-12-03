import type { Expense, Payment, SaleItem } from "../types";

export type MonthPeriod = {
  key: string;
  month: string;
  label: string;
};

export function roundMoney(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function getSaleTotal(items: readonly SaleItem[]): number {
  return roundMoney(
    items.reduce((total, item) => total + item.unitPrice * item.quantity, 0),
  );
}

export function getPaymentsTotal(payments: readonly Payment[]): number {
  return roundMoney(
    payments.reduce((total, payment) => total + payment.amount, 0),
  );
}

export function getOutstandingBalance(
  amount: number,
  payments: readonly Payment[],
): number {
  return roundMoney(Math.max(0, amount - getPaymentsTotal(payments)));
}

export function getLocalDateInputValue(date = new Date()): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);

  return localDate.toISOString().slice(0, 10);
}

// Formateur créé une seule fois (voir formatters.ts).
const dateFormatter = new Intl.DateTimeFormat("pt-BR");

export function formatDate(date: string): string {
  return dateFormatter.format(new Date(`${date}T00:00:00`));
}

export function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** Dépenses dont la date (AAAA-MM-JJ) appartient au mois de `date`. */
export function getMonthExpenses(expenses: Expense[], date: Date): Expense[] {
  const monthKey = getMonthKey(date);

  return expenses.filter((expense) => expense.date.startsWith(monthKey));
}

/** Somme des montants, arrondie à 2 décimales. */
export function getExpensesTotal(expenses: Expense[]): number {
  return roundMoney(
    expenses.reduce((total, expense) => total + expense.amount, 0),
  );
}

export function getRecentMonths(
  count: number,
  anchorDate = new Date(),
): MonthPeriod[] {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth() - count + index + 1,
      1,
    );

    return {
      key: getMonthKey(date),
      month: new Intl.DateTimeFormat("pt-BR", {
        month: "short",
      })
        .format(date)
        .replace(".", ""),
      label: new Intl.DateTimeFormat("pt-BR", {
        month: "long",
        year: "numeric",
      }).format(date),
    };
  });
}
