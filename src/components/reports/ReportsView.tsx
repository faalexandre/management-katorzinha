"use client";

import { useMemo, useState } from "react";

import { useApp } from "../../context/AppContext";
import {
  getMonthKey,
  getOutstandingBalance,
  getPaymentsTotal,
  getRecentMonths,
  getSaleTotal,
  roundMoney,
} from "../../lib/business";
import { formatCurrency } from "../../lib/formatters";
import { Loading } from "../feedback/Loading";
import type { ProductCategory } from "../../types";

function getCategoryTotals(
  totals: Map<string, number>,
): Array<{ category: string; amount: number }> {
  return [...totals.entries()]
    .map(([category, amount]) => ({ category, amount: roundMoney(amount) }))
    .sort((a, b) => b.amount - a.amount);
}

function CategoryBreakdown({
  title,
  emptyMessage,
  totals,
}: {
  title: string;
  emptyMessage: string;
  totals: Array<{ category: string; amount: number }>;
}) {
  const maximum = Math.max(...totals.map((entry) => entry.amount), 1);

  return (
    <section className="module-panel">
      <h2>{title}</h2>
      {totals.length === 0 ? (
        <p className="module-empty">{emptyMessage}</p>
      ) : (
        <ul className="report-category-list">
          {totals.map((entry) => (
            <li className="report-category-item" key={entry.category}>
              <span>{entry.category}</span>
              <span
                className="report-category-track"
                role="img"
                aria-label={`${entry.category}: ${formatCurrency(entry.amount)}`}
              >
                <span
                  className="report-category-fill"
                  style={{
                    display: "block",
                    width: `${(entry.amount / maximum) * 100}%`,
                  }}
                />
              </span>
              <strong>{formatCurrency(entry.amount)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ReportsView() {
  const { sales, expenses, customerDebts, isHydrated } = useApp();
  const [month, setMonth] = useState(getMonthKey(new Date()));
  const selectedMonthDate = useMemo(() => {
    const [year, selectedMonth] = month.split("-").map(Number);
    return new Date(year, selectedMonth - 1, 1);
  }, [month]);
  const monthPeriods = useMemo(
    () => getRecentMonths(6, selectedMonthDate),
    [selectedMonthDate],
  );
  const monthSales = useMemo(
    () => sales.filter((sale) => sale.date.startsWith(month)),
    [month, sales],
  );
  const monthExpenses = useMemo(
    () => expenses.filter((expense) => expense.date.startsWith(month)),
    [expenses, month],
  );
  const grossSales = roundMoney(
    monthSales.reduce((total, sale) => total + getSaleTotal(sale.items), 0),
  );
  const receivedThisMonth = roundMoney(
    sales.reduce(
      (total, sale) =>
        total +
        sale.payments
          .filter((payment) => payment.date.startsWith(month))
          .reduce((sum, payment) => sum + payment.amount, 0),
      0,
    ) +
      customerDebts.reduce(
        (total, debt) =>
          total +
          debt.payments
            .filter((payment) => payment.date.startsWith(month))
            .reduce((sum, payment) => sum + payment.amount, 0),
        0,
      ),
  );
  const expenseTotal = roundMoney(
    monthExpenses.reduce((total, expense) => total + expense.amount, 0),
  );
  const outstandingTotal = roundMoney(
    sales.reduce(
      (total, sale) =>
        total + getOutstandingBalance(getSaleTotal(sale.items), sale.payments),
      0,
    ) +
      customerDebts.reduce(
        (total, debt) =>
          total + getOutstandingBalance(debt.amount, debt.payments),
        0,
      ),
  );

  const salesByMonth = monthPeriods.map((period) => ({
    month: period.month,
    value: roundMoney(
      sales
        .filter((sale) => sale.date.startsWith(period.key))
        .reduce((total, sale) => total + getSaleTotal(sale.items), 0),
    ),
  }));
  const salesByCategory = useMemo(() => {
    const totals = new Map<ProductCategory, number>();

    monthSales.forEach((sale) => {
      sale.items.forEach((item) => {
        totals.set(
          item.category,
          (totals.get(item.category) ?? 0) + item.unitPrice * item.quantity,
        );
      });
    });

    return getCategoryTotals(totals);
  }, [monthSales]);
  const expensesByCategory = useMemo(() => {
    const totals = new Map<string, number>();

    monthExpenses.forEach((expense) => {
      totals.set(
        expense.category,
        (totals.get(expense.category) ?? 0) + expense.amount,
      );
    });

    return getCategoryTotals(totals);
  }, [monthExpenses]);
  const productsByRevenue = useMemo(() => {
    const totals = new Map<
      string,
      { productName: string; units: number; amount: number }
    >();

    monthSales.forEach((sale) => {
      sale.items.forEach((item) => {
        const current = totals.get(item.productId) ?? {
          productName: item.productName,
          units: 0,
          amount: 0,
        };
        current.units += item.quantity;
        current.amount += item.unitPrice * item.quantity;
        totals.set(item.productId, current);
      });
    });

    return [...totals.entries()]
      .map(([productId, product]) => ({ productId, ...product }))
      .sort((a, b) => b.amount - a.amount);
  }, [monthSales]);

  return (
    <div className="module-page">
      <header className="module-heading">
        <div>
          <h1>Relatórios</h1>
          <p>
            Consulte vendas, recebimentos e despesas a partir dos registros
            salvos neste dispositivo.
          </p>
        </div>
        <label className="module-field">
          <span>Período mensal</span>
          <input
            className="input input-bordered"
            type="month"
            value={month}
            onChange={(event) => {
              if (event.target.value) {
                setMonth(event.target.value);
              }
            }}
          />
        </label>
      </header>

      <section
        className="module-summary-strip"
        aria-label={`Resumo de ${month}`}
      >
        <div className="module-summary-item">
          <span>Vendas registradas</span>
          <strong>{isHydrated ? formatCurrency(grossSales) : <Loading />}</strong>
        </div>
        <div className="module-summary-item">
          <span>Recebido no período</span>
          <strong>{isHydrated ? formatCurrency(receivedThisMonth) : <Loading />}</strong>
        </div>
        <div className="module-summary-item">
          <span>Despesas do período</span>
          <strong>{isHydrated ? formatCurrency(expenseTotal) : <Loading />}</strong>
        </div>
        <div className="module-summary-item">
          <span>Vendas menos despesas</span>
          <strong>
            {isHydrated ? formatCurrency(grossSales - expenseTotal) : <Loading />}
          </strong>
        </div>
        <div className="module-summary-item">
          <span>Saldo de clientes em aberto</span>
          <strong>{isHydrated ? formatCurrency(outstandingTotal) : <Loading />}</strong>
        </div>
      </section>

      {!isHydrated ? (
        <p className="module-empty">Carregando os registros...</p>
      ) : (
        <>
          <section className="module-panel">
            <div className="module-panel-heading">
              <div>
                <h2>Vendas ao longo dos meses</h2>
                <p>Valores de vendas registrados em cada mês.</p>
              </div>
            </div>
            {salesByMonth.every((period) => period.value === 0) ? (
              <p className="module-empty">
                Ainda não há vendas nos últimos meses.
              </p>
            ) : (
              <div
                className="chart-bars"
                role="img"
                aria-label={salesByMonth
                  .map(({ month: monthLabel, value }) =>
                    `${monthLabel}: ${formatCurrency(value)}`,
                  )
                  .join("; ")}
              >
                {salesByMonth.map((period) => {
                  const maximum = Math.max(
                    ...salesByMonth.map((entry) => entry.value),
                    1,
                  );

                  return (
                    <div className="chart-bar-column" key={period.month}>
                      <div className="chart-bar-track">
                        <span
                          className="chart-bar"
                          style={{
                            height: `${Math.max((period.value / maximum) * 100, 1)}%`,
                          }}
                        />
                      </div>
                      <span className="chart-bar-label">{period.month}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div className="report-grid">
            <CategoryBreakdown
              title="Vendas por categoria"
              emptyMessage="Nenhuma venda registrada neste período."
              totals={salesByCategory}
            />
            <CategoryBreakdown
              title="Despesas por categoria"
              emptyMessage="Nenhuma despesa registrada neste período."
              totals={expensesByCategory}
            />
          </div>

          <section className="module-panel">
            <h2>Produtos vendidos no período</h2>
            {productsByRevenue.length === 0 ? (
              <p className="module-empty">
                Nenhum produto vendido neste período.
              </p>
            ) : (
              <div className="module-list">
                {productsByRevenue.map((product) => (
                  <div className="module-row" key={product.productId}>
                    <div className="module-row-main">
                      <h3 className="module-row-title">
                        {product.productName}
                      </h3>
                      <p className="module-row-meta">
                        {product.units}{" "}
                        {product.units === 1 ? "unidade" : "unidades"}
                      </p>
                    </div>
                    <strong className="module-row-amount">
                      {formatCurrency(product.amount)}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
