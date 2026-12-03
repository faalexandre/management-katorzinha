import { describe, expect, test } from "vitest";

import {
  CredentialsSchema,
  ExpenseInputSchema,
  IdSchema,
} from "./validation";

const validExpense = {
  amount: 42.5,
  category: "Frutas desidratadas",
  description: "  Caixa de laranjas  ",
  date: "2026-03-10",
};

describe("ExpenseInputSchema", () => {
  test("accepte une dépense valide et nettoie la description", () => {
    const result = ExpenseInputSchema.parse(validExpense);

    expect(result).toEqual({ ...validExpense, description: "Caixa de laranjas" });
  });

  test.each([
    ["montant nul", { amount: 0 }],
    ["montant négatif", { amount: -5 }],
    ["montant avec trois décimales", { amount: 10.123 }],
    ["montant démesuré", { amount: 1e12 }],
    ["montant non numérique", { amount: "10" }],
    ["montant infini", { amount: Infinity }],
    ["catégorie inconnue", { category: "Crypto" }],
    ["ancienne catégorie (avant la liste des produits déshydratés)", { category: "Carnes" }],
    ["description vide", { description: "   " }],
    ["description trop longue", { description: "x".repeat(201) }],
    ["date invalide", { date: "2026-13-45" }],
    ["date mal formatée", { date: "10/03/2026" }],
  ])("rejette : %s", (_label, patch) => {
    expect(ExpenseInputSchema.safeParse({ ...validExpense, ...patch }).success).toBe(false);
  });

  test("accepte un produit lié (facultatif) et le nettoie ; refuse un nom vide ou trop long", () => {
    const withProduct = ExpenseInputSchema.parse({ ...validExpense, productName: "  Box Katorzinha " });

    expect(withProduct.productName).toBe("Box Katorzinha");
    expect(ExpenseInputSchema.safeParse({ ...validExpense, productName: "   " }).success).toBe(false);
    expect(ExpenseInputSchema.safeParse({ ...validExpense, productName: "x".repeat(101) }).success).toBe(false);
  });

  test("accepte la catégorie « Viagem » (dépense de voyage, sans produit)", () => {
    const result = ExpenseInputSchema.parse({ ...validExpense, category: "Viagem" });

    expect(result.category).toBe("Viagem");
    expect(result).not.toHaveProperty("productName");
  });

  test("rejette les champs inconnus (mass assignment : userId, id…)", () => {
    expect(ExpenseInputSchema.safeParse({ ...validExpense, userId: "victime" }).success).toBe(false);
    expect(ExpenseInputSchema.safeParse({ ...validExpense, id: "x" }).success).toBe(false);
  });

  test("rejette un champ manquant", () => {
    const { date: _date, ...withoutDate } = validExpense;

    expect(ExpenseInputSchema.safeParse(withoutDate).success).toBe(false);
  });
});

describe("CredentialsSchema", () => {
  test("normalise l'e-mail en minuscules", () => {
    const result = CredentialsSchema.parse({ email: "Ana@Exemplo.COM", password: "motdepasse123" });

    expect(result.email).toBe("ana@exemplo.com");
  });

  test.each([
    ["e-mail invalide", { email: "pas-un-email", password: "motdepasse123" }],
    ["mot de passe trop court", { email: "a@b.co", password: "1234567" }],
    ["mot de passe démesuré", { email: "a@b.co", password: "x".repeat(129) }],
    ["champ en trop", { email: "a@b.co", password: "motdepasse123", role: "admin" }],
  ])("rejette : %s", (_label, input) => {
    expect(CredentialsSchema.safeParse(input).success).toBe(false);
  });
});

describe("IdSchema", () => {
  test("n'accepte que des UUID", () => {
    expect(IdSchema.safeParse(crypto.randomUUID()).success).toBe(true);
    expect(IdSchema.safeParse("1 OR 1=1").success).toBe(false);
    expect(IdSchema.safeParse("42").success).toBe(false);
  });
});
