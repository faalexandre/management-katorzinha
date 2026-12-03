import { SaleForm } from "../../components/sales/SaleForm";
import { SaleList } from "../../components/sales/SaleList";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Vendas" };

export default function SalesPage() {
  return (
    <div className="module-page">
      <header className="module-heading">
        <div>
          <h1>Vendas</h1>
          <p>Registre os produtos vendidos e acompanhe os pagamentos recebidos.</p>
        </div>
      </header>
      <SaleForm />
      <SaleList />
    </div>
  );
}
