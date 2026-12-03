"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";

import {
  isStoredState,
  useApp,
  type StoredState,
} from "../../context/AppContext";
import {
  STORAGE_QUOTA_CHARS,
  STORAGE_WARNING_RATIO,
  estimateStorageChars,
  getBackupFileName,
  parseBackup,
  serializeBackup,
} from "../../lib/backup";
import { migrateStoredState } from "../../lib/categories";

const MAX_IMPORT_BYTES = 20 * 1024 * 1024;

function describeCounts(state: StoredState): string {
  return [
    `${state.expenses.length} despesas`,
    `${state.sales?.length ?? 0} vendas`,
    `${state.products?.length ?? 0} produtos`,
    `${state.customerDebts?.length ?? 0} saldos avulsos`,
  ].join(", ");
}

export function DataBackup() {
  const {
    expenses,
    monthlyBudget,
    products,
    sales,
    customerDebts,
    isHydrated,
    persistenceError,
    importData,
  } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<StoredState | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const state = useMemo(
    () => ({ expenses, monthlyBudget, products, sales, customerDebts }),
    [expenses, monthlyBudget, products, sales, customerDebts],
  );
  const usedChars = useMemo(() => estimateStorageChars(state), [state]);
  const usedRatio = usedChars / STORAGE_QUOTA_CHARS;
  const nearLimit = usedRatio >= STORAGE_WARNING_RATIO;

  function handleExport() {
    const blob = new Blob([serializeBackup(state)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = getBackupFileName();
    link.click();
    URL.revokeObjectURL(url);

    setError("");
    setMessage(`Cópia de segurança baixada: ${describeCounts(state as StoredState)}.`);
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    setMessage("");
    setError("");
    setPending(null);

    if (!file) {
      return;
    }

    try {
      if (file.size > MAX_IMPORT_BYTES) {
        throw new Error("O arquivo é grande demais (máximo de 20 MB).");
      }

      const data = migrateStoredState(parseBackup(await file.text()));

      if (!isStoredState(data)) {
        throw new Error(
          "O arquivo não tem o formato de uma cópia de segurança do Katorzinha.",
        );
      }

      setPending(data);
      // Le focus va sur l'avertissement : il remplace des données existantes.
      requestAnimationFrame(() => confirmRef.current?.focus());
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : "Não foi possível ler o arquivo.",
      );
    } finally {
      // Permet de re-choisir le même fichier après une erreur ou une annulation.
      input.value = "";
    }
  }

  function confirmImport() {
    if (!pending) {
      return;
    }

    try {
      importData(pending);
      setMessage(`Dados importados: ${describeCounts(pending)}.`);
      setError("");
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : "Não foi possível importar os dados.",
      );
    }
    setPending(null);
    fileInputRef.current?.focus();
  }

  function cancelImport() {
    setPending(null);
    setMessage("Importação cancelada. Nada foi alterado.");
    fileInputRef.current?.focus();
  }

  return (
    <section className="module-panel module-form max-w-xl" aria-labelledby="backup-title">
      <div>
        <h2 id="backup-title">Cópia de segurança</h2>
        <p>
          Seus dados ficam apenas neste navegador. Baixe uma cópia para não
          perdê-los se o navegador for limpo.
        </p>
      </div>

      <p className="module-field-hint">
        Espaço usado: cerca de {(usedChars / 1024 / 1024).toFixed(2)} MB de
        ~5 MB disponíveis neste navegador.
        {nearLimit && (
          <strong>
            {" "}
            Atenção: o espaço está acabando. Baixe uma cópia e evite fotos
            grandes de produtos.
          </strong>
        )}
      </p>

      <div className="module-actions">
        <button
          className="btn btn-primary"
          type="button"
          onClick={handleExport}
          disabled={!isHydrated}
        >
          Baixar cópia de segurança
        </button>
      </div>

      <label className="module-field">
        <span>Restaurar a partir de um arquivo (.json)</span>
        <input
          ref={fileInputRef}
          className="file-input file-input-bordered w-full"
          type="file"
          accept="application/json,.json"
          onChange={handleFileChange}
          disabled={!isHydrated || Boolean(persistenceError)}
        />
        <span className="module-field-hint">
          Restaurar substitui todos os dados atuais.
          {persistenceError &&
            " Indisponível enquanto houver um erro de armazenamento."}
        </span>
      </label>

      {pending && (
        <div
          ref={confirmRef}
          tabIndex={-1}
          role="group"
          aria-labelledby="backup-confirm-title"
          className="module-message module-message-error"
        >
          <p id="backup-confirm-title">
            <strong>Substituir todos os dados atuais?</strong> O arquivo contém{" "}
            {describeCounts(pending)}. Esta ação não pode ser desfeita.
          </p>
          <div className="module-actions">
            <button
              className="btn btn-error btn-sm"
              type="button"
              onClick={confirmImport}
            >
              Substituir dados
            </button>
            <button
              className="btn btn-ghost btn-sm"
              type="button"
              onClick={cancelImport}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="module-message module-message-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="module-message module-message-success" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
