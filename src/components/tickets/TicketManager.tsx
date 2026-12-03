"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useApp } from "../../context/AppContext";
import {
  formatDate,
  getOutstandingBalance,
  getPaymentsTotal,
  getSaleTotal,
} from "../../lib/business";
import { formatCurrency } from "../../lib/formatters";

export function TicketManager() {
  const { sales, isHydrated } = useApp();
  const sortedSales = useMemo(
    () => [...sales].sort((a, b) => b.date.localeCompare(a.date)),
    [sales],
  );
  const [selectedSaleId, setSelectedSaleId] = useState("");

  useEffect(() => {
    if (
      sortedSales.length > 0 &&
      !sortedSales.some((sale) => sale.id === selectedSaleId)
    ) {
      setSelectedSaleId(sortedSales[0].id);
    }
  }, [selectedSaleId, sortedSales]);

  const selectedSale = sortedSales.find(
    (sale) => sale.id === selectedSaleId,
  );
  const total = selectedSale ? getSaleTotal(selectedSale.items) : 0;
  const paid = selectedSale
    ? getPaymentsTotal(selectedSale.payments)
    : 0;
  const outstanding = selectedSale
    ? getOutstandingBalance(total, selectedSale.payments)
    : 0;

  return (
    <div className="module-page">
      <header className="module-heading">
        <div>
          <h1>Imprimir tickets</h1>
          <p>
            Prepare um recibo simples de conferência para uma venda. Este
            documento não é fiscal.
          </p>
        </div>
      </header>

      {!isHydrated ? (
        <p className="module-empty">Carregando as vendas salvas...</p>
      ) : sortedSales.length === 0 ? (
        <section className="module-panel">
          <h2>Nenhuma venda para imprimir</h2>
          <p className="module-empty">
            Registre uma venda para preparar um ticket de conferência.
          </p>
          <Link className="btn btn-primary mt-4" href="/sales">
            Registrar venda
          </Link>
        </section>
      ) : (
        <div className="ticket-layout">
          <section className="module-panel ticket-controls">
            <h2>Escolha uma venda</h2>
            <div className="module-list">
              {sortedSales.map((sale) => (
                <div className="module-row" key={sale.id}>
                  <div className="module-row-main">
                    <h3 className="module-row-title">
                      Venda #{sale.id.slice(0, 6).toUpperCase()}
                    </h3>
                    <div className="module-row-meta">
                      <span>{formatDate(sale.date)}</span>
                      <span>{sale.customerName || "Venda sem identificação"}</span>
                    </div>
                    <p className="module-row-description">
                      {formatCurrency(getSaleTotal(sale.items))}
                    </p>
                  </div>
                  <button
                    className="btn btn-outline btn-sm"
                    type="button"
                    aria-pressed={sale.id === selectedSaleId}
                    onClick={() => setSelectedSaleId(sale.id)}
                  >
                    {sale.id === selectedSaleId
                      ? "Selecionada"
                      : "Preparar ticket"}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {selectedSale && (
            <section className="module-panel ticket-panel">
              <div className="module-panel-heading ticket-controls">
                <div>
                  <h2>Prévia do ticket</h2>
                  <p>Confira os dados antes de imprimir.</p>
                </div>
                <button
                  className="btn btn-primary ticket-print-button"
                  type="button"
                  onClick={() => window.print()}
                >
                  Imprimir
                </button>
              </div>

              <article className="ticket-sheet">
                <h2>
                  <Image
                    className="ticket-logo"
                    src="/images/logo-katorzinha.png"
                    alt="Desidratados da Katorzinha"
                    width={830}
                    height={489}
                  />
                </h2>
                <p>RECIBO SIMPLES · NÃO FISCAL</p>
                <hr className="ticket-rule" />
                <div className="ticket-line">
                  <span>Venda</span>
                  <span>#{selectedSale.id.slice(0, 8).toUpperCase()}</span>
                </div>
                <div className="ticket-line">
                  <span>Data</span>
                  <span>{formatDate(selectedSale.date)}</span>
                </div>
                <div className="ticket-line">
                  <span>Cliente</span>
                  <span>{selectedSale.customerName || "Consumidor"}</span>
                </div>
                <hr className="ticket-rule" />
                {selectedSale.items.map((item, index) => (
                  <div className="ticket-item" key={`${item.productId}-${index}`}>
                    <p>{item.productName}</p>
                    <div className="ticket-line">
                      <span>
                        {item.quantity} × {formatCurrency(item.unitPrice)}
                      </span>
                      <span>
                        {formatCurrency(item.quantity * item.unitPrice)}
                      </span>
                    </div>
                  </div>
                ))}
                <hr className="ticket-rule" />
                <div className="ticket-line">
                  <strong>Total</strong>
                  <strong>{formatCurrency(total)}</strong>
                </div>
                <div className="ticket-line">
                  <span>Recebido</span>
                  <span>{formatCurrency(paid)}</span>
                </div>
                <div className="ticket-line">
                  <span>Saldo pendente</span>
                  <span>{formatCurrency(outstanding)}</span>
                </div>
                {selectedSale.notes && (
                  <>
                    <hr className="ticket-rule" />
                    <p>Observação: {selectedSale.notes}</p>
                  </>
                )}
                <hr className="ticket-rule" />
                <p className="ticket-note">
                  Documento simples de conferência. Não substitui nota fiscal.
                </p>
              </article>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
