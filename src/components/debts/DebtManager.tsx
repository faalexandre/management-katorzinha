"use client";

import { useId, useMemo, useRef, useState, type FormEvent } from "react";

import { useApp } from "../../context/AppContext";
import {
  formatDate,
  getLocalDateInputValue,
  getOutstandingBalance,
  getPaymentsTotal,
  getSaleTotal,
} from "../../lib/business";
import { formatCurrency } from "../../lib/formatters";
import type { NewPayment, Payment } from "../../types";
import { RequiredMark, RequiredNote } from "../forms/RequiredMark";
import { useFieldErrors } from "../forms/useFieldErrors";

type DebtEntry = {
  id: string;
  source: "sale" | "standalone";
  customerName: string;
  date: string;
  description: string;
  amount: number;
  payments: Payment[];
};

function DebtPaymentForm({
  balance,
  customerName,
  onSave,
}: {
  balance: number;
  customerName: string;
  onSave: (payment: NewPayment) => void;
}) {
  const [amount, setAmount] = useState(String(balance));
  const [date, setDate] = useState(getLocalDateInputValue);
  const [saved, setSaved] = useState(false);
  const { error, errorId, fail, clearError, fieldProps } = useFieldErrors();
  // Les libellés « Recebimento (Kz) » sont répétés pour chaque saldo de la
  // liste : ce texte masqué les relie au client concerné.
  const contextId = useId();

  function describedBy(key: string) {
    return [contextId, fieldProps(key)["aria-describedby"]]
      .filter(Boolean)
      .join(" ");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedAmount = Number(amount);

    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0 ||
      parsedAmount > balance
    ) {
      fail(
        "O pagamento deve ser maior que zero e não pode superar o saldo.",
        "amount",
      );
      setSaved(false);
      return;
    }

    if (!date) {
      fail("Informe a data do recebimento.", "date");
      setSaved(false);
      return;
    }

    try {
      onSave({ amount: parsedAmount, date });
      setAmount("");
      clearError();
      setSaved(true);
    } catch (paymentError) {
      fail(
        paymentError instanceof Error
          ? paymentError.message
          : "Não foi possível registrar o pagamento.",
      );
      setSaved(false);
    }
  }

  return (
    <form className="debt-payment-form" onSubmit={handleSubmit} noValidate>
      <span id={contextId} className="sr-only">
        Saldo de {customerName}
      </span>
      <label className="module-field">
        <span>
          Recebimento (Kz)
          <RequiredMark />
        </span>
        <input
          className="input input-bordered input-sm"
          type="number"
          inputMode="decimal"
          min="0.01"
          max={balance}
          step="0.01"
          value={amount}
          onChange={(event) => {
            setAmount(event.target.value);
            setSaved(false);
          }}
          required
          aria-required="true"
          {...fieldProps("amount")}
          aria-describedby={describedBy("amount")}
        />
      </label>
      <label className="module-field">
        <span>
          Data do recebimento
          <RequiredMark />
        </span>
        <input
          className="input input-bordered input-sm"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          required
          aria-required="true"
          {...fieldProps("date")}
          aria-describedby={describedBy("date")}
        />
      </label>
      <button
        className="btn btn-primary btn-sm"
        type="submit"
        // Commence par le texte visible et précise le client.
        aria-label={`Registrar pagamento de ${customerName}`}
      >
        Registrar pagamento
      </button>
      {error && (
        <p
          id={errorId}
          className="module-message module-message-error"
          role="alert"
        >
          {error}
        </p>
      )}
      {saved && (
        <p className="module-message module-message-success" role="status">
          Pagamento registrado.
        </p>
      )}
    </form>
  );
}

