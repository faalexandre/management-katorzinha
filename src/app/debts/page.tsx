import { DebtManager } from "../../components/debts/DebtManager";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dívidas de clientes" };

export default function DebtsPage() {
  return <DebtManager />;
}
