import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import ErrorPage from "./error";

describe("error.tsx", () => {
  const retry = vi.fn();

  beforeEach(() => {
    retry.mockClear();
    // Le composant journalise l'erreur : on évite le bruit dans la sortie.
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  test("affiche l'interface de secours et journalise l'erreur", () => {
    const error = new Error("boom");

    render(<ErrorPage error={error} retry={retry} />);

    expect(screen.getByRole("heading", { name: "Algo deu errado" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith(error);
  });

  test("« Tentar novamente » appelle retry()", async () => {
    const user = userEvent.setup();
    render(<ErrorPage error={new Error("boom")} retry={retry} />);

    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(retry).toHaveBeenCalledTimes(1);
  });

  test("propose un retour au tableau de bord", () => {
    render(<ErrorPage error={new Error("boom")} retry={retry} />);

    expect(screen.getByRole("link", { name: "Voltar ao painel" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  test("affiche le digest d'une erreur serveur, mais pas pour une valeur non-Error", () => {
    const serverError = Object.assign(new Error("generic"), { digest: "abc123" });
    const { unmount } = render(<ErrorPage error={serverError} retry={retry} />);
    expect(screen.getByText("Código do erro: abc123")).toBeInTheDocument();
    unmount();

    render(<ErrorPage error="une chaîne levée par un composant client" retry={retry} />);
    expect(screen.queryByText(/Código do erro/)).not.toBeInTheDocument();
  });
});
