import { z } from "zod";

import { EXPENSE_CATEGORIES } from "../types";

// Schémas partagés : le client peut les réutiliser pour guider la saisie,
// mais seul leur usage côté serveur constitue une protection.
// `strictObject` rejette les champs inconnus (ex. un `userId` glissé dans le
// corps de la requête : protection contre le « mass assignment »).

export const ExpenseInputSchema = z.strictObject({
  amount: z
    .number()
    .positive()
    .max(100_000_000)
    .refine(
      (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6,
      "Au plus deux décimales.",
    ),
  category: z.enum(EXPENSE_CATEGORIES),
  productName: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().min(1).max(200),
  date: z.iso.date(),
});

export type ExpenseInput = z.infer<typeof ExpenseInputSchema>;

export const IdSchema = z.uuid();

export const CredentialsSchema = z.strictObject({
  email: z.email().max(254).transform((value) => value.toLowerCase()),
  // Le plafond évite qu'un mot de passe géant ne serve à saturer le hachage.
  password: z.string().min(8).max(128),
});

export type Credentials = z.infer<typeof CredentialsSchema>;
