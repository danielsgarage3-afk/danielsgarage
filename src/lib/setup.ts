import { prisma } from "@/lib/prisma";

/**
 * Returns true when the system has no active administrator account yet
 * and requires the initial /setup wizard.
 */
export async function needsInitialSetup(): Promise<boolean> {
  const adminCount = await prisma.usuario.count({
    where: {
      rol: "admin",
      estado: 1,
    },
  });
  return adminCount === 0;
}

/**
 * Normalizes an email/username string consistently across auth & setup flows.
 */
export function normalizeEmail(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

export interface PasswordValidationResult {
  valid: boolean;
  error?: string;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
  };
}

/**
 * Enforces a strong password policy for administrator accounts.
 */
export function validateStrongPassword(password: string): PasswordValidationResult {
  const checks = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
  };

  if (!checks.minLength) {
    return { valid: false, error: "La contraseña debe tener al menos 8 caracteres.", checks };
  }
  if (!checks.hasUpper) {
    return { valid: false, error: "La contraseña debe incluir al menos una letra mayúscula.", checks };
  }
  if (!checks.hasLower) {
    return { valid: false, error: "La contraseña debe incluir al menos una letra minúscula.", checks };
  }
  if (!checks.hasNumber) {
    return { valid: false, error: "La contraseña debe incluir al menos un número.", checks };
  }
  if (!checks.hasSymbol) {
    return {
      valid: false,
      error: "La contraseña debe incluir al menos un carácter especial (ej. !@#$%*).",
      checks,
    };
  }

  return { valid: true, checks };
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
