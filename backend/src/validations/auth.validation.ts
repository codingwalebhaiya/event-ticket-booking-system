import { z } from "zod";

export class AuthValidation {
  public static readonly registerSchema = z.object({
    fullName: z
      .string({ error: "Full Name is required" })
      .trim()
      .min(3, "Full Name must be at least 3 characters")
      .max(50, "Full Name must be at most 50 characters"),
    email: z
      .string({ error: "Email is required" })
      .trim()
      .toLowerCase()
      .email("Invalid email address"),
    password: z
      .string({ error: "Password is required" })
      .min(6, "Password must be at least 6 characters"),
  });

  public static readonly loginSchema = z.object({
    email: z
      .string({ error: "Email is required" })
      .trim()
      .toLowerCase()
      .email("Invalid email address"),
    password: z
      .string({ error: "Password is required" })
      .min(1, "Password is required"),
  });
}
