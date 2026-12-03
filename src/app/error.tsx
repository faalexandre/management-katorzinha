"use client"; // Les Error Boundaries doivent être des Client Components

import { useEffect } from "react";

import { ErrorFallback } from "../components/feedback/ErrorFallback";

export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    // Point d'entrée pour un service de suivi d'erreurs (Sentry, etc.).
    console.error(error);
  }, [error]);

  // Une erreur levée côté client peut ne pas être une instance d'Error.
  const digest =
    error instanceof globalThis.Error
      ? (error as globalThis.Error & { digest?: string }).digest
      : undefined;

  return <ErrorFallback digest={digest} onRetry={() => retry()} />;
}
