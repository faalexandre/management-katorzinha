/** Fonctions pures du graphique en secteurs « Despesas por categoria ». */

export type PieInput = { label: string; amount: number };

export type PieSlice = {
  key: string;
  label: string;
  amount: number;
  /** Part du total, entre 0 et 1. */
  share: number;
  /**
   * Couleur de la tranche : 0 à 4 = les cinq teintes validées, dans l'ordre des
   * tranches ; -1 = gris neutre (« Demais categorias »).
   */
  slot: number;
  /** Catégories regroupées dans « Demais categorias » (vide sinon). */
  merged: string[];
};

/** Nombre de teintes disponibles (voir `--ep-1…5` dans globals.css, validées avec le script de palette). */
export const PIE_COLORED_SLICES = 5;

export const OTHER_LABEL = "Demais categorias";

/**
 * Prépare les tranches : plus grande d'abord. Jusqu'à 5 catégories, chacune a sa
 * teinte. Au-delà, les 5 premières gardent leur teinte et le reste est regroupé
 * dans une tranche grise (ou nommée si une seule catégorie reste).
 *
 * Les teintes suivent l'ordre des tranches : deux tranches voisines (y compris la
 * dernière et la première, qui se touchent) sont toujours deux teintes
 * consécutives de la palette, celles que le validateur a vérifiées.
 */
export function buildPieSlices(entries: PieInput[]): PieSlice[] {
  const clean = entries
    .filter((entry) => Number.isFinite(entry.amount) && entry.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const total = clean.reduce((sum, entry) => sum + entry.amount, 0);

  if (total <= 0) {
    return [];
  }

  const colored = clean.slice(0, PIE_COLORED_SLICES);
  const tail = clean.slice(PIE_COLORED_SLICES);
  const slices: PieSlice[] = colored.map((entry, index) => ({
    key: entry.label,
    label: entry.label,
    amount: entry.amount,
    share: entry.amount / total,
    slot: index,
    merged: [],
  }));

  if (tail.length === 1) {
    slices.push({
      key: tail[0].label,
      label: tail[0].label,
      amount: tail[0].amount,
      share: tail[0].amount / total,
      slot: -1,
      merged: [],
    });
  } else if (tail.length > 1) {
    const amount = tail.reduce((sum, entry) => sum + entry.amount, 0);

    slices.push({
      key: "__demais__",
      label: OTHER_LABEL,
      amount,
      share: amount / total,
      slot: -1,
      merged: tail.map((entry) => entry.label),
    });
  }

  return slices;
}

export type SliceAngles = { start: number; end: number; mid: number };

/**
 * Angles (radians) de chaque tranche, à partir de 12 h dans le sens horaire.
 * `progress` (0 à 1) ne dessine qu'une part du cercle : sert à l'animation
 * d'ouverture, la tranche gardant ses proportions.
 */
export function layoutSlices(shares: number[], progress = 1): SliceAngles[] {
  const sweep = Math.PI * 2 * Math.min(1, Math.max(0, progress));
  let cursor = -Math.PI / 2;

  return shares.map((share) => {
    const start = cursor;
    const end = cursor + share * sweep;
    cursor = end;

    return { start, end, mid: (start + end) / 2 };
  });
}

export function polar(cx: number, cy: number, radius: number, angle: number) {
  return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
}

function fmt(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/**
 * Tracé d'une tranche d'anneau. Un espace de surface (`gap`, en radians) est
 * retiré de chaque côté : c'est lui qui sépare les tranches, sans contour.
 * Un cercle complet (une seule catégorie) est tracé comme un anneau entier.
 */
export function donutSlicePath(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  start: number,
  end: number,
  gap = 0,
): string {
  const sweep = end - start;

  if (sweep <= 0) {
    return "";
  }

  if (sweep >= Math.PI * 2 - 1e-6) {
    return (
      `M${fmt(cx + outer)},${fmt(cy)}A${outer},${outer} 0 1 1 ${fmt(cx - outer)},${fmt(cy)}` +
      `A${outer},${outer} 0 1 1 ${fmt(cx + outer)},${fmt(cy)}Z` +
      `M${fmt(cx + inner)},${fmt(cy)}A${inner},${inner} 0 1 0 ${fmt(cx - inner)},${fmt(cy)}` +
      `A${inner},${inner} 0 1 0 ${fmt(cx + inner)},${fmt(cy)}Z`
    );
  }

  // L'espace ne doit jamais manger la tranche entière.
  const pad = Math.min(gap / 2, sweep / 3);
  const a0 = start + pad;
  const a1 = end - pad;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const o0 = polar(cx, cy, outer, a0);
  const o1 = polar(cx, cy, outer, a1);
  const i1 = polar(cx, cy, inner, a1);
  const i0 = polar(cx, cy, inner, a0);

  return (
    `M${fmt(o0.x)},${fmt(o0.y)}A${outer},${outer} 0 ${large} 1 ${fmt(o1.x)},${fmt(o1.y)}` +
    `L${fmt(i1.x)},${fmt(i1.y)}A${inner},${inner} 0 ${large} 0 ${fmt(i0.x)},${fmt(i0.y)}Z`
  );
}

const percentFormatter = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 0,
});

/** 0,42 → « 42% » ; 0,004 → « <1% ». */
export function formatShare(share: number): string {
  if (share > 0 && share < 0.005) {
    return "<1%";
  }

  return percentFormatter.format(share);
}
