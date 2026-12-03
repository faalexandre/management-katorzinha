import { afterEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ExpensesPieChart } from "./ExpensesPieChart";

const EIGHT = [
  { category: "Frutas desidratadas", amount: 82000 },
  { category: "Boxes e conjuntos", amount: 64000 },
  { category: "Chás e infusões", amount: 41500 },
  { category: "Temperos e especiarias", amount: 36000 },
  { category: "Bombons e doces", amount: 18200 },
  { category: "Mel, óleos e conservas", amount: 12400 },
  { category: "Snacks e energéticos", amount: 9800 },
  { category: "Outros", amount: 5000 },
];

const norm = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();

function renderChart(data = EIGHT) {
  return render(<ExpensesPieChart data={data} monthLabel="dezembro de 2026" duration={0} />);
}

function figure() {
  return screen.getByRole("group", { name: /^Gráfico de pizza: despesas por categoria em dezembro de 2026/ });
}

/** Atteint le graphique avec Tab, comme un utilisateur au clavier. */
async function tabToFigure(user: ReturnType<typeof userEvent.setup>) {
  for (let attempt = 0; attempt < 6 && document.activeElement !== figure(); attempt++) {
    await user.tab();
  }

  expect(figure()).toHaveFocus();
}

function rows() {
  return within(screen.getByRole("table")).getAllByRole("row").map((row) =>
    [...row.querySelectorAll("th, td")].map((cell) => norm(cell.textContent)).join(" | "),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ExpensesPieChart", () => {
  test("sans donnée exploitable, l'anneau reste affiché, vide, avec un message", () => {
    renderChart([{ category: "A", amount: 0 }]);

    const empty = screen.getByRole("img", {
      name: "Gráfico de pizza vazio: nenhuma despesa registrada em dezembro de 2026",
    });
    expect(empty.querySelector(".ep-empty-ring")).toBeInTheDocument();
    expect(norm(empty.textContent)).toContain("Sem despesas");
    expect(norm(empty.textContent)).toContain("0,00 Kz");
    expect(screen.getByText("Nenhuma despesa registrada em dezembro de 2026.")).toBeInTheDocument();
    // Pas de tranche, de légende ni de focus clavier sur un graphique vide.
    expect(document.querySelector(".ep-slice")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /Gráfico de pizza/ })).not.toBeInTheDocument();
  });

  test("une liste vide donne le même graphique vide", () => {
    renderChart([]);

    expect(screen.getByRole("img", { name: /Gráfico de pizza vazio/ })).toBeInTheDocument();
  });

  describe("tranches et légende", () => {
    test("dessine une tranche par entrée, la plus grande d'abord, avec une légende en tableau", () => {
      renderChart([
        { category: "B", amount: 100 },
        { category: "A", amount: 300 },
      ]);

      const table = screen.getByRole("table", { name: "Despesas por categoria em dezembro de 2026" });
      expect(within(table).getAllByRole("row")).toHaveLength(4); // en-tête + 2 + total
      expect(rows().slice(1)).toEqual(["A | 300,00 Kz | 75%", "B | 100,00 Kz | 25%", "Total | 400,00 Kz | 100%"]);
      expect(document.querySelectorAll(".ep-slice")).toHaveLength(2);
    });

    test("au-delà de 5 catégories, regroupe le reste dans « Demais categorias » (grise) et le détaille", () => {
      renderChart();

      expect(document.querySelectorAll(".ep-slice")).toHaveLength(6);
      const other = rows().find((row) => row.startsWith("Demais categorias"))!;
      expect(other).toContain("3 categorias");
      expect(other).toContain("27.200,00 Kz");
      expect(other).toContain("10%");
      // Le détail du regroupement reste lisible par les lecteurs d'écran.
      expect(screen.getByText(/inclui Mel, óleos e conservas, Snacks e energéticos, Outros/)).toHaveClass("sr-only");
      expect(document.querySelectorAll(".ep-other")).toHaveLength(2); // la tranche et sa pastille
    });

    test("les cinq premières tranches ont chacune leur teinte, dans l'ordre", () => {
      renderChart();

      const classes = [...document.querySelectorAll(".ep-slice")].map((slice) =>
        [...slice.classList].find((name) => /^ep-(s\d|other)$/.test(name)),
      );

      expect(classes).toEqual(["ep-s1", "ep-s2", "ep-s3", "ep-s4", "ep-s5", "ep-other"]);
    });

    test("une seule catégorie : anneau complet, sans pourcentage dans la tranche", () => {
      renderChart([{ category: "Frutas desidratadas", amount: 500 }]);

      expect(document.querySelectorAll(".ep-slice")).toHaveLength(1);
      expect(document.querySelector(".ep-label")).not.toBeInTheDocument();
      expect(rows().slice(1)[0]).toBe("Frutas desidratadas | 500,00 Kz | 100%");
    });

    test("écrit le pourcentage dans les tranches assez larges et pas dans les petites", () => {
      renderChart();

      const labels = [...document.querySelectorAll(".ep-label")].map((label) => label.textContent);

      expect(labels).toContain("30%");
      expect(labels).toContain("24%");
      expect(labels).not.toContain("7%"); // tranche trop étroite : la légende porte la valeur
    });

    test("le pourcentage est en encre claire ou foncée selon la teinte (contraste lisible)", () => {
      renderChart();

      const ink = [...document.querySelectorAll(".ep-slice")].map((slice) =>
        slice.querySelector(".ep-label")?.classList.contains("ep-ink-dark") ? "dark" : slice.querySelector(".ep-label") ? "light" : "none",
      );

      // terracota (clair), moutarde (foncé), indigo (clair), jade (foncé), violet (n/a), gris (foncé)
      expect(ink[0]).toBe("light");
      expect(ink[1]).toBe("dark");
      expect(ink[2]).toBe("light");
      expect(ink[3]).toBe("dark");
      expect(ink[5]).toBe("dark");
    });
  });

  describe("centre", () => {
    test("affiche le total du mois et le nombre de catégories", () => {
      renderChart();

      const center = norm(document.querySelector(".ep-center")?.textContent);

      expect(center).toContain("Total do mês");
      expect(center).toContain("268.900,00 Kz");
      expect(center).toContain("6 categorias");
    });

    test("utilise le singulier pour une seule catégorie", () => {
      renderChart([{ category: "A", amount: 10 }]);

      expect(norm(document.querySelector(".ep-center")?.textContent)).toContain("1 categoria");
    });

    test("compacte un total très grand pour qu'il tienne dans l'anneau", () => {
      renderChart([{ category: "A", amount: 2_500_000 }]);

      expect(norm(document.querySelector(".ep-center")?.textContent)).toMatch(/2,5\s?mi Kz/);
    });
  });

  describe("survol", () => {
    test("la valeur de la catégorie remplace le total, les autres tranches s'atténuent", () => {
      renderChart();

      fireEvent.pointerEnter(document.querySelectorAll(".ep-slice")[2]);

      const center = norm(document.querySelector(".ep-center")?.textContent);
      expect(center).toContain("Chás e infusões");
      expect(center).toContain("41.500,00 Kz");
      expect(center).toContain("15% do total");
      expect(document.querySelectorAll(".ep-dim")).toHaveLength(5);
      expect(document.querySelectorAll(".ep-active")).toHaveLength(1);
      expect(document.querySelector(".ep-row-active")?.textContent).toContain("Chás e infusões");
    });

    test("survoler une ligne de la légende met la tranche en avant", () => {
      renderChart();

      fireEvent.pointerEnter(screen.getByRole("row", { name: /Boxes e conjuntos/ }));

      expect(norm(document.querySelector(".ep-center")?.textContent)).toContain("Boxes e conjuntos");
      expect(document.querySelectorAll(".ep-active")).toHaveLength(1);
    });

    test("quitter la tranche rétablit le total", () => {
      renderChart();
      const slice = document.querySelectorAll(".ep-slice")[0];
      fireEvent.pointerEnter(slice);

      fireEvent.pointerLeave(slice);

      expect(norm(document.querySelector(".ep-center")?.textContent)).toContain("Total do mês");
      expect(document.querySelectorAll(".ep-dim")).toHaveLength(0);
    });
  });

  describe("clavier et accessibilité", () => {
    test("le graphique est un groupe focalisable, nommé et décrit ; le dessin est masqué", () => {
      renderChart();

      expect(figure()).toHaveAttribute("tabindex", "0");
      expect(figure()).toHaveAttribute("aria-roledescription", "gráfico de pizza");
      expect(figure()).toHaveAccessibleDescription(/Use as setas/);
      expect(figure().querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    });

    test("Tab met la plus grande catégorie en avant et l'annonce ; les flèches parcourent", async () => {
      const user = userEvent.setup();
      renderChart();

      await tabToFigure(user);
      expect(screen.getByRole("status")).toHaveTextContent("Frutas desidratadas: 82.000,00 Kz, 30% das despesas");
      expect(norm(document.querySelector(".ep-center")?.textContent)).toContain("Frutas desidratadas");

      await user.keyboard("{ArrowRight}");
      expect(screen.getByRole("status")).toHaveTextContent("Boxes e conjuntos: 64.000,00 Kz, 24% das despesas");

      await user.keyboard("{End}");
      expect(screen.getByRole("status")).toHaveTextContent(/Demais categorias: 27\.200,00 Kz, 10% das despesas, inclui Mel/);

      await user.keyboard("{ArrowRight}"); // reste sur la dernière
      expect(screen.getByRole("status")).toHaveTextContent("Demais categorias");

      await user.keyboard("{Home}");
      expect(screen.getByRole("status")).toHaveTextContent("Frutas desidratadas");
      await user.keyboard("{ArrowLeft}"); // reste sur la première
      expect(screen.getByRole("status")).toHaveTextContent("Frutas desidratadas");
    });

    test("Échap quitte le détail et rétablit le total", async () => {
      const user = userEvent.setup();
      renderChart();
      await tabToFigure(user);
      expect(document.querySelectorAll(".ep-active")).toHaveLength(1);

      await user.keyboard("{Escape}");

      expect(document.querySelectorAll(".ep-active")).toHaveLength(0);
      expect(norm(document.querySelector(".ep-center")?.textContent)).toContain("Total do mês");
    });

    test("les en-têtes du tableau existent pour les lecteurs d'écran", () => {
      renderChart();

      const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);

      expect(headers).toEqual(["Categoria", "Valor", "Participação"]);
    });
  });

  describe("mouvement", () => {
    test("avec « réduire les animations », l'anneau est complet tout de suite", () => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn().mockImplementation((query: string) => ({
          matches: query.includes("prefers-reduced-motion"),
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        })),
      );

      render(<ExpensesPieChart data={EIGHT} monthLabel="dezembro de 2026" />); // durée par défaut

      expect(norm(document.querySelector(".ep-center")?.textContent)).toContain("268.900,00 Kz");
      expect(document.querySelectorAll(".ep-label").length).toBeGreaterThan(0);
    });

    test("l'animation d'ouverture finit sur l'anneau complet", async () => {
      render(<ExpensesPieChart data={EIGHT} monthLabel="dezembro de 2026" duration={60} />);

      await vi.waitFor(() =>
        expect(norm(document.querySelector(".ep-center")?.textContent)).toContain("268.900,00 Kz"),
      );
      await vi.waitFor(() => expect(document.querySelectorAll(".ep-label").length).toBeGreaterThan(0));
    });
  });
});
