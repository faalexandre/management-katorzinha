import DashboardView from "../components/dashboard/DashboardView";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Visão geral" };

export default function DashboardPage() {
  return <DashboardView />;
}
