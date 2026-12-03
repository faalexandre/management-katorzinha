"use client";

import { useId, useMemo, useState, type FocusEvent, type KeyboardEvent } from "react";

import { formatCompactAmount } from "../../lib/chart";
import { formatCurrency } from "../../lib/formatters";
import {
  buildPieSlices,
  donutSlicePath,
  formatShare,
  layoutSlices,
  polar,
  type PieSlice,
} from "../../lib/pie";
import { useTween } from "./useChartMotion";

export type ExpenseSlice = { category: string; amount: number };

// Géométrie (viewBox 220 × 220) : anneau de 38 px, marge pour le soulèvement au survol.
const SIZE = 220;
const CENTER = SIZE / 2;
const OUTER = 100;
const INNER = 62;
const MID = (OUTER + INNER) / 2;
const GAP = 2 / MID; // espace de 2 px entre les tranches, en radians
const LIFT = 6;
const MIN_LABEL_ARC = 36; // longueur d'arc minimale (px) pour écrire le pourcentage dans la tranche

function slotClass(slice: PieSlice): string {
  return slice.slot < 0 ? "ep-other" : `ep-s${slice.slot + 1}`;
}

/** Montant au centre de l'anneau : compact quand il deviendrait trop large. */
function formatCenterAmount(value: number): string {
  return value >= 1_000_000 ? `${formatCompactAmount(value)} Kz` : formatCurrency(value);
}

function describe(slice: PieSlice): string {
  return (
    `${slice.label}: ${formatCurrency(slice.amount)}, ${formatShare(slice.share)} das despesas` +
    (slice.merged.length > 0 ? `, inclui ${slice.merged.join(", ")}` : "")
  );
}

