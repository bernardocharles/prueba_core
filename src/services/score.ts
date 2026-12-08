import type { Check, ServiceName, ServiceResult } from "@/lib/types";
import { SCORED_SERVICES, SERVICE_META } from "@/lib/types";

const VALUE: Record<Check["status"], number | null> = { pass: 1, warn: 0.5, fail: 0, info: null };

/** Promedio ponderado de checks (info no cuenta). */
export function scoreChecks(checks: Check[]): number | null {
  let num = 0;
  let den = 0;
  for (const c of checks) {
    const v = VALUE[c.status];
    if (v === null) continue;
    const w = c.weight ?? 1;
    num += v * w;
    den += w;
  }
  return den === 0 ? null : Math.round((num / den) * 100);
}

/** GEO score global: promedio ponderado por pilar. */
export function overallScore(pillars: Partial<Record<ServiceName, number | null>>): number | null {
  let num = 0;
  let den = 0;
  for (const s of SCORED_SERVICES) {
    const v = pillars[s];
    if (v === null || v === undefined) continue;
    num += v * SERVICE_META[s].weight;
    den += SERVICE_META[s].weight;
  }
  return den === 0 ? null : Math.round(num / den);
}

/** Envuelve un servicio: mide tiempo, captura errores y calcula score. */
export async function runService<T>(
  service: ServiceName,
  fn: () => Promise<{ checks: Check[]; data: T; score?: number | null }> | { checks: Check[]; data: T; score?: number | null },
): Promise<ServiceResult<T>> {
  const t0 = Date.now();
  try {
    const out = await fn();
    return {
      service,
      checks: out.checks,
      data: out.data,
      score: out.score !== undefined ? out.score : SCORED_SERVICES.includes(service) ? scoreChecks(out.checks) : null,
      durationMs: Date.now() - t0,
    };
  } catch (e) {
    return {
      service,
      checks: [],
      data: null as T,
      score: null,
      durationMs: Date.now() - t0,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}
