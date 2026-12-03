import { getLocalDateInputValue } from "./business";

export const BACKUP_VERSION = 1;

/** Quota localStorage habituelle (≈ 5 Mo, comptée en caractères selon les navigateurs). */
export const STORAGE_QUOTA_CHARS = 5 * 1024 * 1024;

/** Part du quota à partir de laquelle on prévient l'utilisateur. */
export const STORAGE_WARNING_RATIO = 0.7;

export type BackupState = {
  expenses: unknown[];
  monthlyBudget: number;
  products: unknown[];
  sales: unknown[];
  customerDebts: unknown[];
};

export function serializeBackup(state: BackupState, now = new Date()): string {
  return JSON.stringify({
    app: "katorzinha",
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    ...state,
  });
}

export function getBackupFileName(): string {
  return `katorzinha-copia-${getLocalDateInputValue()}.json`;
}

/** Lit le texte d'un fichier de sauvegarde ; lève une Error en portugais si ce n'est pas du JSON. */
export function parseBackup(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("O arquivo não é um JSON válido.");
  }
}

export function estimateStorageChars(state: BackupState): number {
  return JSON.stringify(state).length;
}
