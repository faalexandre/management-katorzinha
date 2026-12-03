import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { DebtManager } from "./DebtManager";
import type { CustomerDebt } from "../../types";

const { mocks, appState } = vi.hoisted(() => ({
  mocks: {
    addCustomerDebt: vi.fn(),
    addCustomerDebtPayment: vi.fn(),
    addSalePayment: vi.fn(),
    deleteCustomerDebt: vi.fn(),
  },
  appState: {
    sales: [] as unknown[],
    customerDebts: [] as CustomerDebt[],
    isHydrated: true,
  },
}));

vi.mock("../../context/AppContext", () => ({
  useApp: () => ({ ...appState, ...mocks }),
}));

const debts: CustomerDebt[] = [
  { id: "d1", customerName: "Maria", amount: 100, date: "2026-03-01", description: "Fiado", payments: [] },
  { id: "d2", customerName: "João", amount: 50, date: "2026-03-02", description: "Fiado", payments: [] },
];

describe("DebtManager (accessibilité)", () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset());
    appState.sales = [];
    appState.customerDebts = debts;
    appState.isHydrated = true;
  });

  test("expose les saldos comme une liste", () => {
    render(<DebtManager />);

    const list = screen.getByRole("list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  });

  test("formulaire d'ajout : champs obligatoires et erreur de montant reliée au champ", async () => {
    const user = userEvent.setup();
    render(<DebtManager />);
    await user.type(screen.getByLabelText(/^Nome do cliente/), "Ana");

    expect(screen.getByLabelText(/^Valor original/)).toBeRequired();

    await user.click(screen.getByRole("button", { name: "Adicionar saldo" }));

    const amount = screen.getByLabelText(/^Valor original/);
    expect(mocks.addCustomerDebt).not.toHaveBeenCalled();
    expect(amount).toHaveAttribute("aria-invalid", "true");
    expect(amount).toHaveAccessibleDescription("Informe um saldo maior que zero.");
    expect(amount).toHaveFocus();
  });

  test("les boutons de paiement et de suppression nomment le client", () => {
    render(<DebtManager />);

    const pay = screen.getByRole("button", { name: "Registrar pagamento de Maria" });
    expect(pay).toHaveTextContent("Registrar pagamento");
    expect(screen.getByRole("button", { name: "Excluir saldo avulso de João" })).toHaveTextContent(
      "Excluir saldo avulso",
    );
  });

  test("les champs de paiement répétés sont décrits par le nom du client", () => {
    render(<DebtManager />);

    const amounts = screen.getAllByLabelText(/^Recebimento/);
    expect(amounts).toHaveLength(2);
    expect(amounts[0]).toHaveAccessibleDescription("Saldo de Maria");
    expect(amounts[1]).toHaveAccessibleDescription("Saldo de João");
  });

  test("paiement supérieur au solde : erreur liée au champ et focus", async () => {
    const user = userEvent.setup();
    render(<DebtManager />);
    const [firstAmount] = screen.getAllByLabelText(/^Recebimento/);

    await user.clear(firstAmount);
    await user.type(firstAmount, "500");
    await user.click(screen.getByRole("button", { name: "Registrar pagamento de Maria" }));

    expect(mocks.addCustomerDebtPayment).not.toHaveBeenCalled();
    expect(firstAmount).toHaveAttribute("aria-invalid", "true");
    expect(firstAmount).toHaveAccessibleDescription(/Saldo de Maria.*não pode superar o saldo/);
    expect(firstAmount).toHaveFocus();
  });

  test("suppression d'un saldo : annonce et focus sur le titre de la liste", async () => {
    const user = userEvent.setup();
    render(<DebtManager />);

    await user.click(screen.getByRole("button", { name: "Excluir saldo avulso de João" }));

    expect(mocks.deleteCustomerDebt).toHaveBeenCalledWith("d2");
    expect(screen.getByRole("heading", { name: "Saldos pendentes" })).toHaveFocus();
    expect(screen.getByText("Saldo avulso excluído: João.")).toBeInTheDocument();
  });
});
