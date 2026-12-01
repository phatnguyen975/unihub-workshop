import { z } from "zod";

export const activationCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "invalidCode");

export const studentRegistrationSchema = z.object({
  name: z.string().trim().min(1, "required").max(200, "nameInvalid"),
  email: z.string().trim().email("emailInvalid").max(254, "emailInvalid"),
  password: z
    .string()
    .min(8, "passwordInvalid")
    .max(255, "passwordInvalid")
    .regex(/[A-Z]/, "passwordInvalid")
    .regex(/[a-z]/, "passwordInvalid")
    .regex(/[0-9]/, "passwordInvalid")
    .regex(/[!@#$%^&*(),.?":{}|<>]/, "passwordInvalid"),
});

export type StudentRegistration = z.infer<typeof studentRegistrationSchema>;

export type RegistrationResult =
  { kind: "created"; email: string } | { kind: "duplicate" };
