"use client";

import { useMemo } from "react";

import { useApp } from "../../context/AppContext";
import {
  formatDate,
  getOutstandingBalance,
  getPaymentsTotal,
  getSaleTotal,
} from "../../lib/business";
import { formatCurrency } from "../../lib/formatters";

export function SaleList() {
  const { sales, isHydrated } = useApp();
  const sortedSales = useMemo(
    () => [...sales].sort((a, b) => b.date.localeCompare(a.date)),
    [sales],
  );

  return (
    <section className="module-panel">
      <div className="module-panel-heading">
        <div>
          <h2>Vendas registradas</h2>
          <p>O preço e o nome dos itens refletem o momento da venda.</p>
        </div>
      </div>

      {!isHydrated ? (
        <p className="module-empty">Carregando as vendas salvas...</p>
      ) : sortedSales.length === 0 ? (
        <p className="module-empty">
          Nenhuma venda registrada. As vendas aparecerão aqui após o cadastro.
        </p>
      ) : (
        <div className="module-list">
          {sortedSales.map((sale) => {
            const total = getSaleTotal(sale.items);
            const paid = getPaymentsTotal(sale.payments);
            const outstanding = getOutstandingBalance(total, sale.payments);
            const itemCount = sale.items.reduce(
              (count, item) => count + item.quantity,
              0,
            );

            return (
              <article className="module-row" key={sale.id}>
                <div className="module-row-main">
                  <h3 className="module-row-title">
                    Venda #{sale.id.slice(0, 6).toUpperCase()}
                  </h3>
                  <div className="module-row-meta">
                    <span>{formatDate(sale.date)}</span>
                    <span>{sale.customerName || "Venda sem identificação"}</span>
                    <span>
                      {itemCount} {itemCount === 1 ? "unidade" : "unidades"}
                    </span>
                    <span>
                      {outstanding === 0
                        ? "Quitada"
                        : paid > 0
                          ? "Pagamento parcial"
                          : "Em aberto"}
                    </span>
                  </div>
                  <p className="module-row-description">
                    {sale.items
                      .map((item) => `${item.quantity} × ${item.productName}`)
                      .join(" · ")}
                    {sale.notes ? ` · ${sale.notes}` : ""}
                  </p>
                </div>
                <div className="module-row-amount">
                  <div>{formatCurrency(total)}</div>
                  {outstanding > 0 && (
                    <div className="module-row-meta">
                      Saldo {formatCurrency(outstanding)}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
