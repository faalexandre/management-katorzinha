import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AppProvider } from "../context/AppContext";
import { Layout } from "../components/layout/Layout";
import { bodyFont, folioFont } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Katorzinha", template: "%s · Katorzinha" },
  description: "Gestão de vendas, despesas e produtos.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="pt-BR" data-theme="katorzinha">
      <body className={`${folioFont.variable} ${bodyFont.variable}`}>
        <AppProvider>
          <Layout>{children}</Layout>
        </AppProvider>
      </body>
    </html>
  );
}
