import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Layout } from "./Layout";

vi.mock("next/navigation", () => ({ usePathname: () => "/expenses" }));
vi.mock("../../context/AppContext", () => ({
  useApp: () => ({ isHydrated: true, persistenceError: "" }),
}));

describe("Layout (accessibilité)", () => {
  test("le lien d'évitement est le premier élément focusable et cible <main>", async () => {
    const user = userEvent.setup();
    render(
      <Layout>
        <h1>Contenu</h1>
      </Layout>,
    );

    await user.tab();

    const skipLink = screen.getByRole("link", { name: "Pular para o conteúdo" });
    expect(skipLink).toHaveFocus();
    expect(skipLink).toHaveAttribute("href", "#conteudo");
    expect(screen.getByRole("main")).toHaveAttribute("id", "conteudo");
  });

  test("marque la page courante dans la navigation", () => {
    render(
      <Layout>
        <h1>Contenu</h1>
      </Layout>,
    );

    const current = screen
      .getAllByRole("link", { name: "Despesas" })
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(current.length).toBeGreaterThan(0);
  });

  test("affiche le logo (menu latéral et menu mobile) avec un texte alternatif", () => {
    render(
      <Layout>
        <h1>Contenu</h1>
      </Layout>,
    );

    const logos = screen.getAllByAltText("Desidratados da Katorzinha");
    expect(logos).toHaveLength(2);
    for (const logo of logos) {
      expect(logo.getAttribute("src")).toContain("logo-katorzinha-claro");
    }

    const homeLinks = screen.getAllByRole("link", {
      name: "Desidratados da Katorzinha, início",
    });
    expect(homeLinks).toHaveLength(2);
    expect(homeLinks[0]).toHaveAttribute("href", "/");
  });
});
