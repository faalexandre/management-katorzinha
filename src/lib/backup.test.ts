import { describe, expect, test } from "vitest";

import {
  BACKUP_VERSION,
  estimateStorageChars,
  getBackupFileName,
  parseBackup,
  serializeBackup,
} from "./backup";

const state = {
  expenses: [{ id: "1", amount: 10, category: "Frutas", date: "2026-03-01", description: "x" }],
  monthlyBudget: 1000,
  products: [],
  sales: [],
  customerDebts: [],
};

describe("backup", () => {
  test("serializeBackup ajoute l'identité, la version et la date d'export", () => {
    const parsed = JSON.parse(serializeBackup(state, new Date("2026-03-15T12:00:00Z")));

    expect(parsed).toMatchObject({
      app: "katorzinha",
      version: BACKUP_VERSION,
      exportedAt: "2026-03-15T12:00:00.000Z",
      monthlyBudget: 1000,
    });
    expect(parsed.expenses).toHaveLength(1);
  });

  test("parseBackup relit une sauvegarde et rejette un JSON invalide", () => {
    expect(parseBackup(serializeBackup(state))).toMatchObject({ monthlyBudget: 1000 });
    expect(() => parseBackup("pas du json")).toThrow("O arquivo não é um JSON válido.");
  });

  test("getBackupFileName produit un nom de fichier daté", () => {
    expect(getBackupFileName()).toMatch(/^katorzinha-copia-\d{4}-\d{2}-\d{2}\.json$/);
  });

  test("estimateStorageChars croît avec le nombre de dépenses", () => {
    const small = estimateStorageChars(state);
    const big = estimateStorageChars({
      ...state,
      expenses: Array.from({ length: 100 }, () => state.expenses[0]),
    });

    expect(big).toBeGreaterThan(small * 50);
  });
});