function StandaloneDebtForm() {
  const { addCustomerDebt, isHydrated } = useApp();
  const [customerName, setCustomerName] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(getLocalDateInputValue);
  const [description, setDescription] = useState("");
  const [saved, setSaved] = useState(false);
  const { error, errorId, fail, clearError, fieldProps } = useFieldErrors();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isHydrated) {
      return;
    }
    const parsedAmount = Number(amount);

    if (!customerName.trim()) {
      fail("Informe o nome do cliente.", "customer");
      setSaved(false);
      return;
    }

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      fail("Informe um saldo maior que zero.", "amount");
      setSaved(false);
      return;
    }

    if (!date) {
      fail("Informe a data do saldo.", "date");
      setSaved(false);
      return;
    }

    if (!description.trim()) {
      fail("Informe a descrição do saldo.", "description");
      setSaved(false);
      return;
    }

    try {
      addCustomerDebt({
        customerName,
        amount: parsedAmount,
        date,
        description,
      });
      setCustomerName("");
      setAmount("");
      setDate(getLocalDateInputValue());
      setDescription("");
      clearError();
      setSaved(true);
    } catch (submitError) {
      fail(
        submitError instanceof Error
          ? submitError.message
          : "Não foi possível cadastrar o saldo.",
      );
      setSaved(false);
    }
  }

  return (
    <form
      className="module-panel module-form"
      onSubmit={handleSubmit}
      noValidate
    >
      <div>
        <h2>Cadastrar saldo avulso</h2>
        <p>Use quando a dívida não estiver vinculada a uma venda registrada.</p>
      </div>
      <RequiredNote />
      <div className="module-form-grid">
        <label className="module-field">
          <span>
            Nome do cliente
            <RequiredMark />
          </span>
          <input
            className="input input-bordered w-full"
            value={customerName}
            onChange={(event) => {
              setCustomerName(event.target.value);
              setSaved(false);
            }}
            maxLength={100}
            required
            aria-required="true"
            {...fieldProps("customer")}
          />
        </label>
        <label className="module-field">
          <span>
            Valor original (Kz)
            <RequiredMark />
          </span>
          <input
            className="input input-bordered w-full"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setSaved(false);
            }}
            required
            aria-required="true"
            {...fieldProps("amount")}
          />
        </label>
        <label className="module-field">
          <span>
            Data do saldo
            <RequiredMark />
          </span>
          <input
            className="input input-bordered w-full"
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setSaved(false);
            }}
            required
            aria-required="true"
            {...fieldProps("date")}
          />
        </label>
        <label className="module-field">
          <span>
            Descrição
            <RequiredMark />
          </span>
          <input
            className="input input-bordered w-full"
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              setSaved(false);
            }}
            maxLength={200}
            required
            aria-required="true"
            {...fieldProps("description")}
          />
        </label>
      </div>
      {error && (
        <p
          id={errorId}
          className="module-message module-message-error"
          role="alert"
        >
          {error}
        </p>
      )}
      {saved && (
        <p className="module-message module-message-success" role="status">
          Saldo cadastrado.
        </p>
      )}
      <div className="module-actions">
        <button
          className="btn btn-primary"
          type="submit"
          disabled={!isHydrated}
        >
          Adicionar saldo
        </button>
      </div>
    </form>
  );
}

