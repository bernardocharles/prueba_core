import type { CheckStatus } from "./types";

/** Calificación textual del GEO score (compartida entre servidor y cliente). */
export function gradeOf(score: number | null | undefined): { label: string; status: CheckStatus } {
  if (score === null || score === undefined) return { label: "—", status: "info" };
  if (score >= 80) return { label: "Listo para IA", status: "pass" };
  if (score >= 55) return { label: "Mejorable", status: "warn" };
  return { label: "En riesgo", status: "fail" };
}
