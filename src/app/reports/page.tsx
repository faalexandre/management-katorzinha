import { ReportsView } from "../../components/reports/ReportsView";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Relatórios" };

export default function ReportsPage() {
  return <ReportsView />;
}