export function DebtManager() {
  const {
    sales,
    customerDebts,
    addSalePayment,
    addCustomerDebtPayment,
    deleteCustomerDebt,
    isHydrated,
  } = useApp();
  const [announcement, setAnnouncement] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);

  const entries = useMemo(() => {
    const saleEntries: DebtEntry[] = sales
      .filter((sale) => sale.customerName.trim())
      .map((sale) => ({
        id: sale.id,
        source: "sale",
        customerName: sale.customerName,
        date: sale.date,
        description:
          sale.notes ||
          sale.items
            .map((item) => `${item.quantity} × ${item.productName}`)
            .join(" · "),
        amount: getSaleTotal(sale.items),
        payments: sale.payments,
      }));
    const standaloneEntries: DebtEntry[] = customerDebts.map((debt) => ({
      id: debt.id,
      source: "standalone",
      customerName: debt.customerName,
      date: debt.date,
      description: debt.description,
      amount: debt.amount,
      payments: debt.payments,
    }));

    return [...saleEntries, ...standaloneEntries]
      .filter(
        (entry) =>
          getOutstandingBalance(entry.amount, entry.payments) > 0,
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [customerDebts, sales]);

  const totalOutstanding = entries.reduce(
    (total, entry) =>
      total + getOutstandingBalance(entry.amount, entry.payments),
    0,
  );
  const openCount = entries.length;

  // Une ligne supprimée ou soldée quitte le DOM : le focus revient sur le titre
  // de la liste pour que l'utilisateur clavier ne perde pas sa position.
  function moveFocusToList(message: string) {
    setAnnouncement(message);
    headingRef.current?.focus();
  }

  return (
    <div className="module-page">
      <header className="module-heading">
        <div>
          <h1>Dívidas de clientes</h1>
          <p>
            Acompanhe saldos de vendas e cadastre valores avulsos sem perder o
            histórico de pagamentos.
          </p>
        </div>
      </header>

      <div className="module-summary-strip" aria-label="Resumo de saldos em aberto">
        <div className="module-summary-item">
          <span>Saldo total em aberto</span>
          <strong>{formatCurrency(totalOutstanding)}</strong>
        </div>
        <div className="module-summary-item">
          <span>Registros pendentes</span>
          <strong>{openCount}</strong>
        </div>
      </div>

      <StandaloneDebtForm />

      <section className="module-panel" aria-labelledby="pending-debts-title">
        <div className="module-panel-heading">
          <div>
            <h2 id="pending-debts-title" ref={headingRef} tabIndex={-1}>
              Saldos pendentes
            </h2>
            <p>Vendas parceladas e saldos cadastrados separadamente.</p>
          </div>
        </div>

        <p className="sr-only" role="status">
          {announcement}
        </p>

        {!isHydrated ? (
          <p className="module-empty">Carregando os saldos salvos...</p>
        ) : entries.length === 0 ? (
          <p className="module-empty">
            Nenhum saldo pendente. Vendas em aberto aparecerão aqui.
          </p>
        ) : (
          <ul className="module-list">
            {entries.map((entry) => {
              const paid = getPaymentsTotal(entry.payments);
              const balance = getOutstandingBalance(entry.amount, entry.payments);

              return (
                <li className="module-row debt-row" key={`${entry.source}-${entry.id}`}>
                  <div className="module-row-main">
                    <h3 className="module-row-title">{entry.customerName}</h3>
                    <div className="module-row-meta">
                      <span>
                        {entry.source === "sale"
                          ? "Saldo de venda"
                          : "Saldo avulso"}
                      </span>
                      <span>Desde {formatDate(entry.date)}</span>
                      <span>Original {formatCurrency(entry.amount)}</span>
                      <span>Recebido {formatCurrency(paid)}</span>
                    </div>
                    <p className="module-row-description">
                      {entry.description}
                    </p>
                  </div>
                  <strong className="module-row-amount">
                    {formatCurrency(balance)}
                  </strong>
                  <DebtPaymentForm
                    balance={balance}
                    customerName={entry.customerName}
                    onSave={(payment) => {
                      if (entry.source === "sale") {
                        addSalePayment(entry.id, payment);
                      } else {
                        addCustomerDebtPayment(entry.id, payment);
                      }
                      if (payment.amount >= balance) {
                        moveFocusToList(
                          `Saldo de ${entry.customerName} quitado.`,
                        );
                      }
                    }}
                  />
                  {entry.source === "standalone" && (
                    <button
                      className="btn btn-ghost btn-xs debt-delete"
                      type="button"
                      aria-label={`Excluir saldo avulso de ${entry.customerName}`}
                      onClick={() => {
                        deleteCustomerDebt(entry.id);
                        moveFocusToList(
                          `Saldo avulso excluído: ${entry.customerName}.`,
                        );
                      }}
                    >
                      Excluir saldo avulso
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
