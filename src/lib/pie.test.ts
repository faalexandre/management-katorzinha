import { describe, expect, test } from "vitest";

import {
  OTHER_LABEL,
  buildPieSlices,
  donutSlicePath,
  formatShare,
  layoutSlices,
  polar,
} from "./pie";

const entries = (...amounts: number[]) =>
  amounts.map((amount, index) => ({ label: `Cat ${index + 1}`, amount }));

describe("buildPieSlices", () => {
  test("trie du plus grand au plus petit et donne les teintes dans l'ordre des tranches", () => {
    const slices = buildPieSlices([
      { label: "B", amount: 100 },
      { label: "A", amount: 300 },
      { label: "C", amount: 600 },
    ]);

    expect(slices.map((slice) => slice.label)).toEqual(["C", "A", "B"]);
    expect(slices.map((slice) => slice.slot)).toEqual([0, 1, 2]);
    expect(slices.map((slice) => slice.share)).toEqual([0.6, 0.3, 0.1]);
  });

  test("les parts totalisent 100 % et les montants sont conservés", () => {
    const slices = buildPieSlices(entries(10, 20, 30, 40, 50, 60, 70, 80));

    expect(slices.reduce((sum, slice) => sum + slice.share, 0)).toBeCloseTo(1);
    expect(slices.reduce((sum, slice) => sum + slice.amount, 0)).toBe(360);
  });

  test("jusqu'à 5 catégories : une teinte chacune, aucun regroupement", () => {
    const slices = buildPieSlices(entries(5, 4, 3, 2, 1));

    expect(slices).toHaveLength(5);
    expect(slices.map((slice) => slice.slot)).toEqual([0, 1, 2, 3, 4]);
    expect(slices.every((slice) => slice.merged.length === 0)).toBe(true);
  });

  test("au-delà de 5, le reste est regroupé dans une tranche grise « Demais categorias »", () => {
    const slices = buildPieSlices(entries(70, 60, 50, 40, 30, 20, 10));

    expect(slices).toHaveLength(6);
    expect(slices[5]).toMatchObject({
      label: OTHER_LABEL,
      slot: -1,
      amount: 30,
      merged: ["Cat 6", "Cat 7"],
    });
    expect(slices.slice(0, 5).map((slice) => slice.slot)).toEqual([0, 1, 2, 3, 4]);
  });

  test("une seule catégorie restante garde son vrai nom (en gris)", () => {
    const slices = buildPieSlices(entries(60, 50, 40, 30, 20, 10));

    expect(slices).toHaveLength(6);
    expect(slices[5]).toMatchObject({ label: "Cat 6", slot: -1, merged: [] });
  });

  test("ignore les montants nuls, négatifs ou invalides ; renvoie [] sans rien", () => {
    expect(buildPieSlices([{ label: "A", amount: 0 }, { label: "B", amount: -5 }, { label: "C", amount: NaN }])).toEqual([]);
    expect(buildPieSlices([])).toEqual([]);
    expect(buildPieSlices([{ label: "A", amount: 10 }, { label: "B", amount: 0 }])).toHaveLength(1);
  });

  test("ne modifie pas le tableau d'entrée", () => {
    const input = entries(1, 3, 2);

    buildPieSlices(input);

    expect(input.map((entry) => entry.amount)).toEqual([1, 3, 2]);
  });
});

describe("layoutSlices", () => {
  test("part de 12 h dans le sens horaire et couvre le cercle", () => {
    const angles = layoutSlices([0.5, 0.25, 0.25]);

    expect(angles[0].start).toBeCloseTo(-Math.PI / 2);
    expect(angles[0].end).toBeCloseTo(Math.PI / 2); // moitié = jusqu'à 6 h
    expect(angles[2].end).toBeCloseTo(-Math.PI / 2 + Math.PI * 2);
    expect(angles[1].start).toBeCloseTo(angles[0].end); // contiguës
  });

  test("la progression réduit l'arc total sans changer les proportions", () => {
    const half = layoutSlices([0.5, 0.5], 0.5);

    expect(half[1].end - half[0].start).toBeCloseTo(Math.PI);
    expect(half[0].end - half[0].start).toBeCloseTo(Math.PI / 2);
    expect(layoutSlices([1], 0)[0].end).toBeCloseTo(layoutSlices([1], 0)[0].start);
  });

  test("borne la progression entre 0 et 1", () => {
    expect(layoutSlices([1], 5)[0].end - layoutSlices([1], 5)[0].start).toBeCloseTo(Math.PI * 2);
    expect(layoutSlices([1], -3)[0].end - layoutSlices([1], -3)[0].start).toBeCloseTo(0);
  });
});

describe("donutSlicePath", () => {
  test("commence à 12 h sur le cercle extérieur", () => {
    const top = polar(100, 100, 80, -Math.PI / 2);

    expect(top.x).toBeCloseTo(100);
    expect(top.y).toBeCloseTo(20);
    expect(donutSlicePath(100, 100, 80, 50, -Math.PI / 2, 0)).toMatch(/^M100,20A80,80 0 0 1 180,100L150,100A50,50 0 0 0 100,50Z$/);
  });

  test("utilise le grand arc au-delà d'un demi-cercle", () => {
    const path = donutSlicePath(100, 100, 80, 50, -Math.PI / 2, Math.PI);

    expect(path).toContain("A80,80 0 1 1");
    expect(path).toContain("A50,50 0 1 0");
  });

  test("l'espace entre tranches raccourcit chaque arc des deux côtés", () => {
    const without = donutSlicePath(100, 100, 80, 50, 0, 1);
    const withGap = donutSlicePath(100, 100, 80, 50, 0, 1, 0.1);

    expect(withGap).not.toBe(without);
    expect(withGap.startsWith("M")).toBe(true);
  });

  test("l'espace ne mange jamais une très petite tranche", () => {
    const tiny = donutSlicePath(100, 100, 80, 50, 0, 0.01, 0.5);

    expect(tiny).not.toBe("");
    expect(tiny).not.toContain("NaN");
  });

  test("une tranche vide ne dessine rien", () => {
    expect(donutSlicePath(100, 100, 80, 50, 1, 1)).toBe("");
  });

  test("un cercle complet est tracé comme un anneau (deux contours)", () => {
    const ring = donutSlicePath(100, 100, 80, 50, -Math.PI / 2, (3 * Math.PI) / 2);

    expect((ring.match(/M/g) ?? []).length).toBe(2);
    expect(ring).not.toContain("NaN");
  });
});

describe("formatShare", () => {
  test("arrondit au pourcent et signale les très petites parts", () => {
    expect(formatShare(0.4237)).toBe("42%");
    expect(formatShare(1)).toBe("100%");
    expect(formatShare(0.004)).toBe("<1%");
    expect(formatShare(0)).toBe("0%");
  });
});
