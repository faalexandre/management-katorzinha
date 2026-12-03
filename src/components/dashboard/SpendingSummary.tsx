"use client";

import Link from "next/link";

import { useApp } from "../../context/AppContext";
import {
  getExpensesTotal,
  getMonthExpenses,
  roundMoney,
} from "../../lib/business";
import { formatCurrency } from "../../lib/formatters";
import { Loading } from "../feedback/Loading";

export function SpendingSummary() {
  const { expenses, monthlyBudget, isHydrated } = useApp();
  const currentMonthExpenses = getMonthExpenses(expenses, new Date());
  const expensesTotal = getExpensesTotal(currentMonthExpenses);
  const remainingBudget = roundMoney(monthlyBudget - expensesTotal);
  const budgetUsage =
    monthlyBudget > 0
      ? Math.min((expensesTotal / monthlyBudget) * 100, 100)
      : 0;

  return (
    <article className="expense-summary">
      <h2>Despesas do mês</h2>
      <p className="expense-total">
        {isHydrated ? formatCurrency(expensesTotal) : <Loading />}
      </p>
      <p className="expense-summary-meta">
        Orçamento: {formatCurrency(monthlyBudget)} ·{" "}
        {isHydrated
          ? `${currentMonthExpenses.length} ${currentMonthExpenses.length === 1 ? "registro" : "registros"}`
          : <Loading />}
      </p>
      <p className="expense-summary-meta" data-testid="remaining-budget">
        {!isHydrated
          ? <>Restante: <Loading /></>
          : remainingBudget >= 0
            ? `Restante: ${formatCurrency(remainingBudget)}`
            : `Orçamento excedido em ${formatCurrency(Math.abs(remainingBudget))}`}
      </p>
      <div
        aria-label={`Orçamento mensal utilizado: ${budgetUsage.toFixed(1)}%`}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={budgetUsage}
        className="budget-track"
        role="progressbar"
      >
        <span style={{ width: `${budgetUsage}%` }} />
      </div>
      <Link className="text-link" href="/expenses">
        Ver despesas
      </Link>
    </article>
  );
}
