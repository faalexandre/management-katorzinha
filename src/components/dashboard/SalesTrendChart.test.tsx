import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SalesTrendChart, type SalesPeriod } from "./SalesTrendChart";

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const LABELS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

/** `values.length` mois consécutifs se terminant en décembre 2026. */
function makeData(values: number[]): SalesPeriod[] {
  const offset = 12 - values.length;

  return values.map((value, index) => {
    const month = offset + index;

    return {
      key: `2026-${String(month + 1).padStart(2, "0")}`,
      month: MONTHS[month],
      label: `${LABELS[month]} de 2026`,
      value,
    };
  });
}

// 12 mois : jan→dez. Les 6 derniers (jul→dez) : 4000, 5000, 3000, 6000, 8000, 6000.
const TWELVE = [1000, 2000, 1500, 2500, 3000, 3500, 4000, 5000, 3000, 6000, 8000, 6000];

/** Place le focus sur le graphique avec la touche Tab (un focus venu du clavier est « visible »). */
async function tabToPlot(user: ReturnType<typeof userEvent.setup>) {
  const plot = screen.getByRole("group", { name: /Gráfico de área: vendas por mês/ });

  for (let attempt = 0; attempt < 12 && document.activeElement !== plot; attempt++) {
    await user.tab();
  }

  expect(plot).toHaveFocus();
}

function norm(text: string | null): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

