/**
 * Gateway de microservicios: POST /api/services/{access|indexability|render|structured|llms|content|social|insights}
 * Body: { url, socialText? } → ServiceResult. No persiste; útil para integraciones y pruebas.
 */
import { z } from "zod";
import { body, json, UrlInput } from "@/lib/http";
import { SERVICE_NAMES, type ServiceName } from "@/lib/types";
import { buildContext } from "@/services/fetcher";
import { runOne } from "@/services/index";

export const runtime = "nodejs";
export const maxDuration = 90;

const Input = z.object({ url: UrlInput, socialText: z.string().max(20_000).optional() });

export async function POST(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!SERVICE_NAMES.includes(name as ServiceName)) return json({ error: `Servicio desconocido. Disponibles: ${SERVICE_NAMES.join(", ")}` }, 404);
  const input = await body(req, Input);
  if (input instanceof Response) return input;
  try {
    const ctx = await buildContext(input.url, input.socialText);
    return json(await runOne(name as ServiceName, ctx));
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 422);
  }
}

export async function GET() {
  return json({ services: SERVICE_NAMES });
}
