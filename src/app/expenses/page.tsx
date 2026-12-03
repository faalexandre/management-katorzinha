import { ExpenseForm } from "../../components/expenses/ExpenseForm";
import { ExpenseList } from "../../components/expenses/ExpenseList";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Despesas" };

export default function ExpensesPage() {
  return (
    <div className="module-page">
      <header className="module-heading">
        <div>
          <h1>Despesas</h1>
          <p>Adicione e acompanhe suas despesas neste dispositivo.</p>
        </div>
      </header>
      <ExpenseForm />
      <ExpenseList />
    </div>
  );
}
