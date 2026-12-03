"use client";

import { useApp } from "../../context/AppContext";

export function PersistenceStatus() {
  const { isHydrated, persistenceError } = useApp();

  if (persistenceError) {
    return (
      <span className="local-state local-state-error" role="alert">
        {persistenceError}
      </span>
    );
  }

  return (
    <span className="local-state" role="status">
      {isHydrated ? "Salvo neste dispositivo" : "Carregando dados"}
    </span>
  );
}