export function ExpensesPieChart({
  data,
  monthLabel,
  duration = 900,
}: {
  data: ExpenseSlice[];
  monthLabel: string;
  /** Durée de l'animation d'ouverture en ms (0 = aucune). */
  duration?: number;
}) {
  const hintId = `${useId().replace(/[^a-zA-Z0-9_-]/g, "")}-hint`;
  const slices = useMemo(
    () => buildPieSlices(data.map(({ category, amount }) => ({ label: category, amount }))),
    [data],
  );
  const total = useMemo(() => slices.reduce((sum, slice) => sum + slice.amount, 0), [slices]);

  const [hover, setHover] = useState<number | null>(null);
  const [kbIndex, setKbIndex] = useState<number | null>(null);
  const [focusVisible, setFocusVisible] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  // L'anneau se dessine dans le sens horaire à l'ouverture ; le total « monte » jusqu'à sa valeur.
  const [progress = 0] = useTween([1], duration);
  const [animatedTotal = 0] = useTween([total], duration);
  const angles = layoutSlices(
    slices.map((slice) => slice.share),
    progress,
  );
  const settled = progress > 0.985;
  const gap = slices.length > 1 ? GAP : 0;

  const active = hover ?? (focusVisible ? kbIndex : null);
  const activeSlice = active !== null ? slices[active] : undefined;

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = slices.length - 1;
    const base = kbIndex ?? 0;
    let next: number | null = null;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = Math.min(base + 1, last);
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = Math.max(base - 1, 0);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else if (event.key === "Escape") {
      setKbIndex(null);
      return;
    }

    if (next !== null) {
      event.preventDefault();
      setKbIndex(next);
      setAnnouncement(describe(slices[next]));
    }
  }

  function handleFocus(event: FocusEvent<HTMLDivElement>) {
    let visibleFocus = true;
    try {
      visibleFocus = event.currentTarget.matches(":focus-visible");
    } catch {
      // Environnement sans :focus-visible : on affiche le détail.
    }

    setFocusVisible(visibleFocus);
    if (visibleFocus && kbIndex === null && slices.length > 0) {
      setKbIndex(0);
      setAnnouncement(describe(slices[0]));
    }
  }

  // Sans dépense : l'anneau reste affiché (vide) pour que le graphique soit toujours visible.
  if (slices.length === 0) {
    return (
      <div className="ep ep-empty">
        <div
          className="ep-figure"
          role="img"
          aria-label={`Gráfico de pizza vazio: nenhuma despesa registrada em ${monthLabel}`}
        >
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true" focusable="false" className="ep-svg">
            <path
              className="ep-empty-ring"
              d={donutSlicePath(CENTER, CENTER, OUTER, INNER, -Math.PI / 2, (3 * Math.PI) / 2)}
            />
          </svg>
          <div className="ep-center" aria-hidden="true">
            <span className="ep-center-label">Sem despesas</span>
            <strong className="ep-center-value">{formatCurrency(0)}</strong>
            <span className="ep-center-sub">{monthLabel}</span>
          </div>
        </div>
        <p className="module-empty">Nenhuma despesa registrada em {monthLabel}.</p>
      </div>
    );
  }

  return (
    <div className="ep">
      <p id={hintId} className="sr-only">
        Use as setas para percorrer as categorias, Início e Fim para ir à primeira e à última.
      </p>
      <p className="sr-only" role="status">
        {announcement}
      </p>

      <div
        className="ep-figure"
        tabIndex={0}
        role="group"
        aria-roledescription="gráfico de pizza"
        aria-label={`Gráfico de pizza: despesas por categoria em ${monthLabel}`}
        aria-describedby={hintId}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        onBlur={() => setFocusVisible(false)}
      >
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          aria-hidden="true"
          focusable="false"
          className="ep-svg"
        >
          {slices.map((slice, index) => {
            const angle = angles[index];
            const lift = active === index ? polar(0, 0, LIFT, angle.mid) : { x: 0, y: 0 };
            const arc = (angle.end - angle.start) * MID;
            const showLabel = settled && slices.length > 1 && arc >= MIN_LABEL_ARC;
            const labelPoint = polar(CENTER, CENTER, MID, angle.mid);

            return (
              <g
                key={slice.key}
                className={`ep-slice ${slotClass(slice)}${active === index ? " ep-active" : ""}${
                  active !== null && active !== index ? " ep-dim" : ""
                }`}
                style={{ transform: `translate(${lift.x}px, ${lift.y}px)` }}
                onPointerEnter={() => setHover(index)}
                onPointerLeave={() => setHover(null)}
              >
                <path d={donutSlicePath(CENTER, CENTER, OUTER, INNER, angle.start, angle.end, gap)} />
                {showLabel && (
                  <text
                    className={`ep-label ${slice.slot === 1 || slice.slot === 3 || slice.slot < 0 ? "ep-ink-dark" : "ep-ink-light"}`}
                    x={labelPoint.x}
                    y={labelPoint.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {formatShare(slice.share)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        <div className="ep-center" aria-hidden="true">
          {activeSlice ? (
            <>
              <span className="ep-center-label">{activeSlice.label}</span>
              <strong className="ep-center-value">{formatCurrency(activeSlice.amount)}</strong>
              <span className="ep-center-sub">{formatShare(activeSlice.share)} do total</span>
            </>
          ) : (
            <>
              <span className="ep-center-label">Total do mês</span>
              <strong className="ep-center-value">{formatCenterAmount(animatedTotal)}</strong>
              <span className="ep-center-sub">
                {slices.length} {slices.length === 1 ? "categoria" : "categorias"}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Légende = tableau : nom, montant et part de chaque catégorie. */}
      <table className="ep-legend">
        <caption className="sr-only">Despesas por categoria em {monthLabel}</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Categoria</th>
            <th scope="col">Valor</th>
            <th scope="col">Participação</th>
          </tr>
        </thead>
        <tbody>
          {slices.map((slice, index) => (
            <tr
              key={slice.key}
              className={active === index ? "ep-row-active" : undefined}
              onPointerEnter={() => setHover(index)}
              onPointerLeave={() => setHover(null)}
            >
              <th scope="row">
                <span className={`ep-swatch ${slotClass(slice)}`} aria-hidden="true" />
                <span className="ep-name">
                  {slice.label}
                  {slice.merged.length > 0 && (
                    <>
                      <span className="ep-sub" aria-hidden="true">
                        {slice.merged.length} categorias
                      </span>
                      <span className="sr-only"> (inclui {slice.merged.join(", ")})</span>
                    </>
                  )}
                </span>
              </th>
              <td className="ep-amount">{formatCurrency(slice.amount)}</td>
              <td className="ep-share">{formatShare(slice.share)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td className="ep-amount">{formatCurrency(total)}</td>
            <td className="ep-share">100%</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
