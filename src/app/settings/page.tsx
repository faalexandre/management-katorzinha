import type { Metadata } from "next";

import { BudgetSettings } from "../../components/settings/BudgetSettings";

export const metadata: Metadata = { title: "Configurações" };

export default function SettingsPage() {
  return <BudgetSettings />;
}
