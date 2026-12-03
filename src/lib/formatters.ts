// Les `Intl.*` coûtent cher à construire (≈ 70 µs chacun) : on les crée une
// seule fois au niveau du module au lieu d'un par appel. Sur 10 000 lignes,
// c'est la différence entre ~1,4 s et ~25 ms.
// Kwanza angolais : même présentation que la liste de prix (« 2.700,00 Kz »).
// On garde les séparateurs pt-BR (point pour les milliers, virgule pour les
// décimales) et on place « Kz » après le montant, comme en Angola.
const amountFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const CURRENCY_SYMBOL = "Kz";

const monthFormatter = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  year: "numeric",
});

export function formatCurrency(amount: number): string {
  // Espace insécable : le montant et « Kz » ne sont jamais séparés par un retour à la ligne.
  return `${amountFormatter.format(amount)} ${CURRENCY_SYMBOL}`;
}

/** « 2026-03 » → « março de 2026 ». */
export function formatMonthKey(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number);

  return monthFormatter.format(new Date(year, month - 1, 1));
}
