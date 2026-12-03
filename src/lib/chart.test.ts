import { describe, expect, test } from "vitest";

import {
  areaPath,
  computeChartStats,
  formatCompactAmount,
  formatPercentChange,
  monotonePath,
  niceScale,
  percentChange,
} from "./chart";

describe("niceScale", () => {
  test("arrondit le maximum à un multiple d'un pas « rond »", () => {
    expect(niceScale(36200)).toEqual({ max: 40000, step: 10000, ticks: [0, 10000, 20000, 30000, 40000] });
    expect(niceScale(2860)).toEqual({ max: 3000, step: 1000, ticks: [0, 1000, 2000, 3000] });
    expect(niceScale(100)).toMatchObject({ max: 100, step: 25 });
  });

  test("le maximum couvre toujours la plus grande valeur", () => {
    for (const value of [1, 7, 99, 101, 1234.5, 54460, 1_000_000, 0.4]) {
      const scale = niceScale(value);

      expect(scale.max).toBeGreaterThanOrEqual(value);
      expect(scale.ticks[0]).toBe(0);
      expect(scale.ticks[scale.ticks.length - 1]).toBe(scale.max);
    }
  });

  test("renvoie une échelle neutre quand tout est à zéro ou invalide", () => {
    for (const value of [0, -5, Number.NaN, Infinity]) {
      expect(niceScale(value)).toEqual({ max: 4, step: 1, ticks: [0, 1, 2, 3, 4] });
    }
  });
});

describe("formats", () => {
  test("compacte les montants pour l'axe", () => {
    expect(formatCompactAmount(850)).toBe("850");
    // Intl insère une espace insécable avant « mil » : on la normalise pour comparer.
    expect(formatCompactAmount(36200).replace(/\s/g, " ")).toBe("36,2 mil");
    expect(formatCompactAmount(1_500_000)).toMatch(/1,5\s?mi/);
  });

  test("formate une variation signée", () => {
    expect(formatPercentChange(12.5)).toBe("+12,5%");
    expect(formatPercentChange(-3)).toMatch(/[-−]3%/);
    expect(formatPercentChange(0)).toBe("0%");
  });
});

describe("monotonePath", () => {
  test("est vide sans point et réduit à un M pour un point", () => {
    expect(monotonePath([])).toBe("");
    expect(monotonePath([{ x: 10, y: 20 }])).toBe("M10,20");
  });

  test("passe par chaque point et commence au premier", () => {
    const points = [
      { x: 0, y: 100 },
      { x: 50, y: 40 },
      { x: 100, y: 70 },
    ];

    const path = monotonePath(points);

    expect(path.startsWith("M0,100")).toBe(true);
    expect(path).toContain("50,40");
    expect(path.endsWith("100,70")).toBe(true);
    expect((path.match(/C/g) ?? []).length).toBe(2);
  });

  test("ne dépasse jamais la plage des valeurs (pas de bosse sous la ligne de base)", () => {
    // y croissant vers le bas : 200 est la ligne de base (valeur zéro).
    const points = [
      { x: 0, y: 200 },
      { x: 50, y: 200 },
      { x: 100, y: 20 },
      { x: 150, y: 200 },
    ];

    const numbers = monotonePath(points).match(/-?\d+(\.\d+)?/g)!.map(Number);
    const ys = numbers.filter((_, index) => index % 2 === 1);

    expect(Math.max(...ys)).toBeLessThanOrEqual(200);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(20);
  });

  test("garde un segment plat parfaitement plat", () => {
    const flat = monotonePath([
      { x: 0, y: 50 },
      { x: 40, y: 50 },
      { x: 80, y: 50 },
    ]);

    expect(flat).not.toMatch(/,(4\d|5[1-9]|6\d)(\s|$)/);
  });
});

describe("areaPath", () => {
  test("ferme la courbe sur la ligne de base", () => {
    const points = [
      { x: 0, y: 10 },
      { x: 100, y: 30 },
    ];

    expect(areaPath("M0,10L100,30", points, 200)).toBe("M0,10L100,30L100,200L0,200Z");
    expect(areaPath("", [], 200)).toBe("");
  });
});

describe("computeChartStats", () => {
  test("calcule total, moyenne, meilleur mois et variation", () => {
    const stats = computeChartStats([1000, 3000, 2000, 3000, 4500]);

    expect(stats.total).toBe(13500);
    expect(stats.average).toBe(2700);
    expect(stats.best).toEqual({ index: 4, value: 4500 });
    expect(stats.last).toBe(4500);
    expect(stats.previous).toBe(3000);
    expect(stats.change).toBeCloseTo(50);
  });

  test("en cas d'égalité, le meilleur mois est le plus récent", () => {
    expect(computeChartStats([5000, 1000, 5000, 200]).best).toEqual({ index: 2, value: 5000 });
  });

  test("sans vente : pas de meilleur mois, pas de variation", () => {
    const stats = computeChartStats([0, 0, 0]);

    expect(stats).toMatchObject({ total: 0, average: 0, best: null, last: 0, change: null });
  });

  test("le mois précédent à zéro n'a pas de variation en % (division par zéro)", () => {
    expect(computeChartStats([0, 1000]).change).toBeNull();
    expect(percentChange(1000, 0)).toBeNull();
    expect(percentChange(500, 1000)).toBe(-50);
  });

  test("un seul mois : pas de mois précédent", () => {
    expect(computeChartStats([800])).toMatchObject({ last: 800, previous: null, change: null });
    expect(computeChartStats([])).toMatchObject({ total: 0, average: 0, last: 0, best: null });
  });

  test("arrondit les sommes à 2 décimales (virgule flottante)", () => {
    expect(computeChartStats([100.1, 200.2]).total).toBe(300.3);
  });
});
