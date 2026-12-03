"use client"; // Les Error Boundaries doivent être des Client Components

import { useEffect } from "react";

import { ErrorFallback } from "../components/feedback/ErrorFallback";
import { bodyFont, folioFont } from "./fonts";
import "./globals.css";

// Remplace le layout racine quand celui-ci (ou AppProvider) plante :
// il doit donc définir ses propres <html> et <body>, thème et polices.
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    error instanceof globalThis.Error
      ? (error as globalThis.Error & { digest?: string }).digest
      : undefined;

  return (
    <html lang="pt-BR" data-theme="katorzinha">
      <body className={`${folioFont.variable} ${bodyFont.variable}`}>
        {/* Pas de Layout ni de Header ici : ils dépendent du contexte qui a pu planter. */}
        <main className="workspace">
          <title>Erro inesperado · Katorzinha</title>
          <ErrorFallback
            title="Erro inesperado"
            message="A aplicação encontrou um problema grave. Seus registros continuam salvos neste dispositivo."
            digest={digest}
            onRetry={() => retry()}
          />
        </main>
      </body>
    </html>
  );
}