describe("SalesTrendChart", () => {
  beforeEach(() => {
    // Nous sommes le 15 mars 2026 pour la mention « en cours » (mois courant = mars).
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 15, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe("sans vente", () => {
    test("affiche le message vide, sans filtre ni indicateurs", () => {
      render(<SalesTrendChart data={makeData([0, 0, 0, 0, 0, 0])} title="Todos os produtos" duration={0} />);

      expect(screen.getByText("Ainda não há vendas nos últimos meses.")).toBeInTheDocument();
      expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
      expect(screen.queryByText("Total no período")).not.toBeInTheDocument();
    });

    test("garde le titre de la section et le sous-titre du produit", () => {
      render(<SalesTrendChart data={makeData([0, 0, 0])} title="Box Katorzinha" duration={0} />);

      expect(screen.getByRole("heading", { name: "Movimento de vendas" })).toBeInTheDocument();
      expect(screen.getByText(/Box Katorzinha · vendas registradas por mês/)).toBeInTheDocument();
    });
  });

  describe("indicateurs", () => {
    test("calcule total, moyenne, meilleur mois et dernier mois sur 6 mois par défaut", () => {
      render(<SalesTrendChart data={makeData(TWELVE)} title="Todos os produtos" duration={0} />);

      const kpis = Object.fromEntries(
        screen.getAllByText(/^(Total no período|Média mensal|Melhor mês|Último mês)$/).map((term) => {
          const group = term.closest(".sc-kpi") as HTMLElement;
          return [term.textContent, norm(group.textContent)];
        }),
      );

      // jul→dez : 4000+5000+3000+6000+8000+6000 = 32000 ; moyenne 5333,33.
      expect(kpis["Total no período"]).toContain("32.000,00 Kz");
      expect(kpis["Média mensal"]).toContain("5.333,33 Kz");
      expect(kpis["Melhor mês"]).toContain("8.000,00 Kz");
      expect(kpis["Melhor mês"]).toContain("novembro de 2026");
      expect(kpis["Último mês"]).toContain("6.000,00 Kz");
    });

    test("la variation du dernier mois porte flèche, signe et mois de référence", () => {
      render(<SalesTrendChart data={makeData(TWELVE)} title="Todos os produtos" duration={0} />);

      const last = screen.getByText("Último mês").closest(".sc-kpi") as HTMLElement;

      // 6000 vs 8000 (nov) = -25 %
      expect(norm(last.textContent)).toMatch(/▼.*[-−]25%.*vs nov/);
      expect(within(last).getByText(/[-−]25%/).closest(".sc-delta")).toHaveClass("sc-down");
    });

    test("une hausse est marquée comme telle", () => {
      render(<SalesTrendChart data={makeData([1000, 2000])} title="x" duration={0} />);

      const last = screen.getByText("Último mês").closest(".sc-kpi") as HTMLElement;

      expect(norm(last.textContent)).toMatch(/▲.*\+100%.*vs nov/);
      expect(within(last).getByText(/\+100%/).closest(".sc-delta")).toHaveClass("sc-up");
    });

    test("sans mois précédent exploitable, explique l'absence de comparaison", () => {
      render(<SalesTrendChart data={makeData([0, 5000])} title="x" duration={0} />);

      expect(screen.getByText("Sem mês anterior para comparar")).toBeInTheDocument();
    });
  });

  describe("filtre de période", () => {
    test("propose 3, 6 et 12 mois quand les données le permettent, 6 par défaut", () => {
      render(<SalesTrendChart data={makeData(TWELVE)} title="x" duration={0} />);

      const group = screen.getByRole("radiogroup", { name: "Período" });
      const radios = within(group).getAllByRole("radio");

      expect(radios.map((radio) => (radio as HTMLInputElement).value)).toEqual(["3", "6", "12"]);
      expect(screen.getByRole("radio", { name: "6 meses" })).toBeChecked();
      expect(document.querySelectorAll(".sc-dot")).toHaveLength(6);
    });

    test("ne propose que les périodes couvertes par les données", () => {
      render(<SalesTrendChart data={makeData([1, 2, 3, 4, 5, 6])} title="x" duration={0} />);

      const values = within(screen.getByRole("radiogroup")).getAllByRole("radio").map((r) => (r as HTMLInputElement).value);

      expect(values).toEqual(["3", "6"]);
    });

    test("changer de période met à jour le graphique ET les indicateurs", async () => {
      const user = userEvent.setup();
      render(<SalesTrendChart data={makeData(TWELVE)} title="x" duration={0} />);

      await user.click(screen.getByRole("radio", { name: "3 meses" }));
      expect(document.querySelectorAll(".sc-dot")).toHaveLength(3);
      // 3 derniers mois (out, nov, dez) : 6000 + 8000 + 6000.
      expect(norm(screen.getByText("Total no período").closest(".sc-kpi")!.textContent)).toContain("20.000,00 Kz");

      await user.click(screen.getByRole("radio", { name: "12 meses" }));
      expect(document.querySelectorAll(".sc-dot")).toHaveLength(12);
      expect(norm(screen.getByText("Total no período").closest(".sc-kpi")!.textContent)).toContain("45.500,00 Kz");
    });

    test("le filtre se commande au clavier (flèches sur les boutons radio)", async () => {
      const user = userEvent.setup();
      render(<SalesTrendChart data={makeData(TWELVE)} title="x" duration={0} />);

      screen.getByRole("radio", { name: "6 meses" }).focus();
      await user.keyboard("{ArrowRight}");

      expect(screen.getByRole("radio", { name: "12 meses" })).toBeChecked();
    });
  });

  describe("vue en tableau", () => {
    test("« Tabela » remplace le graphique par un tableau lisible avec les variations", async () => {
      const user = userEvent.setup();
      render(<SalesTrendChart data={makeData(TWELVE)} title="Box Katorzinha" duration={0} />);

      await user.click(screen.getByRole("button", { name: "Tabela" }));

      expect(document.querySelector(".sc-plot")).not.toBeInTheDocument();
      const table = screen.getByRole("table", { name: "Vendas registradas de Box Katorzinha por mês" });
      const rows = within(table).getAllByRole("row");
      expect(rows).toHaveLength(7); // en-tête + 6 mois
      expect(norm(rows[1].textContent)).toContain("julho de 2026");
      expect(norm(rows[1].textContent)).toContain("4.000,00 Kz");
      expect(norm(rows[1].textContent)).toContain("—"); // pas de mois précédent dans la période
      expect(norm(rows[2].textContent)).toMatch(/\+25%/); // 5000 vs 4000
      expect(screen.getByRole("button", { name: "Tabela" })).toHaveAttribute("aria-pressed", "true");
    });

    test("en vue graphique, un tableau masqué reste disponible pour les lecteurs d'écran", () => {
      render(<SalesTrendChart data={makeData(TWELVE)} title="x" duration={0} />);

      const table = screen.getByRole("table", { name: /Vendas registradas de x por mês/ });

      expect(table).toHaveClass("sr-only");
      expect(within(table).getAllByRole("row")).toHaveLength(7);
    });
  });

  describe("interaction", () => {
    function plot() {
      return screen.getByRole("group", { name: /Gráfico de área: vendas por mês/ });
    }

    test("le graphique est un groupe focalisable, décrit et nommé", () => {
      render(<SalesTrendChart data={makeData(TWELVE)} title="Box Katorzinha" duration={0} />);

      expect(plot()).toHaveAttribute("tabindex", "0");
      expect(plot()).toHaveAttribute("aria-roledescription", "gráfico");
      expect(plot()).toHaveAccessibleName("Gráfico de área: vendas por mês, Box Katorzinha");
      expect(plot()).toHaveAccessibleDescription(/setas esquerda e direita/);
      // Le dessin lui-même est masqué : les valeurs passent par le tableau et l'annonce.
      expect(plot().querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    });

    test("au clavier : focus sur le dernier mois, flèches, Début/Fin, annonce vocale", async () => {
      const user = userEvent.setup();
      render(<SalesTrendChart data={makeData(TWELVE)} title="x" duration={0} />);

      await tabToPlot(user);

      expect(screen.getByRole("status")).toHaveTextContent("dezembro de 2026: 6.000,00 Kz");
      expect(document.querySelector(".sc-tooltip")).toHaveTextContent("dezembro de 2026");

      await user.keyboard("{ArrowLeft}");
      expect(screen.getByRole("status")).toHaveTextContent(/novembro de 2026: 8\.000,00 Kz.*em relação a out/);

      await user.keyboard("{Home}");
      expect(screen.getByRole("status")).toHaveTextContent("julho de 2026: 4.000,00 Kz");
      await user.keyboard("{ArrowLeft}");
      expect(screen.getByRole("status")).toHaveTextContent("julho de 2026"); // reste au premier

      await user.keyboard("{End}");
      expect(screen.getByRole("status")).toHaveTextContent("dezembro de 2026");
    });

    test("Échap masque le détail", async () => {
      const user = userEvent.setup();
      render(<SalesTrendChart data={makeData(TWELVE)} title="x" duration={0} />);
      await tabToPlot(user);
      expect(document.querySelector(".sc-tooltip")).toBeInTheDocument();

      await user.keyboard("{Escape}");

      expect(document.querySelector(".sc-tooltip")).not.toBeInTheDocument();
    });

    test("au survol : l'info-bulle donne la valeur d'abord, puis le mois et la variation", () => {
      render(<SalesTrendChart data={makeData(TWELVE)} title="x" duration={0} />);

      // Largeur mesurée = 640 (valeur de repli en jsdom) ; marge gauche 50 ; 6 mois sur 568 px.
      const slot = (640 - 50 - 22) / 6;
      fireEvent.pointerMove(plot(), { clientX: 50 + slot * 2.5 });

      const tooltip = document.querySelector(".sc-tooltip") as HTMLElement;
      expect(tooltip).toBeInTheDocument();
      expect(tooltip.querySelector(".sc-tip-value")).toHaveTextContent("3.000,00 Kz"); // 3e mois = set
      expect(norm(tooltip.textContent)).toContain("setembro de 2026");
      expect(norm(tooltip.textContent)).toMatch(/▼.*[-−]40%.*vs ago/);
      expect(document.querySelector(".sc-cross")).toBeInTheDocument();
      expect(document.querySelectorAll(".sc-dot-active")).toHaveLength(1);
    });

    test("quitter le graphique ferme l'info-bulle", () => {
      render(<SalesTrendChart data={makeData(TWELVE)} title="x" duration={0} />);
      fireEvent.pointerMove(plot(), { clientX: 200 });
      expect(document.querySelector(".sc-tooltip")).toBeInTheDocument();

      fireEvent.pointerLeave(plot());

      expect(document.querySelector(".sc-tooltip")).not.toBeInTheDocument();
    });

    test("le mois courant est signalé « em andamento »", async () => {
      const user = userEvent.setup();
      // Mois courant simulé = mars 2026 ; on place les données pour que mars soit le dernier mois.
      const data: SalesPeriod[] = [
        { key: "2026-01", month: "jan", label: "janeiro de 2026", value: 1000 },
        { key: "2026-02", month: "fev", label: "fevereiro de 2026", value: 2000 },
        { key: "2026-03", month: "mar", label: "março de 2026", value: 1500 },
      ];
      render(<SalesTrendChart data={data} title="x" duration={0} />);

      await tabToPlot(user); // le focus affiche le dernier mois = mars

      expect(document.querySelector(".sc-tooltip")).toHaveTextContent("março de 2026 · em andamento");
    });
  });

  describe("mouvement", () => {
    test("avec « réduire les animations », les valeurs sont appliquées immédiatement", () => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn().mockImplementation((query: string) => ({
          matches: query.includes("prefers-reduced-motion"),
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        })),
      );

      render(<SalesTrendChart data={makeData(TWELVE)} title="x" />); // durée par défaut : 700 ms

      expect(norm(screen.getByText("Total no período").closest(".sc-kpi")!.textContent)).toContain("32.000,00 Kz");
    });

    test("une animation en cours finit sur les vraies valeurs", async () => {
      vi.useRealTimers();
      render(<SalesTrendChart data={makeData(TWELVE)} title="x" duration={60} />);

      await vi.waitFor(() =>
        expect(norm(screen.getByText("Total no período").closest(".sc-kpi")!.textContent)).toContain("32.000,00 Kz"),
      );
    });
  });
});
