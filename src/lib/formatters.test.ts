import { describe, expect, test } from "vitest";

import { formatDate } from "./business";
import { formatCurrency, formatMonthKey } from "./formatters";

describe("formatCurrency", () => {
  test("formate en kwanza angolais, comme la liste de prix", () => {
    // Espace insécable entre le montant et « Kz » : on la normalise pour comparer.
    expect(formatCurrency(1234.5).replace(/\s/g, " ")).toBe("1.234,50 Kz");
    expect(formatCurrency(2700).replace(/\s/g, " ")).toBe("2.700,00 Kz");
    expect(formatCurrency(0).replace(/\s/g, " ")).toBe("0,00 Kz");
    expect(formatCurrency(19000).replace(/\s/g, " ")).toBe("19.000,00 Kz");
  });

  test("n'affiche plus de réal et sépare le montant de « Kz » par une espace insécable", () => {
    expect(formatCurrency(10)).not.toContain("R$");
    expect(formatCurrency(10)).toBe("10,00 Kz");
  });

  test("gère les montants négatifs", () => {
    expect(formatCurrency(-50).replace(/\s/g, " ")).toBe("-50,00 Kz");
  });

  test("reste stable sur de nombreux appels (formateur partagé)", () => {
    for (let index = 0; index < 1000; index++) {
      expect(formatCurrency(index)).toBe(formatCurrency(index));
    }
  });
});

describe("formatMonthKey", () => {
  test("convertit AAAA-MM en nom de mois", () => {
    expect(formatMonthKey("2026-03")).toBe("março de 2026");
    expect(formatMonthKey("2025-12")).toBe("dezembro de 2025");
  });
});

describe("formatDate", () => {
  test("formate une date ISO au format jj/mm/aaaa", () => {
    expect(formatDate("2026-03-05")).toBe("05/03/2026");
  });
});
