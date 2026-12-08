/**
 * Registro de microservicios. Cada uno es una función pura (PageContext → resultado)
 * expuesta también como endpoint propio: POST /api/services/{name}. Así pueden
 * desplegarse por separado (Cloud Functions / Cloud Run) sin tocar el contrato.
 */
import type { PageContext, ServiceName, ServiceResult } from "@/lib/types";
import { accessService } from "./access";
import { contentService } from "./content";
import { indexabilityService } from "./indexability";
import { insightsService } from "./insights";
import { llmsService } from "./llms";
import { renderService } from "./render";
import { runService } from "./score";
import { socialService } from "./social";
import { structuredService } from "./structured";

type Impl = (ctx: PageContext) => unknown;
export const SERVICES: Record<ServiceName, Impl> = {
  access: accessService,
  indexability: indexabilityService,
  render: renderService,
  structured: structuredService,
  llms: llmsService,
  content: contentService,
  social: socialService,
  insights: insightsService,
};

export function runOne(name: ServiceName, ctx: PageContext): Promise<ServiceResult> {
  return runService(name, () => SERVICES[name](ctx) as never);
}
