"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useApp } from "../../context/AppContext";
import { formatDate, getMonthKey } from "../../lib/business";
import { formatCurrency, formatMonthKey } from "../../lib/formatters";
import { EXPENSE_CATEGORIES } from "../../types";

// On n'affiche que 50 lignes à la fois : avec 10 000 dépenses, rendre toute la
// liste crée ~80 000 nœuds DOM et ralentit chaque filtre, ajout ou suppression.
const PAGE_SIZE = 50;

export function ExpenseList() {
  const { expenses, deleteExpense, isHydrated } = useApp();
  const [categoryFilter, setCategoryFilter] = useState("");
  // `null` = l'utilisateur n'a pas choisi : on affiche le mois courant s'il
  // contient des dépenses, sinon tous les mois. Cette valeur ne dépend que des
  // données, donc rendu serveur et premier rendu client sont identiques.
  const [monthChoice, setMonthChoice] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [announcement, setAnnouncement] = useState("");
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Catégories proposées + celles déjà présentes dans les données (anciennes
  // catégories incluses), pour que toute dépense reste filtrable.
  const categoryOptions = useMemo(
    () => [
      ...new Set([
        ...EXPENSE_CATEGORIES,
        ...expenses.map((expense) => expense.category),
      ]),
    ],
    [expenses],
  );

  const months = useMemo(
    () =>
      [...new Set(expenses.map((expense) => expense.date.slice(0, 7)))].sort(
        (a, b) => b.localeCompare(a),
      ),
    [expenses],
  );
  const currentMonthKey = getMonthKey(new Date());
  const monthFilter =
    monthChoice ?? (months.includes(currentMonthKey) ? currentMonthKey : "");

  const sortedExpenses = useMemo(
    () =>
      expenses
        .filter(
          (expense) =>
            (!categoryFilter || expense.category === categoryFilter) &&
            (!monthFilter || expense.date.startsWith(monthFilter)),
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [categoryFilter, expenses, monthFilter],
  );
  const visibleExpenses = sortedExpenses.slice(0, visibleCount);
  const remaining = sortedExpenses.length - visibleExpenses.length;
  const hasFilter = Boolean(categoryFilter || monthFilter);

  const resultsMessage = isHydrated
    ? `${sortedExpenses.length} ${sortedExpenses.length === 1 ? "despesa encontrada" : "despesas encontradas"}. Mostrando ${visibleExpenses.length}.`
    : "";

  // Après « Mostrar mais », le focus passe à la première nouvelle ligne : le
  // bouton disparaît quand tout est affiché et le focus serait perdu.
  useEffect(() => {
    if (pendingFocusId) {
      document.getElementById(`expense-${pendingFocusId}`)?.focus();
      setPendingFocusId(null);
    }
  }, [pendingFocusId]);

  function handleDelete(id: string, description: string) {
    deleteExpense(id);
    setAnnouncement(`Despesa excluída: ${description}.`);
    // L'élément supprimé quitte le DOM : sans cela le focus tomberait sur
    // <body> et l'utilisateur clavier perdrait sa position dans la page.
    headingRef.current?.focus();
  }

  function showMore() {
    setPendingFocusId(sortedExpenses[visibleCount]?.id ?? null);
    setVisibleCount((count) => count + PAGE_SIZE);
    setAnnouncement("");
  }

  function resetPage() {
    setVisibleCount(PAGE_SIZE);
    setAnnouncement("");
  }

  return (
    <section className="module-panel" aria-labelledby="expense-list-title">
      <div className="module-panel-heading">
        <div>
          <h2 id="expense-list-title" ref={headingRef} tabIndex={-1}>
            Todas as despesas
          </h2>
          <p>Registros ordenados da data mais recente para a mais antiga.</p>
        </div>
        <div className="module-filter-row">
          <label className="module-field">
            <span>Filtrar período</span>
            <select
              className="select select-bordered select-sm"
              value={monthFilter}
              onChange={(event) => {
                setMonthChoice(event.target.value);
                resetPage();
              }}
            >
              <option value="">Todos os meses</option>
              {months.map((month) => (
                <option key={month} value={month}>
                  {formatMonthKey(month)}
                </option>
              ))}
            </select>
          </label>
          <label className="module-field">
            <span>Filtrar categoria</span>
            <select
              className="select select-bordered select-sm"
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value);
                resetPage();
              }}
            >
              <option value="">Todas</option>
              {categoryOptions.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Zone vocale : annonce le nombre de résultats après un filtre,
          ou la suppression d'une dépense. */}
      <p className="sr-only" role="status">
        {announcement || resultsMessage}
      </p>

      {!isHydrated ? (
        <p className="module-empty">Carregando as despesas salvas...</p>
      ) : sortedExpenses.length === 0 ? (
        <p className="module-empty">
          {hasFilter
            ? "Nenhuma despesa encontrada com os filtros selecionados."
            : "Nenhuma despesa cadastrada."}
        </p>
      ) : (
        <>
          <ul className="module-list">
            {visibleExpenses.map((expense) => {
              const summary = `${formatCurrency(expense.amount)}, ${expense.category}${expense.productName ? `, ${expense.productName}` : ""}, ${expense.description}`;

              return (
                <li
                  key={expense.id}
                  id={`expense-${expense.id}`}
                  tabIndex={-1}
                  className="module-row"
                >
                  <div className="module-row-main">
                    <p className="module-row-title">
                      {formatCurrency(expense.amount)}
                    </p>
                    <span className="category-tag">{expense.category}</span>
                    {expense.productName && (
                      <span className="module-row-product">
                        Produto: {expense.productName}
                      </span>
                    )}
                    <p className="module-row-description">
                      {expense.description}
                    </p>
                    <time
                      className="module-row-meta"
                      dateTime={expense.date}
                    >
                      {formatDate(expense.date)}
                    </time>
                  </div>

                  <div className="module-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-error btn-sm"
                      onClick={() => handleDelete(expense.id, summary)}
                      // Commence par le texte visible (« Excluir ») pour la
                      // commande vocale, puis identifie la dépense.
                      aria-label={`Excluir despesa: ${summary}`}
                    >
                      Excluir
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {remaining > 0 && (
            <div className="module-actions">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={showMore}
              >
                Mostrar mais ({remaining} restantes)
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
