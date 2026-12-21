import { t, type Locale } from "./lib.js";

/** Texto de erro traduzido para um código da API; cai no erro genérico. */
export function errorText(locale: Locale, err: unknown): string {
  const code = err instanceof Error ? err.message : "error";
  const errors = t(locale).errors;
  return errors[code] ?? errors["error"] ?? code;
}
