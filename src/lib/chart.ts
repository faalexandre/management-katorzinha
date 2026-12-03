/** Fonctions pures du graphique « Movimento de vendas » : échelles, courbe, statistiques. */

export type Point = { x: number; y: number };

export type NiceScale = { max: number; step: number; ticks: number[] };

/**
 * Échelle verticale « propre » : un pas de 1, 2, 2,5 ou 5 × 10ⁿ, et un maximum
 * multiple de ce pas, pour que les repères tombent sur des valeurs rondes
 * (0 / 10 mil / 20 mil…). Sans donnée (tout à zéro), une échelle neutre.
 */
export function niceScale(maxValue: number, tickTarget = 4): NiceScale {
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    return { max: 4, step: 1, ticks: [0, 1, 2, 3, 4] };
  }

  const rawStep = maxValue / tickTarget;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const residual = rawStep / magnitude;
  const niceResidual =
    residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10;
  const step = niceResidual * magnitude;
  const max = Math.ceil(maxValue / step - 1e-9) * step;
  const count = Math.round(max / step);
  const ticks = Array.from(
    { length: count + 1 },
    (_, index) => Math.round(index * step * 1e6) / 1e6,
  );

  return { max, step, ticks };
}

const compactFormatter = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** « 36.200 » → « 36,2 mil » : pour les repères de l'axe et les étiquettes. */
export function formatCompactAmount(value: number): string {
  return compactFormatter.format(value);
}

const percentFormatter = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

/** 12,5 → « +12,5% » ; -3 → « −3% » ; 0 → « 0% ». */
export function formatPercentChange(percent: number): string {
  return percentFormatter.format(percent / 100);
}

function num(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/**
 * Courbe lisse qui passe par tous les points sans jamais dépasser leurs
 * valeurs (interpolation monotone de Fritsch-Carlson) : aucune « bosse » sous
 * zéro ni au-dessus du maximum, contrairement à une spline classique.
 */
export function monotonePath(points: Point[]): string {
  const n = points.length;

  if (n === 0) {
    return "";
  }

  if (n === 1) {
    return `M${num(points[0].x)},${num(points[0].y)}`;
  }

  const dx: number[] = [];
  const secant: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(points[i + 1].x - points[i].x);
    secant.push((points[i + 1].y - points[i].y) / dx[i]);
  }

  const tangent: number[] = new Array(n);
  tangent[0] = secant[0];
  tangent[n - 1] = secant[n - 2];
  for (let i = 1; i < n - 1; i++) {
    tangent[i] =
      secant[i - 1] * secant[i] <= 0 ? 0 : (secant[i - 1] + secant[i]) / 2;
  }

  for (let i = 0; i < n - 1; i++) {
    if (secant[i] === 0) {
      tangent[i] = 0;
      tangent[i + 1] = 0;
      continue;
    }

    const a = tangent[i] / secant[i];
    const b = tangent[i + 1] / secant[i];
    const sum = a * a + b * b;

    if (sum > 9) {
      const tau = 3 / Math.sqrt(sum);
      tangent[i] = tau * a * secant[i];
      tangent[i + 1] = tau * b * secant[i];
    }
  }

  let path = `M${num(points[0].x)},${num(points[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const third = dx[i] / 3;
    path +=
      `C${num(points[i].x + third)},${num(points[i].y + tangent[i] * third)}` +
      ` ${num(points[i + 1].x - third)},${num(points[i + 1].y - tangent[i + 1] * third)}` +
      ` ${num(points[i + 1].x)},${num(points[i + 1].y)}`;
  }

  return path;
}

/** Ferme la courbe sur la ligne de base pour dessiner la zone sous la courbe. */
export function areaPath(linePath: string, points: Point[], baselineY: number): string {
  if (points.length === 0) {
    return "";
  }

  const first = points[0];
  const last = points[points.length - 1];

  return `${linePath}L${num(last.x)},${num(baselineY)}L${num(first.x)},${num(baselineY)}Z`;
}

export type ChartStats = {
  total: number;
  average: number;
  /** Mois le plus fort (le plus récent en cas d'égalité) ; `null` s'il n'y a aucune vente. */
  best: { index: number; value: number } | null;
  last: number;
  previous: number | null;
  /** Variation du dernier mois par rapport au précédent, en % ; `null` si le précédent est à zéro. */
  change: number | null;
};

export function percentChange(current: number, previous: number): number | null {
  return previous > 0 ? ((current - previous) / previous) * 100 : null;
}

export function computeChartStats(values: number[]): ChartStats {
  const total = Math.round(values.reduce((sum, value) => sum + value, 0) * 100) / 100;
  const average = values.length > 0 ? Math.round((total / values.length) * 100) / 100 : 0;

  let best: ChartStats["best"] = null;
  values.forEach((value, index) => {
    if (value > 0 && (best === null || value >= best.value)) {
      best = { index, value };
    }
  });

  const last = values.length > 0 ? values[values.length - 1] : 0;
  const previous = values.length > 1 ? values[values.length - 2] : null;

  return {
    total,
    average,
    best,
    last,
    previous,
    change: previous === null ? null : percentChange(last, previous),
  };
}
