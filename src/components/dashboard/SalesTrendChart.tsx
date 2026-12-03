"use client";

import {
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

import { getMonthKey } from "../../lib/business";
import {
  areaPath,
  computeChartStats,
  formatCompactAmount,
  formatPercentChange,
  monotonePath,
  niceScale,
  percentChange,
} from "../../lib/chart";
import { formatCurrency } from "../../lib/formatters";
import { useElementWidth, useTween } from "./useChartMotion";

export type SalesPeriod = {
  /** « 2026-03 » */
  key: string;
  /** « mar » */
  month: string;
  /** « março de 2026 » */
  label: string;
  value: number;
};

const RANGES = [3, 6, 12] as const;
const HEIGHT = 264;
const MARGIN = { top: 30, right: 22, bottom: 30, left: 50 };

type View = "chart" | "table";

/** Variation signée : flèche + signe + période de référence (jamais la couleur seule). */
function Delta({
  change,
  reference,
  emptyLabel,
}: {
  change: number | null;
  reference: string;
  emptyLabel?: string;
}) {
  if (change === null) {
    return emptyLabel ? <span className="sc-delta sc-flat">{emptyLabel}</span> : null;
  }

  const direction = change > 0 ? "up" : change < 0 ? "down" : "flat";

  return (
    <span className={`sc-delta sc-${direction}`}>
      <span aria-hidden="true">{direction === "up" ? "▲" : direction === "down" ? "▼" : "■"}</span>{" "}
      {formatPercentChange(change)} <span className="sc-delta-ref">vs {reference}</span>
    </span>
  );
}

function SalesTable({
  rows,
  title,
  hidden,
}: {
  rows: SalesPeriod[];
  title: string;
  hidden?: boolean;
}) {
  return (
    <table className={hidden ? "sr-only" : "sc-table"}>
      <caption className={hidden ? undefined : "sr-only"}>
        Vendas registradas de {title} por mês
      </caption>
      <thead>
        <tr>
          <th scope="col">Mês</th>
          <th scope="col">Vendas</th>
          <th scope="col">Variação</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => {
          const change = index > 0 ? percentChange(row.value, rows[index - 1].value) : null;

          return (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td>{formatCurrency(row.value)}</td>
              <td>{change === null ? "—" : formatPercentChange(change)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function SalesTrendChart({
  data,
  title,
  duration = 700,
}: {
  data: SalesPeriod[];
  title: string;
  /** Durée des animations en ms (0 = aucune). */
  duration?: number;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const headingId = `${uid}-title`;
  const hintId = `${uid}-hint`;
  const gradientId = `${uid}-wash`;
  const rangeName = `${uid}-range`;
  const rangeLabelId = `${uid}-range-label`;

  const ranges = RANGES.filter((candidate) => candidate <= data.length);
  const defaultRange = ranges.filter((candidate) => candidate <= 6).pop() ?? data.length;
  const [range, setRange] = useState<number>(defaultRange);
  const [view, setView] = useState<View>("chart");
  const [hover, setHover] = useState<number | null>(null);
  const [kbIndex, setKbIndex] = useState<number | null>(null);
  const [focusVisible, setFocusVisible] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const effectiveRange = Math.min(range, data.length) || data.length;
  const visible = useMemo(() => data.slice(-effectiveRange), [data, effectiveRange]);
  const n = visible.length;
  const values = useMemo(() => visible.map((period) => period.value), [visible]);
  const stats = useMemo(() => computeChartStats(values), [values]);
  const hasSales = data.some(({ value }) => value > 0);
  const currentKey = getMonthKey(new Date());

  const animated = useTween(values, duration);
  const shown = visible.map((_, index) => animated[index] ?? 0);
  const settled = shown.every((value, index) => Math.abs(value - values[index]) < 0.5);
  const kpis = useTween(
    [stats.total, stats.average, stats.best?.value ?? 0, stats.last],
    duration,
  );

  const { ref: plotRef, width, element: plotElement } = useElementWidth<HTMLDivElement>(640);
  const innerW = Math.max(width - MARGIN.left - MARGIN.right, 40);
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom;
  const baselineY = MARGIN.top + innerH;
  const scale = useMemo(() => niceScale(Math.max(...values, 0)), [values]);
  const slot = n > 0 ? innerW / n : innerW;
  const xAt = (index: number) => MARGIN.left + slot * (index + 0.5);
  const yAt = (value: number) => MARGIN.top + innerH * (1 - value / scale.max);

  const points = shown.map((value, index) => ({ x: xAt(index), y: yAt(value) }));
  const linePath = monotonePath(points);
  const wash = areaPath(linePath, points, baselineY);

  const active = hover ?? (focusVisible ? kbIndex : null);
  const labelStep = slot < 30 ? 2 : 1;
  const last = n - 1;
  const showPeakLabel =
    stats.best !== null && stats.best.index !== last && Math.abs(stats.best.index - last) >= 2;

  function indexFromPointer(clientX: number): number {
    const rect = plotElement?.getBoundingClientRect();
    const left = rect ? rect.left : 0;
    const raw = (clientX - left - MARGIN.left) / slot - 0.5;

    return Math.min(last, Math.max(0, Math.round(raw)));
  }

  function describe(index: number): string {
    const period = visible[index];
    const change = index > 0 ? percentChange(period.value, visible[index - 1].value) : null;

    return (
      `${period.label}: ${formatCurrency(period.value)}` +
      (change === null ? "" : `, ${formatPercentChange(change)} em relação a ${visible[index - 1].month}`)
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const base = kbIndex ?? last;
    let next: number | null = null;

    if (event.key === "ArrowRight") next = Math.min(base + 1, last);
    else if (event.key === "ArrowLeft") next = Math.max(base - 1, 0);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else if (event.key === "Escape") {
      setKbIndex(null);
      return;
    }

    if (next !== null) {
      event.preventDefault();
      setKbIndex(next);
      setAnnouncement(describe(next));
    }
  }

  function handleFocus(event: React.FocusEvent<HTMLDivElement>) {
    let visibleFocus = true;
    try {
      visibleFocus = event.currentTarget.matches(":focus-visible");
    } catch {
      // Navigateur ou environnement sans :focus-visible : on affiche le détail.
    }

    setFocusVisible(visibleFocus);
    if (visibleFocus && kbIndex === null) {
      setKbIndex(last);
      setAnnouncement(describe(last));
    }
  }

  function handlePointer(event: PointerEvent<HTMLDivElement>) {
    setHover(indexFromPointer(event.clientX));
  }

  const activePeriod = active !== null ? visible[active] : null;
  const activeChange =
    active !== null && active > 0
      ? percentChange(visible[active].value, visible[active - 1].value)
      : null;
  const tipX = active !== null ? xAt(active) : 0;
  const tipY = active !== null ? yAt(shown[active] ?? 0) : 0;
  const tipBelow = tipY < 96;
  const tipTransform = `translate(${
    tipX < 96 ? "-18px" : tipX > width - 96 ? "calc(-100% + 18px)" : "-50%"
  }, ${tipBelow ? "16px" : "calc(-100% - 14px)"})`;

  return (
    <div className="sales-chart-block">
      {hasSales && ranges.length > 1 && (
        // Filtre de période : une seule rangée au-dessus du graphique qu'il pilote.
        <div className="sc-range" role="radiogroup" aria-labelledby={rangeLabelId}>
          <span id={rangeLabelId} className="sc-range-label">
            Período
          </span>
          <div className="sc-range-options">
            {ranges.map((candidate) => (
              <label className="sc-range-option" key={candidate}>
                <input
                  type="radio"
                  name={rangeName}
                  value={candidate}
                  checked={effectiveRange === candidate}
                  onChange={() => {
                    setRange(candidate);
                    setHover(null);
                    setKbIndex(null);
                  }}
                />
                <span>{candidate} meses</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <section className="folio-panel sales-chart" aria-labelledby={headingId}>
        <div className="sc-header">
          <div>
            <h2 id={headingId}>Movimento de vendas</h2>
            <p className="panel-note">{title} · vendas registradas por mês</p>
          </div>
          {hasSales && (
            <div className="sc-view" role="group" aria-label="Forma de exibição">
              <button
                type="button"
                aria-pressed={view === "chart"}
                onClick={() => setView("chart")}
              >
                Gráfico
              </button>
              <button
                type="button"
                aria-pressed={view === "table"}
                onClick={() => setView("table")}
              >
                Tabela
              </button>
            </div>
          )}
        </div>

        {!hasSales ? (
          <p className="module-empty">Ainda não há vendas nos últimos meses.</p>
        ) : (
          <>
            <dl className="sc-kpis">
              <div className="sc-kpi">
                <dt>Total no período</dt>
                <dd className="sc-kpi-value">{formatCurrency(kpis[0] ?? 0)}</dd>
                <dd className="sc-kpi-sub">
                  {n} {n === 1 ? "mês" : "meses"}
                </dd>
              </div>
              <div className="sc-kpi">
                <dt>Média mensal</dt>
                <dd className="sc-kpi-value">{formatCurrency(kpis[1] ?? 0)}</dd>
                <dd className="sc-kpi-sub">por mês</dd>
              </div>
              <div className="sc-kpi">
                <dt>Melhor mês</dt>
                <dd className="sc-kpi-value">{formatCurrency(kpis[2] ?? 0)}</dd>
                <dd className="sc-kpi-sub">
                  {stats.best ? visible[stats.best.index].label : "—"}
                </dd>
              </div>
              <div className="sc-kpi">
                <dt>Último mês</dt>
                <dd className="sc-kpi-value">{formatCurrency(kpis[3] ?? 0)}</dd>
                <dd className="sc-kpi-sub">
                  <Delta
                    change={stats.change}
                    reference={n > 1 ? visible[n - 2].month : ""}
                    emptyLabel="Sem mês anterior para comparar"
                  />
                </dd>
              </div>
            </dl>

            {view === "table" ? (
              <SalesTable rows={visible} title={title} />
            ) : (
              <>
                <SalesTable rows={visible} title={title} hidden />
                <p id={hintId} className="sr-only">
                  Use as setas esquerda e direita para percorrer os meses, Início e Fim para ir ao
                  primeiro e ao último.
                </p>
                <p className="sr-only" role="status">
                  {announcement}
                </p>

                <div
                  ref={plotRef}
                  className="sc-plot"
                  style={{ height: HEIGHT }}
                  tabIndex={0}
                  role="group"
                  aria-roledescription="gráfico"
                  aria-label={`Gráfico de área: vendas por mês, ${title}`}
                  aria-describedby={hintId}
                  onPointerMove={handlePointer}
                  onPointerDown={handlePointer}
                  onPointerLeave={() => setHover(null)}
                  onPointerCancel={() => setHover(null)}
                  onKeyDown={handleKeyDown}
                  onFocus={handleFocus}
                  onBlur={() => setFocusVisible(false)}
                >
                  <svg
                    width={width}
                    height={HEIGHT}
                    viewBox={`0 0 ${width} ${HEIGHT}`}
                    aria-hidden="true"
                    focusable="false"
                  >
                    <defs>
                      <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" className="sc-wash-top" />
                        <stop offset="100%" className="sc-wash-bottom" />
                      </linearGradient>
                    </defs>

                    {scale.ticks.map((tick) => (
                      <g key={tick}>
                        <line
                          className={tick === 0 ? "sc-axis-line" : "sc-grid"}
                          x1={MARGIN.left}
                          x2={width - MARGIN.right}
                          y1={yAt(tick)}
                          y2={yAt(tick)}
                        />
                        <text
                          className="sc-tick"
                          x={MARGIN.left - 10}
                          y={yAt(tick)}
                          textAnchor="end"
                          dominantBaseline="middle"
                        >
                          {formatCompactAmount(tick)}
                        </text>
                      </g>
                    ))}

                    {visible.map((period, index) =>
                      index % labelStep === last % labelStep ? (
                        <text
                          key={period.key}
                          className={`sc-month${index === last ? " sc-month-current" : ""}`}
                          x={xAt(index)}
                          y={HEIGHT - 8}
                          textAnchor="middle"
                        >
                          {period.month}
                        </text>
                      ) : null,
                    )}

                    <path className="sc-area" d={wash} fill={`url(#${gradientId})`} />
                    <path className="sc-line" d={linePath} />

                    {active !== null && (
                      <line
                        className="sc-cross"
                        x1={xAt(active)}
                        x2={xAt(active)}
                        y1={MARGIN.top - 6}
                        y2={baselineY}
                      />
                    )}

                    {n > 0 && (
                      <circle
                        className="sc-halo"
                        cx={points[last].x}
                        cy={points[last].y}
                        r={9}
                      />
                    )}

                    {points.map((point, index) => (
                      <circle
                        key={visible[index].key}
                        className={`sc-dot${index === active ? " sc-dot-active" : ""}`}
                        cx={point.x}
                        cy={point.y}
                        r={index === active ? 6 : index === last ? 5 : 4}
                      />
                    ))}

                    {settled && stats.best && showPeakLabel && active !== stats.best.index && (
                      <text
                        className="sc-value-label"
                        x={Math.min(Math.max(points[stats.best.index].x, 30), width - 30)}
                        y={points[stats.best.index].y - 14}
                        textAnchor="middle"
                      >
                        {formatCompactAmount(stats.best.value)}
                      </text>
                    )}
                    {settled && n > 0 && stats.last > 0 && active !== last && (
                      <text
                        className="sc-value-label sc-value-label-strong"
                        x={Math.min(Math.max(points[last].x, 30), width - 30)}
                        y={points[last].y - 16}
                        textAnchor="middle"
                      >
                        {formatCompactAmount(stats.last)}
                      </text>
                    )}
                  </svg>

                  {activePeriod && (
                    <div
                      className="sc-tooltip"
                      aria-hidden="true"
                      style={{ left: tipX, top: tipY, transform: tipTransform }}
                    >
                      <span className="sc-tip-label">
                        <span className="sc-tip-key" />
                        {activePeriod.label}
                        {activePeriod.key === currentKey ? " · em andamento" : ""}
                      </span>
                      <strong className="sc-tip-value">{formatCurrency(activePeriod.value)}</strong>
                      <Delta
                        change={activeChange}
                        reference={active !== null && active > 0 ? visible[active - 1].month : ""}
                      />
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}
