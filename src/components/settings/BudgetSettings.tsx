"use client";

import { useEffect, useState, type FormEvent } from "react";

import { useAppContext } from "../../context/AppContext";
import { formatCurrency } from "../../lib/formatters";
import { DataBackup } from "./DataBackup";

export function BudgetSettings() {
  const { monthlyBudget, setMonthlyBudget, isHydrated } = useAppContext();
  const [budgetInput, setBudgetInput] = useState(String(monthlyBudget));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setBudgetInput(String(monthlyBudget));
  }, [monthlyBudget]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isHydrated) {
      return;
    }
    const amount = Number(budgetInput);

    if (!Number.isFinite(amount) || amount < 0) {
      setError("Informe um orçamento válido, igual ou maior que zero.");
      setSaved(false);
      return;
    }

    setMonthlyBudget(amount);
    setError("");
    setSaved(true);
  }

  return (
    <div className="module-page">
      <header className="module-heading">
        <div>
          <h1>Configurações</h1>
          <p>Defina o orçamento mensal para suas despesas.</p>
        </div>
      </header>

      <form
        className="module-panel module-form max-w-xl"
        onSubmit={handleSubmit}
      >
        <div>
          <h2>Orçamento mensal</h2>
          <p>O valor é usado no resumo mensal de despesas.</p>
        </div>
        <div className="module-form">
          <label className="form-control w-full">
            <span className="label-text mb-2">Orçamento mensal (Kz)</span>
            <input
              className="input input-bordered w-full"
              type="number"
              min="0"
              step="0.01"
              value={budgetInput}
              onChange={(event) => {
                setBudgetInput(event.target.value);
                setSaved(false);
              }}
            />
          </label>

          <p className="module-field-hint">
            Orçamento atual: {formatCurrency(monthlyBudget)}
          </p>

          {error && (
            <p className="module-message module-message-error" role="alert">
              {error}
            </p>
          )}
          {saved && (
            <p className="module-message module-message-success" role="status">
              Orçamento atualizado.
            </p>
          )}

          <div className="module-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!isHydrated}
            >
              Salvar orçamento
            </button>
          </div>
        </div>
      </form>

      <DataBackup />
    </div>
  );
}
