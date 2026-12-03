import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppProvider } from "../../context/AppContext";
import { DataBackup } from "./DataBackup";

const STORAGE_KEY = "dehydrated-sales-app";

const savedState = {
  expenses: [
    { id: "e1", amount: 10, category: "Frutas", date: "2026-03-01", description: "Laranjas" },
    { id: "e2", amount: 20, category: "Carnes", date: "2026-03-02", description: "Frango" },
  ],
  monthlyBudget: 1500,
  products: [],
  sales: [],
  customerDebts: [],
};

function jsonFile(content: unknown, name = "copia.json"): File {
  const text = typeof content === "string" ? content : JSON.stringify(content);
  return new File([text], name, { type: "application/json" });
}

async function renderBackup() {
  render(
    <AppProvider>
      <DataBackup />
    </AppProvider>,
  );
  // Attend l'hydratation depuis localStorage.
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Baixar cópia de segurança" })).toBeEnabled(),
  );
}

describe("DataBackup", () => {
  beforeEach(() => {
    localStorage.clear();
    // Ces tests portent sur la sauvegarde : le catalogue de départ est déjà « chargé ».
    localStorage.setItem("dehydrated-catalog-version", "1");
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedState));
  });

  test("affiche l'espace de stockage utilisé", async () => {
    await renderBackup();

    expect(screen.getByText(/Espaço usado: cerca de 0\.00 MB/)).toBeInTheDocument();
    expect(screen.queryByText(/Atenção: o espaço está acabando/)).not.toBeInTheDocument();
  });

  test("exporte les données dans un fichier JSON téléchargé", async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn(() => "blob:test");
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await renderBackup();

    await user.click(screen.getByRole("button", { name: "Baixar cópia de segurança" }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = (createObjectURL.mock.calls[0] as unknown as [Blob])[0];
    const exported = JSON.parse(await blob.text());
    expect(exported).toMatchObject({ app: "katorzinha", version: 1, monthlyBudget: 1500 });
    expect(exported.expenses).toHaveLength(2);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:test");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Cópia de segurança baixada: 2 despesas, 0 vendas",
    );
  });

  test("importe un fichier valide après confirmation et le persiste", async () => {
    const user = userEvent.setup();
    await renderBackup();
    const backup = {
      ...savedState,
      expenses: [{ id: "n1", amount: 99, category: "Outros", date: "2026-04-01", description: "Nova" }],
      monthlyBudget: 777,
    };

    await user.upload(screen.getByLabelText(/Restaurar a partir de um arquivo/), jsonFile(backup));

    const warning = await screen.findByRole("group", { name: /Substituir todos os dados atuais/ });
    expect(warning).toHaveTextContent("1 despesas");
    await waitFor(() => expect(warning).toHaveFocus());

    await user.click(screen.getByRole("button", { name: "Substituir dados" }));

    expect(screen.getByRole("status")).toHaveTextContent("Dados importados: 1 despesas");
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) as string);
      expect(stored.monthlyBudget).toBe(777);
      expect(stored.expenses).toEqual(backup.expenses);
    });
  });

  test("« Cancelar » ne modifie rien", async () => {
    const user = userEvent.setup();
    await renderBackup();

    await user.upload(
      screen.getByLabelText(/Restaurar a partir de um arquivo/),
      jsonFile({ ...savedState, expenses: [], monthlyBudget: 1 }),
    );
    await user.click(await screen.findByRole("button", { name: "Cancelar" }));

    expect(screen.getByRole("status")).toHaveTextContent("Importação cancelada. Nada foi alterado.");
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) as string)).toEqual(savedState);
  });

  test.each([
    ["un JSON invalide", "pas du json", "O arquivo não é um JSON válido."],
    [
      "un JSON d'un autre format",
      JSON.stringify({ foo: "bar" }),
      "O arquivo não tem o formato de uma cópia de segurança do Katorzinha.",
    ],
  ])("refuse %s sans rien remplacer", async (_label, content, message) => {
    const user = userEvent.setup();
    await renderBackup();

    await user.upload(screen.getByLabelText(/Restaurar a partir de um arquivo/), jsonFile(content));

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) as string)).toEqual(savedState);
  });
});
