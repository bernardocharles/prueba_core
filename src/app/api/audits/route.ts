import { after } from "next/server";
import { z } from "zod";
import { body, json, UrlInput } from "@/lib/http";
import { repo } from "@/lib/repo";
import { normalizeUrl } from "@/services/fetcher";
import { runAudit } from "@/services/orchestrator";

export const runtime = "nodejs";
export const maxDuration = 120;

const Input = z.object({
  url: UrlInput,
  brandId: z.string().max(64).nullish(),
  socialText: z.string().max(20_000).optional(),
});

export async function POST(req: Request) {
  const input = await body(req, Input);
  if (input instanceof Response) return input;
  let url: string;
  try {
    url = normalizeUrl(input.url).toString();
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "URL inválida" }, 400);
  }
  const db = repo();
  if (input.brandId && !(await db.getBrand(input.brandId))) return json({ error: "Marca no encontrada" }, 404);
  const audit = await db.createAudit({ url, brandId: input.brandId ?? null, socialText: input.socialText });
  after(() => runAudit(audit));
  return json({ id: audit.id }, 202);
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const audits = await repo().listAudits({ brandId: sp.get("brandId") ?? undefined, limit: Math.min(200, Number(sp.get("limit") ?? 50)) });
  return json({ audits });
}
