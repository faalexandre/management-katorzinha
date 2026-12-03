"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import { useApp } from "../../context/AppContext";
import {
  formatDate,
  getExpensesTotal,
  getMonthExpenses,
  getMonthKey,
  getOutstandingBalance,
  getPaymentsTotal,
  getRecentMonths,
  getSaleTotal,
  roundMoney,
} from "../../lib/business";
import { formatCurrency, formatMonthKey } from "../../lib/formatters";
import { Loading } from "../feedback/Loading";
import { ProductMark } from "../products/ProductMark";
import { ExpensesPieChart } from "./ExpensesPieChart";
import { SalesTrendChart } from "./SalesTrendChart";
import { SpendingSummary } from "./SpendingSummary";

type ProductStats = {
  units: number;
  amount: number;
};

type OpenBalance = {
  id: string;
  label: string;
  date: string;
  amount: number;
};

export default function DashboardView() {
  const {
    expenses,
    products,
    sales,
    customerDebts,
    isHydrated,
  } = useApp();
  const [selectedProductId, setSelectedProductId] = useState("");
  // Mois choisi pour le graphique des dépenses (null = choix automatique).
  const [pieMonthChoice, setPieMonthChoice] = useState<string | null>(null);
  const now = new Date();
  const currentMonthKey = getMonthKey(now);
  const monthName = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(now);
  const currentMonthSales = useMemo(
    () => sales.filter((sale) => sale.date.startsWith(currentMonthKey)),
    [currentMonthKey, sales],
  );
  const currentMonthExpenses = useMemo(
    () => getMonthExpenses(expenses, now),
    // `now` change à chaque rendu : seule la clé du mois compte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentMonthKey, expenses],
  );
  const salesTotal = roundMoney(
    currentMonthSales.reduce(
      (total, sale) => total + getSaleTotal(sale.items),
      0,
    ),
  );
  const expensesTotal = getExpensesTotal(currentMonthExpenses);
  const receivedThisMonth = roundMoney(
    sales.reduce(
      (total, sale) =>
        total +
        sale.payments
          .filter((payment) => payment.date.startsWith(currentMonthKey))
          .reduce((sum, payment) => sum + payment.amount, 0),
      0,
    ) +
      customerDebts.reduce(
        (total, debt) =>
          total +
          debt.payments
            .filter((payment) => payment.date.startsWith(currentMonthKey))
            .reduce((sum, payment) => sum + payment.amount, 0),
        0,
      ),
  );
  const productStats = useMemo(() => {
    const stats = new Map<string, ProductStats>();

    currentMonthSales.forEach((sale) => {
      sale.items.forEach((item) => {
        const current = stats.get(item.productId) ?? { units: 0, amount: 0 };
        current.units += item.quantity;
        current.amount += item.unitPrice * item.quantity;
        stats.set(item.productId, current);
      });
    });

    return stats;
  }, [currentMonthSales]);
  const focusProducts = useMemo(
    () =>
      [...products]
        .sort((a, b) => {
          const amountDifference =
            (productStats.get(b.id)?.amount ?? 0) -
            (productStats.get(a.id)?.amount ?? 0);

          return amountDifference || a.name.localeCompare(b.name, "pt-BR");
        })
        .slice(0, 4),
    [productStats, products],
  );
  // Par défaut le graphique montre toutes les ventes ; choisir un produit le filtre.
  const selectedProduct = focusProducts.find(
    (product) => product.id === selectedProductId,
  );
  const recentMonths = useMemo(
    // 12 mois : le graphique propose 3, 6 ou 12 mois via son filtre de période.
    () => getRecentMonths(12, now),
    [now.getFullYear(), now.getMonth()],
  );
  const chartData = useMemo(
    () =>
      recentMonths.map((period) => ({
        key: period.key,
        month: period.month,
        label: period.label,
        value: roundMoney(
          sales
            .filter((sale) => sale.date.startsWith(period.key))
            .reduce(
              (total, sale) =>
                total +
                getSaleTotal(
                  selectedProduct
                    ? sale.items.filter(
                        (item) => item.productId === selectedProduct.id,
                      )
                    : sale.items,
                ),
              0,
            ),
        ),
      })),
    [recentMonths, sales, selectedProduct],
  );
  // Mois proposés pour le graphique des dépenses : le mois courant (même vide)
  // et chaque mois qui a des dépenses.
  const expenseMonths = useMemo(
    () =>
      [...new Set(expenses.map((expense) => expense.date.slice(0, 7)))].sort(
        (a, b) => b.localeCompare(a),
      ),
    [expenses],
  );
  const selectableMonths = useMemo(
    () =>
      [...new Set([currentMonthKey, ...expenseMonths])].sort((a, b) =>
        b.localeCompare(a),
      ),
    [currentMonthKey, expenseMonths],
  );
  // Par défaut : le mois courant ; s'il n'a aucune dépense, le dernier mois qui
  // en a, pour que le graphique reste utile.
  const pieMonthKey =
    pieMonthChoice && selectableMonths.includes(pieMonthChoice)
      ? pieMonthChoice
      : expenseMonths.includes(currentMonthKey)
        ? currentMonthKey
        : (expenseMonths[0] ?? currentMonthKey);
  const pieMonthLabel = formatMonthKey(pieMonthKey);
  const pieData = useMemo(() => {
    const totals = new Map<string, number>();

    expenses.forEach((expense) => {
      if (expense.date.startsWith(pieMonthKey)) {
        totals.set(
          expense.category,
          (totals.get(expense.category) ?? 0) + expense.amount,
        );
      }
    });

    return [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([category, amount]) => ({ category, amount }));
  }, [expenses, pieMonthKey]);
  const recentSales = useMemo(
    () => [...sales].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    [sales],
  );
  const openBalances = useMemo(() => {
    const saleBalances: OpenBalance[] = sales
      .filter((sale) => sale.customerName.trim())
      .map((sale) => ({
        id: `sale-${sale.id}`,
        label: `${sale.customerName} · venda`,
        date: sale.date,
        amount: getOutstandingBalance(
          getSaleTotal(sale.items),
          sale.payments,
        ),
      }));
    const manualBalances: OpenBalance[] = customerDebts.map((debt) => ({
      id: `debt-${debt.id}`,
      label: `${debt.customerName} · ${debt.description}`,
      date: debt.date,
      amount: getOutstandingBalance(debt.amount, debt.payments),
    }));

    return [...saleBalances, ...manualBalances]
      .filter((balance) => balance.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 4);
  }, [customerDebts, sales]);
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

  return (
    <div className="dashboard-page">
      <section className="dashboard-heading">
        <div>
          <h1>Visão geral</h1>
          <p>Resumo dos registros reais do seu negócio neste dispositivo.</p>
        </div>
        <div className="period-label">
          Período atual
          <br />
          <strong>{monthName}</strong>
        </div>
      </section>

      <section className="dashboard-overview" aria-label="Resumo do período">
        <article className="sales-summary">
          <div>
            <h2>Vendas do mês</h2>
            <p className="sales-total">
              {isHydrated ? formatCurrency(salesTotal) : <Loading />}
            </p>
            <p className="sales-summary-note">
              {isHydrated
                ? `${currentMonthSales.length} ${currentMonthSales.length === 1 ? "venda" : "vendas"} · ${currentMonthSales.reduce((count, sale) => count + sale.items.reduce((units, item) => units + item.quantity, 0), 0)} unidades`
                : "Carregando os registros"}
            </p>
            <p className="sales-summary-note">
              Recebido neste mês:{" "}
              {isHydrated ? formatCurrency(receivedThisMonth) : <Loading />}
            </p>
          </div>
          <Link className="topbar-link" href="/sales">
            Registrar venda
          </Link>
        </article>

        <SpendingSummary />
      </section>

      <section className="folio-section" aria-labelledby="product-plates-title">
        <div className="section-heading">
          <div>
            <h2 id="product-plates-title">Produtos em foco</h2>
            <p>
              Produtos cadastrados e suas vendas neste mês. Escolha um produto
              para filtrar o gráfico; clique de novo para ver todos.
            </p>
          </div>
          <Link className="text-link" href="/products">
            Gerenciar produtos
          </Link>
        </div>
        {!isHydrated ? (
          <p className="module-empty">Carregando produtos...</p>
        ) : focusProducts.length === 0 ? (
          <p className="module-empty">
            Ainda não há produtos cadastrados.{" "}
            <Link href="/products">Cadastre o primeiro produto.</Link>
          </p>
        ) : (
          <div className="product-plates" role="group" aria-label="Produtos cadastrados">
            {focusProducts.map((product) => {
              const stats = productStats.get(product.id) ?? {
                units: 0,
                amount: 0,
              };

              return (
                <button
                  aria-pressed={product.id === selectedProduct?.id}
                  className="product-plate"
                  key={product.id}
                  onClick={() =>
                    setSelectedProductId((current) =>
                      current === product.id ? "" : product.id,
                    )
                  }
                  type="button"
                >
                  {product.photoDataUrl ? (
                    <img
                      className="product-illustration actual-product-image"
                      src={product.photoDataUrl}
                      alt=""
                    />
                  ) : (
                    <span className="product-plate-mark">
                      <ProductMark />
                    </span>
                  )}
                  <span className="product-plate-name">{product.name}</span>
                  <span className="product-plate-category">
                    {product.category}
                  </span>
                  <span className="product-plate-value">
                    {isHydrated ? formatCurrency(stats.amount) : <Loading />}
                  </span>
                  <span className="product-plate-units">
                    {stats.units} {stats.units === 1 ? "unidade" : "unidades"} no mês
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Annonce le changement de produit : le graphique se met à jour sans mouvement du focus. */}
      <p className="sr-only" role="status">
        {isHydrated
          ? `Gráfico atualizado: ${selectedProduct?.name ?? "todos os produtos"}.`
          : ""}
      </p>
      <SalesTrendChart
        data={chartData}
        title={selectedProduct?.name ?? "Todos os produtos"}
      />

      <section className="dashboard-detail-grid">
        <section className="folio-panel">
          <div className="module-panel-heading">
            <div>
              <h2>Vendas recentes</h2>
              <p className="panel-note">Registros mais recentes por data.</p>
            </div>
            <Link className="text-link" href="/sales">
              Ver todas
            </Link>
          </div>
          {!isHydrated ? (
            <p className="module-empty">Carregando vendas...</p>
          ) : recentSales.length === 0 ? (
            <p className="module-empty">Nenhuma venda registrada.</p>
          ) : (
            <div className="dashboard-list">
              {recentSales.map((sale) => (
                <div className="dashboard-list-row" key={sale.id}>
                  <div>
                    <span className="dashboard-list-title">
                      {sale.items.map((item) => item.productName).join(", ")}
                    </span>
                    <span className="dashboard-list-meta">
                      {sale.customerName || "Venda sem identificação"} ·{" "}
                      {formatDate(sale.date)}
                    </span>
                  </div>
                  <span className="dashboard-list-amount">
                    {formatCurrency(getSaleTotal(sale.items))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="folio-panel">
          <div className="module-panel-heading">
            <div>
              <h2>Despesas por categoria</h2>
              <p className="panel-note">
                {pieMonthLabel}
                {pieMonthKey !== currentMonthKey && pieMonthChoice === null
                  ? " · último mês com despesas"
                  : ""}
              </p>
            </div>
            <Link className="text-link" href="/expenses">
              Registrar
            </Link>
          </div>
          {isHydrated && selectableMonths.length > 1 && (
            <label className="module-field ep-month">
              <span>Mês</span>
              <select
                className="select select-bordered select-sm"
                value={pieMonthKey}
                onChange={(event) => setPieMonthChoice(event.target.value)}
              >
                {selectableMonths.map((key) => (
                  <option key={key} value={key}>
                    {formatMonthKey(key)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!isHydrated ? (
            <p className="module-empty">Carregando despesas...</p>
          ) : (
            <ExpensesPieChart data={pieData} monthLabel={pieMonthLabel} />
          )}
        </section>
      </section>

      <section className="dashboard-detail-grid dashboard-month-summary">
        <section className="folio-panel">
          <div className="module-panel-heading">
            <div>
              <h2>Resumo mensal</h2>
              <p className="panel-note">{monthName} · valores registrados</p>
            </div>
            <Link className="text-link" href="/reports">
              Abrir relatórios
            </Link>
          </div>
          <div className="dashboard-list">
            <div className="dashboard-list-row">
              <span className="dashboard-list-title">Vendas</span>
              <strong className="dashboard-list-amount">
                {isHydrated ? formatCurrency(salesTotal) : <Loading />}
              </strong>
            </div>
            <div className="dashboard-list-row">
              <span className="dashboard-list-title">Despesas</span>
              <strong className="dashboard-list-amount">
                {isHydrated ? formatCurrency(expensesTotal) : <Loading />}
              </strong>
            </div>
            <div className="dashboard-list-row">
              <span className="dashboard-list-title">Vendas menos despesas</span>
              <strong className="dashboard-list-amount">
                {isHydrated
                  ? formatCurrency(salesTotal - expensesTotal)
                  : <Loading />}
              </strong>
            </div>
            <div className="dashboard-list-row">
              <span className="dashboard-list-title">Saldo de clientes</span>
              <strong className="dashboard-list-amount">
                {isHydrated ? formatCurrency(outstandingTotal) : <Loading />}
              </strong>
            </div>
          </div>
        </section>

        <section className="folio-panel">
          <div className="module-panel-heading">
            <div>
              <h2>Saldos de clientes</h2>
              <p className="panel-note">Valores ainda não recebidos.</p>
            </div>
            <Link className="text-link" href="/debts">
              Gerenciar
            </Link>
          </div>
          {!isHydrated ? (
            <p className="module-empty">Carregando saldos...</p>
          ) : openBalances.length === 0 ? (
            <p className="module-empty">Nenhum saldo pendente.</p>
          ) : (
            <div className="dashboard-list">
              {openBalances.map((balance) => (
                <div className="dashboard-list-row" key={balance.id}>
                  <div>
                    <span className="dashboard-list-title">{balance.label}</span>
                    <span className="dashboard-list-meta">
                      {formatDate(balance.date)}
                    </span>
                  </div>
                  <span className="dashboard-list-amount">
                    {formatCurrency(balance.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </section>
    </div>
  );
}
